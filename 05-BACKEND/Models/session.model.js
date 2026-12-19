/**
 * Session Model — Timberloop / Focus Forge
 * 
 * Data model for focus sessions with reward calculation
 * according to the explicit reward policy.
 * 
 * Reward Policy:
 * - Full reward: activeTimeRatio >= 0.98 → 30 XP + 10 cosmetic currency
 * - Partial reward: actualDuration >= 480s → 15 XP (no cosmetic currency)
 * - Default: no reward
 * 
 * Uses SQLite via `node:sqlite` `DatabaseSync`.
 */

import db from '../db.js';
import { performance } from 'perf_hooks';

// Session table name
const TABLE_NAME = 'focus_sessions';

// Reward policy constants
const REWARD_POLICY = {
  // Full reward threshold ratio (active time / total time)
  FULL_RATIO: 0.98,
  // Full reward XP
  FULL_XP: 30,
  // Full reward cosmetic currency
  FULL_CURRENCY: 10,
  // Partial reward minimum active seconds
  PARTIAL_MIN_SECONDS: 480,
  // Partial reward XP
  PARTIAL_XP: 15,
  // Partial reward cosmetic currency
  PARTIAL_CURRENCY: 0,
};

// Create a new focus session
export const create = async ({ userId, durationMinutes }) => {
  const startedAt = new Date();
  const endedAt = new Date(Date.now() + durationMinutes * 60 * 1000);

  const sql = `
    INSERT INTO focus_sessions
    (id, userId, durationMinutes, status, startedAt, endedAt, created_at, updated_at)
    VALUES (?, ?, ?, 'running', ?, ?, datetime('now'), datetime('now'))
  `;

  const id = `session_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;

  db.exec(sql, [id, userId, durationMinutes, startedAt, endedAt]);

  return {
    id,
    userId,
    durationMinutes,
    status: 'running',
    startedAt,
    endedAt,
    rewardXp: 0,
    rewardCurrency: 0,
  };
};

// Complete a focus session and calculate rewards
export const complete = async ({ userId, actualDurationMinutes }) => {
  // Get the current running session
  const getSessionSql = `
    SELECT * FROM focus_sessions
    WHERE userId = ? AND status = 'running'
    ORDER BY startedAt DESC
    LIMIT 1
  `;
  const sessionResult = db.exec(getSessionSql, [userId]);
  let session;

  if (sessionResult && sessionResult.length > 0) {
    const rows = sessionResult[0];
    if (rows && rows.a_rows && rows.a_rows.length > 0) {
      session = rows.a_rows[0];
    } else if (rows.a) {
      session = rows.a[0];
    }
  }

  if (!session) {
    return null;
  }

  // Calculate reward based on policy
  const activeTimeRatio = actualDurationMinutes / session.durationMinutes;
  let rewardXp = 0;
  let rewardCurrency = 0;

  if (activeTimeRatio >= REWARD_POLICY.FULL_RATIO) {
    // Full reward
    rewardXp = REWARD_POLICY.FULL_XP;
    rewardCurrency = REWARD_POLICY.FULL_CURRENCY;
  } else if (actualDurationMinutes >= REWARD_POLICY.PARTIAL_MIN_SECONDS / 60) {
    // Partial reward (480+ seconds = 8 minutes)
    rewardXp = REWARD_POLICY.PARTIAL_XP;
    rewardCurrency = REWARD_POLICY.PARTIAL_CURRENCY;
  }

  // Update session status and rewards
  const updateSql = `
    UPDATE focus_sessions
    SET status = 'completed',
        actualDurationMinutes = ?,
        activeTimeRatio = ?,
        rewardXp = ?,
        rewardCurrency = ?,
        completed_at = datetime('now'),
        updated_at = datetime('now')
    WHERE id = ?
  `;

  db.exec(updateSql, [
    actualDurationMinutes,
    activeTimeRatio,
    rewardXp,
    rewardCurrency,
    session.id,
  ]);

  // Return updated session with rewards
  return {
    id: session.id,
    userId: session.userId,
    durationMinutes: session.durationMinutes,
    actualDurationMinutes,
    activeTimeRatio: Number(activeTimeRatio.toFixed(2)),
    status: 'completed',
    startedAt: session.startedAt,
    completedAt: new Date(),
    rewardXp,
    rewardCurrency,
  };
};

// Fail a focus session
export const fail = async ({ userId, durationMinutes }) => {
  // Get the current running session
  const getSessionSql = `
    SELECT * FROM focus_sessions
    WHERE userId = ? AND status = 'running'
    ORDER BY startedAt DESC
    LIMIT 1
  `;
  const sessionResult = db.exec(getSessionSql, [userId]);

  let session;

  if (sessionResult && sessionResult.length > 0) {
    const rows = sessionResult[0];
    if (rows && rows.a_rows && rows.a_rows.length > 0) {
      session = rows.a_rows[0];
    } else if (rows.a) {
      session = rows.a[0];
    }
  }

  if (!session) {
    return null;
  }

  // Update session status to failed
  const updateSql = `
    UPDATE focus_sessions
    SET status = 'failed',
        durationMinutes = ?,
        failed_at = datetime('now'),
        updated_at = datetime('now')
    WHERE id = ?
  `;

  db.exec(updateSql, [durationMinutes || session.durationMinutes, session.id]);

  return {
    id: session.id,
    userId: session.userId,
    durationMinutes: session.durationMinutes,
    status: 'failed',
    failedAt: new Date(),
    failReason: 'User abandoned session before completion',
  };
};

// Get active session for user
export const getActive = async ({ userId }) => {
  const sql = `
    SELECT * FROM focus_sessions
    WHERE userId = ? AND status = 'running'
    ORDER BY startedAt DESC
    LIMIT 1
  `;
  const result = db.exec(sql, [userId]);

  if (result && result.length > 0) {
    const rows = result[0];
    if (rows && rows.a_rows && rows.a_rows.length > 0) {
      return { ...rows.a_rows[0], active: true };
    }
    if (rows.a) {
      return { ...rows.a, active: true };
    }
  }

  return null;
};

// Get session by ID
export const findById = async (id) => {
  const sql = `SELECT * FROM focus_sessions WHERE id = ?`;
  const result = db.exec(sql, [id]);

  if (result && result.length > 0) {
    const rows = result[0];
    if (rows && rows.a_rows && rows.a_rows.length > 0) {
      return { ...rows.a_rows[0] };
    }
    if (rows.a) {
      return { ...rows.a };
    }
  }

  return null;
};

// Get session history for user (completed + failed)
export const getHistory = async ({ userId }) => {
  const sql = `
    SELECT * FROM focus_sessions
    WHERE userId = ?
    ORDER BY startedAt DESC
  `;
  const result = db.exec(sql, [userId]);

  if (result && result.length > 0) {
    const rows = result[0];
    if (rows && rows.a_rows) {
      return rows.a_rows.map((row) => ({ ...row, active: row.status === 'running' }));
    }
    if (rows.a) {
      return rows.a.map((row) => ({ ...row, active: row.status === 'running' }));
    }
  }

  return [];
};

export default {
  create,
  complete,
  fail,
  getActive,
  findById,
  getHistory,
};