/**
 * Focus Forge — Offline Synchronization Service
 *
 * Responsibilities:
 * - Server-authoritative synchronization of sessions completed while offline
 * - Replay protection and idempotency key caching
 * - Temporal validation and clock skew safeguards
 * - Transactional reconciliation (session + sapling + reward + task + sync log)
 */

import crypto from "node:crypto";
import {
  withTransaction,
  syncQueries,
  sessionQueries,
  forestQueries,
  economyQueries,
  taskQueries
} from "../../06-DATABASE/Seed-Data/db.js";
import { validateOfflineSessionPayload } from "../Business-Logic/domain/offlineSync.js";
import { calculateFocusReward, applyRewardToForest } from "../Business-Logic/domain/rewards.js";
import { createTree, stageForFocusProgress } from "../Business-Logic/domain/trees.js";
import { eventsForFocusOutcome } from "../Business-Logic/domain/events.js";
import { domainEventBus } from "./domainEventsService.js";

function createError(code, message, statusCode = 400) {
  const error = new Error(message);
  error.code = code;
  error.statusCode = statusCode;
  return error;
}

export const offlineSyncService = Object.freeze({
  async syncOfflineSession({ userId, payload, now = new Date() }) {
    if (!userId) throw createError("UNAUTHORIZED", "Authentication required.", 401);

    // 1. Domain validation: timestamps, durations, bounds
    const validated = validateOfflineSessionPayload(payload, now);

    return withTransaction(async (client) => {
      // 2. Replay check: idempotency key
      await syncQueries.lockIdempotencyKey(client, validated.idempotencyKey);
      const existingSync = await syncQueries.findByIdempotencyKey(client, validated.idempotencyKey);
      if (existingSync) {
        if (existingSync.user_id !== userId) {
          throw createError("IDEMPOTENCY_KEY_CONFLICT", "Idempotency key is already in use.", 409);
        }
        const stored =
          typeof existingSync.response_payload === "string"
            ? JSON.parse(existingSync.response_payload)
            : existingSync.response_payload;
        if (!sameOfflineSubmission(existingSync, stored, validated)) {
          throw createError(
            "IDEMPOTENCY_KEY_CONFLICT",
            "Idempotency key was previously used with a different session payload.",
            409
          );
        }
        return {
          ...stored,
          idempotent: true
        };
      }

      // 3. Verify task ownership
      const task = await taskQueries.findById(client, validated.taskId, userId);
      if (!task) {
        throw createError("TASK_NOT_FOUND", "Task not found or access denied.", 404);
      }

      // 4. Duplicate session check: ensure clientSessionId not already processed
      const existingSession = await sessionQueries.findById(
        client,
        validated.clientSessionId,
        userId
      );
      if (existingSession) {
        const existingTree = await forestQueries.findBySessionId(client, validated.clientSessionId);
        if (
          !sameSessionSubmission(existingSession, validated) ||
          (existingTree && existingTree.species_id !== validated.speciesId)
        ) {
          throw createError(
            "SESSION_PAYLOAD_CONFLICT",
            "Client session ID was previously used with a different payload.",
            409
          );
        }
        const reward = calculateFocusReward({
          activeFocusSeconds: existingSession.active_focus_seconds,
          requestedFocusSeconds: existingSession.requested_focus_seconds
        });
        return {
          synced: true,
          session: existingSession,
          tree: existingTree,
          reward,
          idempotent: true
        };
      }

      const sessionOwnedByAnotherAccount = await sessionQueries.findByIdAnyUser(
        client,
        validated.clientSessionId
      );
      if (sessionOwnedByAnotherAccount) {
        throw createError("SESSION_ID_CONFLICT", "Client session ID is already in use.", 409);
      }

      // 5. Create focus session
      const sessionRecord = await sessionQueries.create(client, {
        id: validated.clientSessionId,
        userId,
        taskId: validated.taskId,
        mode: "pomodoro",
        phase: "focus",
        status: "completed",
        outcome: "completed",
        startedAt: validated.startedAt,
        endedAt: validated.endedAt,
        lastActiveAt: validated.endedAt,
        activeFocusSeconds: validated.activeFocusSeconds,
        pausedSeconds: 0,
        pauseCount: 0,
        requestedFocusSeconds: validated.requestedFocusSeconds,
        timer: { focusSeconds: validated.requestedFocusSeconds },
        policy: {},
        rewardEligible: true,
        serverAuthoritative: true,
        schemaVersion: 1
      });

      // 6. Calculate rewards
      const reward = calculateFocusReward({
        activeFocusSeconds: validated.activeFocusSeconds,
        requestedFocusSeconds: validated.requestedFocusSeconds
      });

      const ownedSpecies = await economyQueries.listUnlockedSpecies(client, userId);
      if (!ownedSpecies.includes(validated.speciesId)) {
        throw createError("SPECIES_NOT_UNLOCKED", "Species is not unlocked for this account.", 403);
      }

      // 7. Update balances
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

      // 8. Plant tree
      const existingTrees = await forestQueries.listByUser(client, userId);
      const treeDomain = createTree({
        id: crypto.randomUUID(),
        userId,
        focusSessionId: validated.clientSessionId,
        speciesId: validated.speciesId,
        stage: "sapling",
        focusMinutes: Math.floor(validated.activeFocusSeconds / 60),
        plantedAt: validated.endedAt,
        existingTrees
      });

      const createdTree = await forestQueries.createTree(client, treeDomain);
      const plantedTree = await forestQueries.updateProgress(client, createdTree.id, userId, {
        stage: stageForFocusProgress({
          activeFocusSeconds: validated.activeFocusSeconds,
          requestedFocusSeconds: validated.requestedFocusSeconds
        }),
        focusMinutes: Math.floor(validated.activeFocusSeconds / 60),
        alive: true
      });

      // 9. Update task tracked minutes
      if (reward.trackedMinutes > 0) {
        await taskQueries.updateTrackedMinutes(
          client,
          validated.taskId,
          userId,
          reward.trackedMinutes
        );
      }

      // 10. Record and dispatch domain events
      const events = eventsForFocusOutcome({
        session: {
          id: sessionRecord.id,
          taskId: validated.taskId,
          outcome: "completed",
          startedAt: validated.startedAt,
          endedAt: validated.endedAt,
          activeFocusSeconds: validated.activeFocusSeconds,
          requestedFocusSeconds: validated.requestedFocusSeconds,
          pausedSeconds: 0,
          rewardEligible: true
        },
        userId,
        reward
      });

      for (const event of events) {
        await domainEventBus.recordAndDispatch(client, event);
      }

      const responsePayload = {
        synced: true,
        session: sessionRecord,
        tree: plantedTree,
        reward,
        balances: newBalance
      };

      // 11. Record sync log for replay protection
      await syncQueries.createSyncLog(client, {
        id: crypto.randomUUID(),
        userId,
        idempotencyKey: validated.idempotencyKey,
        clientSessionId: validated.clientSessionId,
        status: "processed",
        responsePayload
      });

      return {
        ...responsePayload,
        idempotent: false
      };
    });
  }
});

function sameOfflineSubmission(existingSync, stored, validated) {
  const session = stored?.session ?? {};
  return (
    existingSync.client_session_id === validated.clientSessionId &&
    sameTimestamp(session.started_at ?? session.startedAt, validated.startedAt) &&
    sameTimestamp(session.ended_at ?? session.endedAt, validated.endedAt) &&
    Number(session.active_focus_seconds ?? session.activeFocusSeconds) ===
      validated.activeFocusSeconds &&
    Number(session.requested_focus_seconds ?? session.requestedFocusSeconds) ===
      validated.requestedFocusSeconds &&
    (stored?.tree?.species_id ?? stored?.tree?.speciesId ?? validated.speciesId) ===
      validated.speciesId &&
    (session.task_id ?? session.taskId) === validated.taskId
  );
}

function sameSessionSubmission(existingSession, validated) {
  return (
    existingSession.task_id === validated.taskId &&
    sameTimestamp(existingSession.started_at, validated.startedAt) &&
    sameTimestamp(existingSession.ended_at, validated.endedAt) &&
    Number(existingSession.active_focus_seconds) === validated.activeFocusSeconds &&
    Number(existingSession.requested_focus_seconds) === validated.requestedFocusSeconds
  );
}

function sameTimestamp(left, right) {
  const leftMs = Date.parse(left);
  const rightMs = Date.parse(right);
  return Number.isFinite(leftMs) && Number.isFinite(rightMs) && leftMs === rightMs;
}
