/**
 * Focus Forge — Focus Session Service
 *
 * Responsibilities:
 * - Complete session lifecycle: create -> pause -> resume -> complete/abandon
 * - Concurrency protection: row-level locking (FOR UPDATE)
 * - Transactional and idempotent session completion
 * - Tree planting and reward allocation on completion
 * - Prevention of duration manipulation and replayed requests
 */

import crypto from "node:crypto";
import {
  withTransaction,
  sessionQueries,
  forestQueries,
  economyQueries,
  taskQueries
} from "../../06-DATABASE/Seed-Data/db.js";
import {
  createFocusSession,
  pauseFocusSession,
  resumeFocusSession,
  completeFocusSession,
  endFocusSession,
  DEFAULT_TIMER_CONFIG,
  DEFAULT_FOCUS_POLICY
} from "../Business-Logic/domain/focus.js";
import { calculateFocusReward, applyRewardToForest } from "../Business-Logic/domain/rewards.js";
import { createTree, stageForFocusProgress } from "../Business-Logic/domain/trees.js";
import { eventsForFocusOutcome } from "../Business-Logic/domain/events.js";
import { domainEventBus } from "./domainEventsService.js";

function createServiceError(code, message, statusCode = 400) {
  const error = new Error(message);
  error.code = code;
  error.statusCode = statusCode;
  return error;
}

export const focusSessionService = Object.freeze({
  /**
   * Create a new focus session for a user and task.
   */
  async createSession({
    userId,
    taskId,
    durationMinutes = 25,
    timer = DEFAULT_TIMER_CONFIG,
    policy = DEFAULT_FOCUS_POLICY,
    speciesId = "oak",
    startedAt = new Date().toISOString()
  }) {
    if (!userId) throw createServiceError("UNAUTHORIZED", "User authentication is required.", 401);
    if (!taskId)
      throw createServiceError("INVALID_TASK", "Task ID is required to start a session.", 400);

    const numericMinutes = Number(durationMinutes);
    if (!Number.isInteger(numericMinutes) || numericMinutes < 5 || numericMinutes > 120) {
      throw createServiceError(
        "INVALID_DURATION",
        "Duration must be an integer between 5 and 120 minutes.",
        400
      );
    }
    const clampedMinutes = numericMinutes;
    const focusSeconds = clampedMinutes * 60;

    return withTransaction(async (client) => {
      // Verify task exists and belongs to user
      const task = await taskQueries.findById(client, taskId, userId);
      if (!task) {
        throw createServiceError(
          "TASK_NOT_FOUND",
          "Specified task does not exist or access is denied.",
          404
        );
      }

      if (typeof speciesId !== "string" || speciesId.trim() === "") {
        throw createServiceError(
          "INVALID_SPECIES_ID",
          "Species ID must be a non-empty string.",
          400
        );
      }
      const ownedSpecies = await economyQueries.listUnlockedSpecies(client, userId);
      if (!ownedSpecies.includes(speciesId)) {
        throw createServiceError(
          "SPECIES_NOT_UNLOCKED",
          "Species is not unlocked for this account.",
          403
        );
      }

      const sessionId = crypto.randomUUID();
      const sessionDomain = createFocusSession({
        id: sessionId,
        userId,
        taskId,
        startedAt,
        timer: { ...timer, focusSeconds },
        policy
      });

      const sessionRecord = await sessionQueries.create(client, sessionDomain);
      const existingTrees = await forestQueries.listByUser(client, userId);
      const tree = createTree({
        id: crypto.randomUUID(),
        userId,
        focusSessionId: sessionId,
        speciesId,
        stage: "sapling",
        focusMinutes: 0,
        plantedAt: sessionDomain.startedAt,
        existingTrees
      });
      const treeRecord = await forestQueries.createTree(client, tree);
      return { session: sessionRecord, tree: treeRecord };
    });
  },

  /**
   * Pause an active session.
   */
  async pauseSession(sessionId, userId, now = new Date().toISOString()) {
    if (!userId) throw createServiceError("UNAUTHORIZED", "Authentication required.", 401);

    return withTransaction(async (client) => {
      const session = await sessionQueries.findForUpdate(client, sessionId, userId);
      if (!session) {
        throw createServiceError("SESSION_NOT_FOUND", "Focus session not found.", 404);
      }

      if (session.status !== "running") {
        throw createServiceError(
          "INVALID_SESSION_STATE",
          `Cannot pause a session in '${session.status}' state.`,
          409
        );
      }

      const domainState = mapRecordToDomain(session);
      const paused = pauseFocusSession(domainState, now);

      const updated = await sessionQueries.update(client, sessionId, userId, {
        status: paused.status,
        outcome: paused.outcome,
        failureReason: paused.failureReason,
        pausedAt: paused.pausedAt,
        lastActiveAt: paused.lastActiveAt,
        activeFocusSeconds: paused.activeFocusSeconds,
        pausedSeconds: paused.pausedSeconds,
        pauseCount: paused.pauseCount
      });
      const tree = await syncTreeProgress(client, updated, userId);
      return { session: updated, tree };
    });
  },

  /**
   * Resume a paused session.
   */
  async resumeSession(sessionId, userId, now = new Date().toISOString()) {
    if (!userId) throw createServiceError("UNAUTHORIZED", "Authentication required.", 401);

    return withTransaction(async (client) => {
      const session = await sessionQueries.findForUpdate(client, sessionId, userId);
      if (!session) {
        throw createServiceError("SESSION_NOT_FOUND", "Focus session not found.", 404);
      }

      if (session.status !== "paused") {
        throw createServiceError(
          "INVALID_SESSION_STATE",
          `Cannot resume a session in '${session.status}' state.`,
          409
        );
      }

      const domainState = mapRecordToDomain(session);
      const resumed = resumeFocusSession(domainState, now);

      const updated = await sessionQueries.update(client, sessionId, userId, {
        status: resumed.status,
        outcome: resumed.outcome,
        failureReason: resumed.failureReason,
        pausedAt: resumed.pausedAt,
        lastActiveAt: resumed.lastActiveAt,
        activeFocusSeconds: resumed.activeFocusSeconds,
        pausedSeconds: resumed.pausedSeconds
      });
      const tree = await syncTreeProgress(client, updated, userId);
      return { session: updated, tree };
    });
  },

  /**
   * Complete a session (Transactional, Idempotent, Concurrency-Safe).
   */
  async completeSession(sessionId, userId, now = new Date().toISOString(), options = {}) {
    if (!userId) throw createServiceError("UNAUTHORIZED", "Authentication required.", 401);

    return withTransaction(async (client) => {
      // Row-level lock to prevent concurrent races
      const session = await sessionQueries.findForUpdate(client, sessionId, userId);
      if (!session) {
        throw createServiceError("SESSION_NOT_FOUND", "Focus session not found.", 404);
      }

      // Idempotent: If already completed, return existing completion state without duplicate rewards/trees
      if (session.status === "completed") {
        const existingTree = await forestQueries.findBySessionId(client, sessionId);
        const userBalance = await economyQueries.getBalance(client, userId);
        return {
          session,
          tree: existingTree,
          reward: calculateFocusReward({
            activeFocusSeconds: session.active_focus_seconds,
            requestedFocusSeconds: session.requested_focus_seconds
          }),
          balances: userBalance,
          idempotent: true
        };
      }

      if (session.status === "failed") {
        throw createServiceError(
          "SESSION_ALREADY_FAILED",
          "Cannot complete a failed or abandoned session.",
          409
        );
      }

      const domainState = mapRecordToDomain(session);
      const completedDomain = completeFocusSession(domainState, now);

      if (completedDomain.status === "failed") {
        // Clock anomaly or other failure during advance
        const failedRecord = await sessionQueries.update(client, sessionId, userId, {
          status: "failed",
          outcome: completedDomain.outcome,
          failureReason: completedDomain.failureReason,
          endedAt: completedDomain.endedAt
        });
        const failedTree = await syncTreeProgress(client, failedRecord, userId, false);
        return { session: failedRecord, reward: null, tree: failedTree, idempotent: false };
      }

      // 1. Update session to completed
      const updatedSession = await sessionQueries.update(client, sessionId, userId, {
        status: "completed",
        outcome: "completed",
        endedAt: completedDomain.endedAt,
        lastActiveAt: completedDomain.endedAt,
        activeFocusSeconds: completedDomain.activeFocusSeconds,
        rewardEligible: true
      });

      // 2. Calculate rewards
      const reward = calculateFocusReward({
        activeFocusSeconds: completedDomain.activeFocusSeconds,
        requestedFocusSeconds: completedDomain.requestedFocusSeconds
      });

      // 3. Atomically update user balance
      const currentBalance = await economyQueries.getBalanceForUpdate(client, userId);
      const updatedForest = applyRewardToForest(
        {
          xp: currentBalance.xp,
          cosmeticCurrency: currentBalance.cosmetic_currency,
          wither: currentBalance.wither
        },
        reward
      );

      const newBalance = await economyQueries.updateBalance(client, userId, {
        xp: updatedForest.xp,
        cosmeticCurrency: updatedForest.cosmeticCurrency,
        wither: updatedForest.wither
      });

      // Record currency transaction
      if (reward.xp > 0 || reward.cosmeticCurrency > 0) {
        await economyQueries.recordTransaction(client, {
          id: crypto.randomUUID(),
          userId,
          currency: reward.cosmeticCurrency > 0 ? "cosmetics" : "xp",
          amount: reward.cosmeticCurrency > 0 ? reward.cosmeticCurrency : reward.xp,
          balanceAfter: reward.cosmeticCurrency > 0 ? newBalance.cosmetic_currency : newBalance.xp,
          source: "focus_reward",
          referenceId: sessionId,
          idempotencyKey: `${sessionId}:reward:tx`
        });
      }

      const plantedTree = await ensureAndSyncTree(
        client,
        updatedSession,
        userId,
        options.speciesId
      );

      // 5. Update task tracked minutes
      if (reward.trackedMinutes > 0) {
        await taskQueries.updateTrackedMinutes(
          client,
          session.task_id,
          userId,
          reward.trackedMinutes
        );
      }

      // 6. Record and dispatch domain events
      const events = eventsForFocusOutcome({
        session: completedDomain,
        userId,
        reward
      });

      for (const event of events) {
        await domainEventBus.recordAndDispatch(client, event);
      }

      return {
        session: updatedSession,
        tree: plantedTree,
        reward,
        balances: newBalance,
        idempotent: false
      };
    });
  },

  /**
   * Abandon / fail an active session.
   */
  async abandonSession(sessionId, userId, reason = "user_ended", now = new Date().toISOString()) {
    if (!userId) throw createServiceError("UNAUTHORIZED", "Authentication required.", 401);

    return withTransaction(async (client) => {
      const session = await sessionQueries.findForUpdate(client, sessionId, userId);
      if (!session) {
        throw createServiceError("SESSION_NOT_FOUND", "Focus session not found.", 404);
      }

      if (session.status === "completed" || session.status === "failed") {
        return {
          session,
          tree: await forestQueries.findBySessionId(client, sessionId),
          alreadyEnded: true
        };
      }

      const domainState = mapRecordToDomain(session);
      const ended = endFocusSession(domainState, now, reason);

      const updatedSession = await sessionQueries.update(client, sessionId, userId, {
        status: "failed",
        outcome: ended.outcome,
        failureReason: ended.failureReason,
        endedAt: ended.endedAt,
        activeFocusSeconds: ended.activeFocusSeconds
      });

      const plantedTree = await ensureAndSyncTree(client, updatedSession, userId);

      // Calculate reward (e.g. partial XP if threshold met)
      const reward = calculateFocusReward({
        activeFocusSeconds: ended.activeFocusSeconds,
        requestedFocusSeconds: ended.requestedFocusSeconds
      });

      // Apply forest consequence (wither penalty)
      const currentBalance = await economyQueries.getBalanceForUpdate(client, userId);
      const updatedForest = applyRewardToForest(
        {
          xp: currentBalance.xp,
          cosmeticCurrency: currentBalance.cosmetic_currency,
          wither: currentBalance.wither
        },
        reward
      );

      const newBalance = await economyQueries.updateBalance(client, userId, {
        xp: updatedForest.xp,
        cosmeticCurrency: updatedForest.cosmeticCurrency,
        wither: updatedForest.wither
      });

      // Update task tracked minutes if any active time
      if (reward.trackedMinutes > 0) {
        await taskQueries.updateTrackedMinutes(
          client,
          session.task_id,
          userId,
          reward.trackedMinutes
        );
      }

      // Record and dispatch domain events
      const events = eventsForFocusOutcome({
        session: ended,
        userId,
        reward
      });

      for (const event of events) {
        await domainEventBus.recordAndDispatch(client, event);
      }

      return {
        session: updatedSession,
        tree: plantedTree,
        reward,
        balances: newBalance,
        alreadyEnded: false
      };
    });
  },

  async getSession(sessionId, userId) {
    if (!userId) throw createServiceError("UNAUTHORIZED", "Authentication required.", 401);
    return withTransaction(async (client) => {
      const session = await sessionQueries.findById(client, sessionId, userId);
      if (!session) {
        throw createServiceError("SESSION_NOT_FOUND", "Focus session not found.", 404);
      }
      return {
        session,
        tree: await forestQueries.findBySessionId(client, sessionId)
      };
    });
  },

  async listSessions(userId, options = {}) {
    if (!userId) throw createServiceError("UNAUTHORIZED", "Authentication required.", 401);
    return withTransaction(async (client) => {
      return sessionQueries.listByUser(client, userId, options);
    });
  }
});

function mapRecordToDomain(r) {
  return {
    id: r.id,
    userId: r.user_id,
    taskId: r.task_id,
    mode: r.mode,
    phase: r.phase,
    status: r.status,
    outcome: r.outcome,
    failureReason: r.failure_reason,
    startedAt: r.started_at instanceof Date ? r.started_at.toISOString() : r.started_at,
    endedAt: r.ended_at
      ? r.ended_at instanceof Date
        ? r.ended_at.toISOString()
        : r.ended_at
      : null,
    lastActiveAt:
      r.last_active_at instanceof Date ? r.last_active_at.toISOString() : r.last_active_at,
    pausedAt: r.paused_at
      ? r.paused_at instanceof Date
        ? r.paused_at.toISOString()
        : r.paused_at
      : null,
    activeFocusSeconds: Number(r.active_focus_seconds),
    pausedSeconds: Number(r.paused_seconds),
    pauseCount: Number(r.pause_count),
    requestedFocusSeconds: Number(r.requested_focus_seconds),
    timer: typeof r.timer === "string" ? JSON.parse(r.timer) : r.timer,
    policy: typeof r.policy === "string" ? JSON.parse(r.policy) : r.policy,
    rewardEligible: Boolean(r.reward_eligible),
    serverAuthoritative: Boolean(r.server_authoritative),
    schemaVersion: Number(r.schema_version)
  };
}

async function syncTreeProgress(client, sessionRecord, userId, alive = true) {
  const tree = await forestQueries.findBySessionId(client, sessionRecord.id);
  if (!tree) return null;
  const stage = stageForFocusProgress({
    activeFocusSeconds: Number(sessionRecord.active_focus_seconds),
    requestedFocusSeconds: Number(sessionRecord.requested_focus_seconds)
  });
  return forestQueries.updateProgress(client, tree.id, userId, {
    stage,
    focusMinutes: Math.floor(Number(sessionRecord.active_focus_seconds) / 60),
    alive
  });
}

async function ensureAndSyncTree(client, sessionRecord, userId, requestedSpeciesId) {
  const existing = await forestQueries.findBySessionId(client, sessionRecord.id);
  if (existing) return syncTreeProgress(client, sessionRecord, userId, existing.alive);

  const speciesId = requestedSpeciesId || "oak";
  const ownedSpecies = await economyQueries.listUnlockedSpecies(client, userId);
  if (!ownedSpecies.includes(speciesId)) {
    throw createServiceError(
      "SPECIES_NOT_UNLOCKED",
      "Species is not unlocked for this account.",
      403
    );
  }
  const existingTrees = await forestQueries.listByUser(client, userId);
  const tree = createTree({
    id: crypto.randomUUID(),
    userId,
    focusSessionId: sessionRecord.id,
    speciesId,
    stage: "sapling",
    focusMinutes: 0,
    plantedAt: sessionRecord.started_at,
    existingTrees
  });
  await forestQueries.createTree(client, tree);
  return syncTreeProgress(client, sessionRecord, userId);
}
