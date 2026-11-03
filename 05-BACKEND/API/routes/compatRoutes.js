/**
 * Focus Forge — SPA Compatibility Routes
 *
 * The canonical backend exposes a task-centric API (`POST /api/sessions`,
 * `POST /api/sessions/:id/complete`, ...). The Timberloop SPA was built against
 * a slightly smaller contract (`POST /api/session/start`, `/complete`,
 * `/fail`, `/active`, `/api/stats/summary`, `/api/forest/tree`, ...).
 *
 * Rather than fork the data model, this module adapts the SPA's calls onto the
 * canonical PostgreSQL services so both clients share one source of truth.
 * No business rule is duplicated here beyond shaping responses.
 */

import crypto from "node:crypto";
import {
  withTransaction,
  sessionQueries,
  forestQueries,
  economyQueries,
  taskQueries
} from "../../../06-DATABASE/Seed-Data/db.js";
import { focusSessionService } from "../../Services/focusSessionService.js";
import { economyService } from "../../Services/economyService.js";
import { requireAuthMiddleware } from "../../Middleware/authMiddleware.js";
import { assertString } from "../../Validation/validators.js";

const DAILY_XP_CAP = 300;
const DEFAULT_TASK_TITLE = "Quick focus";
const MIN_DURATION_MIN = 5;
const MAX_DURATION_MIN = 120;

function toIso(value) {
  if (!value) return null;
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString();
}

function toDayKey(value) {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function serializeSession(r) {
  if (!r) return null;
  return {
    id: r.id,
    userId: r.user_id,
    mode: r.mode,
    status: r.status,
    outcome: r.outcome,
    failureReason: r.failure_reason,
    startedAt: toIso(r.started_at),
    endedAt: r.ended_at ? toIso(r.ended_at) : null,
    activeFocusSeconds: Number(r.active_focus_seconds),
    requestedFocusSeconds: Number(r.requested_focus_seconds),
    rewardEligible: Boolean(r.reward_eligible)
  };
}

function mapTree(r) {
  if (!r) return null;
  return {
    id: r.id,
    speciesId: r.species_id,
    stage: r.stage,
    plantedAt: toIso(r.planted_at),
    focusMinutes: Number(r.focus_minutes),
    position: [Number(r.position_x), Number(r.position_y), Number(r.position_z)],
    rotationY: Number(r.rotation_y),
    scale: Number(r.scale),
    seed: Number(r.seed),
    alive: Boolean(r.alive)
  };
}

function mapReward(reward) {
  return {
    xp: Number(reward?.xp ?? 0),
    cosmeticCurrency: Number(reward?.cosmeticCurrency ?? reward?.cosmetics ?? 0)
  };
}

function clampDuration(value) {
  const n = Math.round(Number(value));
  if (!Number.isFinite(n)) return 25;
  return Math.max(MIN_DURATION_MIN, Math.min(MAX_DURATION_MIN, n));
}

/** Reuse a single lightweight task per user so sessions stay task-bound. */
async function ensureDefaultTask(client, userId) {
  const { rows } = await client.query(
    `SELECT id FROM tasks
     WHERE user_id = $1 AND title = $2 AND archived_at IS NULL
     ORDER BY created_at ASC LIMIT 1`,
    [userId, DEFAULT_TASK_TITLE]
  );
  if (rows[0]) return rows[0].id;
  const id = crypto.randomUUID();
  await taskQueries.create(client, {
    id,
    userId,
    title: DEFAULT_TASK_TITLE,
    status: "in_progress"
  });
  return id;
}

function dayDiff(a, b) {
  const da = Date.parse(`${a}T00:00:00Z`);
  const db = Date.parse(`${b}T00:00:00Z`);
  return Math.round((db - da) / 86400000);
}

function computeStreaks(dayKeys) {
  const keys = [...new Set(dayKeys.map(toDayKey))].sort();
  if (keys.length === 0) return { currentStreak: 0, bestStreak: 0 };

  let bestStreak = 1;
  let run = 1;
  for (let i = 1; i < keys.length; i += 1) {
    run = dayDiff(keys[i - 1], keys[i]) === 1 ? run + 1 : 1;
    if (run > bestStreak) bestStreak = run;
  }

  const set = new Set(keys);
  let probe = new Date();
  if (!set.has(toDayKey(probe))) probe = new Date(probe.getTime() - 86400000);
  let currentStreak = 0;
  while (set.has(toDayKey(probe))) {
    currentStreak += 1;
    probe = new Date(probe.getTime() - 86400000);
  }
  return { currentStreak, bestStreak };
}

async function computeSummary(client, userId) {
  const { rows: sRows } = await client.query(
    `SELECT
       COUNT(*)::int AS sessions,
       COUNT(*) FILTER (WHERE status = 'completed')::int AS completed,
       COALESCE(SUM(CASE WHEN status = 'completed' THEN active_focus_seconds ELSE 0 END), 0)::bigint AS focus_seconds
     FROM focus_sessions WHERE user_id = $1`,
    [userId]
  );
  const s = sRows[0];

  const { rows: tRows } = await client.query(
    `SELECT COUNT(*)::int AS trees, COUNT(*) FILTER (WHERE alive)::int AS trees_alive
     FROM saplings WHERE user_id = $1`,
    [userId]
  );

  const { rows: pRows } = await client.query(
    `SELECT COUNT(*)::int AS purchases FROM purchases WHERE user_id = $1`,
    [userId]
  );

  const { rows: xRows } = await client.query(
    `SELECT COALESCE(SUM(amount), 0)::int AS xp_today
     FROM currency_transactions
     WHERE user_id = $1 AND currency = 'xp' AND amount > 0
       AND created_at::date = (now() AT TIME ZONE 'UTC')::date`,
    [userId]
  );

  const { rows: dRows } = await client.query(
    `SELECT DISTINCT (ended_at AT TIME ZONE 'UTC')::date AS d
     FROM focus_sessions
     WHERE user_id = $1 AND status = 'completed' AND ended_at IS NOT NULL
     ORDER BY d DESC`,
    [userId]
  );

  const balance = await economyQueries.getBalance(client, userId);
  const { currentStreak, bestStreak } = computeStreaks(dRows.map((r) => r.d));
  const focusMinutes = Math.floor(Number(s.focus_seconds) / 60);

  return {
    account: {
      xp: Number(balance.xp ?? 0),
      cosmeticCurrency: Number(balance.cosmetic_currency ?? 0),
      wither: Number(balance.wither ?? 0)
    },
    totals: {
      sessions: s.sessions,
      completed: s.completed,
      xp: Number(balance.xp ?? 0),
      cosmetics: Number(balance.cosmetic_currency ?? 0),
      trees: tRows[0].trees,
      treesAlive: tRows[0].trees_alive,
      purchases: pRows[0].purchases,
      focusMinutes,
      xpToday: xRows[0].xp_today,
      dailyXpCap: DAILY_XP_CAP
    },
    // Convenience mirrors some components read directly.
    completed: s.completed,
    focusMinutes,
    currentStreak,
    bestStreak,
    timezone: "UTC"
  };
}

async function computeDaily(client, userId, days) {
  const { rows } = await client.query(
    `SELECT
       (started_at AT TIME ZONE 'UTC')::date AS d,
       COUNT(*)::int AS sessions,
       COUNT(*) FILTER (WHERE status = 'completed')::int AS completed,
       COALESCE(SUM(CASE WHEN status = 'completed' THEN active_focus_seconds ELSE 0 END), 0)::bigint AS focus_seconds
     FROM focus_sessions
     WHERE user_id = $1 AND started_at >= now() - ($2::int * INTERVAL '1 day')
     GROUP BY d ORDER BY d ASC`,
    [userId, days]
  );
  return rows.map((r) => ({
    date: toDayKey(r.d),
    sessions: r.sessions,
    completed: r.completed,
    minutes: Math.floor(Number(r.focus_seconds) / 60),
    xp: 0
  }));
}

export function registerCompatRoutes(router) {
  // ── Start a session (SPA contract) ──────────────────────────────────────
  router.post("/api/session/start", async (req, reply) => {
    await requireAuthMiddleware(req);
    const durationMinutes = clampDuration(req.body?.durationMinutes);
    const speciesId =
      typeof req.body?.speciesId === "string" && req.body.speciesId.trim()
        ? req.body.speciesId.trim()
        : "oak";

    const taskId = req.body?.taskId
      ? assertString(req.body.taskId, "taskId", 1, 200)
      : await withTransaction((client) => ensureDefaultTask(client, req.userId));

    const result = await focusSessionService.createSession({
      userId: req.userId,
      taskId,
      durationMinutes,
      speciesId
    });

    reply.status(201).send({
      session: serializeSession(result.session),
      tree: mapTree(result.tree)
    });
  });

  // ── Active session recovery (must precede /api/session/:id) ─────────────
  router.get("/api/session/active", async (req, reply) => {
    await requireAuthMiddleware(req);
    const row = await withTransaction(async (client) => {
      const res = await client.query(
        `SELECT * FROM focus_sessions
         WHERE user_id = $1 AND status IN ('running', 'paused')
         ORDER BY started_at DESC LIMIT 1`,
        [req.userId]
      );
      return res.rows[0] ?? null;
    });

    if (!row) return reply.send({ session: null, secondsRemaining: 0 });

    const requested = Number(row.requested_focus_seconds);
    const activeBase = Number(row.active_focus_seconds);
    const sinceLastActive =
      row.status === "running"
        ? Math.max(0, Math.floor((Date.now() - new Date(row.last_active_at).getTime()) / 1000))
        : 0;
    const secondsRemaining = Math.max(0, requested - (activeBase + sinceLastActive));

    reply.send({ session: serializeSession(row), secondsRemaining });
  });

  // ── Complete a session ──────────────────────────────────────────────────
  router.post("/api/session/complete", async (req, reply) => {
    await requireAuthMiddleware(req);
    const id = assertString(req.body?.id, "id", 1, 200);
    const result = await focusSessionService.completeSession(
      id,
      req.userId,
      new Date().toISOString(),
      {}
    );
    reply.send({
      session: serializeSession(result.session),
      tree: mapTree(result.tree),
      rewards: mapReward(result.reward),
      balances: result.balances
        ? {
            xp: Number(result.balances.xp ?? 0),
            cosmeticCurrency: Number(result.balances.cosmetic_currency ?? 0)
          }
        : undefined,
      idempotent: Boolean(result.idempotent)
    });
  });

  // ── Abandon a session ───────────────────────────────────────────────────
  router.post("/api/session/fail", async (req, reply) => {
    await requireAuthMiddleware(req);
    const id = assertString(req.body?.id, "id", 1, 200);
    const reason =
      typeof req.body?.reason === "string" && req.body.reason.trim()
        ? req.body.reason.trim().slice(0, 200)
        : "user_ended";
    const result = await focusSessionService.abandonSession(id, req.userId, reason);
    reply.send({
      session: serializeSession(result.session),
      tree: mapTree(result.tree),
      rewards: mapReward(result.reward)
    });
  });

  // ── Session by id (alias of /api/sessions/:id) ──────────────────────────
  router.get("/api/session/:id", async (req, reply) => {
    await requireAuthMiddleware(req);
    const result = await focusSessionService.getSession(req.params.id, req.userId);
    reply.send({ session: serializeSession(result.session), tree: mapTree(result.tree) });
  });

  // ── Plant/lookup the tree for a session ─────────────────────────────────
  // The canonical service already plants the sapling when the session starts,
  // so this is idempotent: it returns the existing tree.
  router.post("/api/forest/tree", async (req, reply) => {
    await requireAuthMiddleware(req);
    const sessionId =
      typeof req.body?.sessionId === "string" && req.body.sessionId.trim()
        ? req.body.sessionId.trim()
        : null;
    if (!sessionId) return reply.status(201).send({ tree: null });

    const tree = await withTransaction((client) =>
      forestQueries.findBySessionId(client, sessionId)
    );
    reply.status(201).send({ tree: mapTree(tree) });
  });

  // ── Stats summary + daily series ────────────────────────────────────────
  router.get("/api/stats/summary", async (req, reply) => {
    await requireAuthMiddleware(req);
    const summary = await withTransaction((client) => computeSummary(client, req.userId));
    reply.send(summary);
  });

  router.get("/api/stats/daily", async (req, reply) => {
    await requireAuthMiddleware(req);
    const parsed = Number.parseInt(req.query?.days, 10);
    const days = Math.max(1, Math.min(365, Number.isFinite(parsed) ? parsed : 30));
    const daily = await withTransaction((client) => computeDaily(client, req.userId, days));
    reply.send({ daily, days });
  });

  // ── Shop purchase (alias of /api/shop/purchase) ─────────────────────────
  router.post("/api/shop/buy", async (req, reply) => {
    await requireAuthMiddleware(req);
    const itemId =
      typeof req.body?.itemId === "string" && req.body.itemId.trim()
        ? req.body.itemId.trim()
        : req.body?.speciesId;
    const result = await economyService.purchaseSpecies({
      userId: req.userId,
      speciesId: assertString(itemId, "itemId", 1, 100),
      idempotencyKey: req.body?.idempotencyKey ?? null
    });
    reply.status(result.idempotent ? 200 : 201).send({
      ok: true,
      purchase: result.purchase,
      balance: result.balance,
      idempotent: Boolean(result.idempotent)
    });
  });
}
