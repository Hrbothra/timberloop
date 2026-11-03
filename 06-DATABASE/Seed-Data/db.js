/**
 * Focus Forge — PostgreSQL Database Layer
 *
 * Responsibilities:
 * - PostgreSQL connection pooling
 * - Database configuration
 * - Safe parameterized queries
 * - Transactions
 * - Database health checks
 * - Pool diagnostics
 * - Graceful shutdown
 * - Authentication/user/session persistence
 *
 * Design principle:
 * This file provides the database boundary for the backend without
 * spreading PostgreSQL-specific code throughout the application.
 */

import pg from "pg";

import { sessionQueries } from "../Queries/sessionQueries.js";
import { forestQueries } from "../Queries/forestQueries.js";
import { economyQueries } from "../Queries/economyQueries.js";
import { statsQueries } from "../Queries/statsQueries.js";
import { eventQueries } from "../Queries/eventQueries.js";
import { syncQueries } from "../Queries/syncQueries.js";
import { taskQueries } from "../Queries/taskQueries.js";
import { integrityQueries } from "../Queries/integrityQueries.js";
import { integrationQueries } from "../Queries/integrationQueries.js";
import { chatQueries } from "../Queries/chatQueries.js";
import { monkQueries } from "../Queries/monkQueries.js";

const { Pool } = pg;

export {
  sessionQueries,
  forestQueries,
  economyQueries,
  statsQueries,
  eventQueries,
  syncQueries,
  taskQueries,
  integrityQueries,
  integrationQueries,
  chatQueries,
  monkQueries
};

/* -------------------------------------------------------------------------- */
/* Environment Helpers                                                        */
/* -------------------------------------------------------------------------- */

function getEnv(name, fallback = undefined) {
  const value = process.env[name];

  if (value === undefined || value === "") {
    return fallback;
  }

  return value;
}

function getPositiveIntegerEnv(name, fallback) {
  const value = getEnv(name);

  if (value === undefined) {
    return fallback;
  }

  const parsed = Number.parseInt(value, 10);

  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${name} must be a positive integer.`);
  }

  return parsed;
}

function getNonNegativeIntegerEnv(name, fallback) {
  const value = getEnv(name);

  if (value === undefined) {
    return fallback;
  }

  const parsed = Number.parseInt(value, 10);

  if (!Number.isInteger(parsed) || parsed < 0) {
    throw new Error(`${name} must be a non-negative integer.`);
  }

  return parsed;
}

function getBooleanEnv(name, fallback) {
  const value = getEnv(name);

  if (value === undefined) {
    return fallback;
  }

  return ["true", "1", "yes", "on"].includes(value.toLowerCase());
}

/* -------------------------------------------------------------------------- */
/* Configuration                                                              */
/* -------------------------------------------------------------------------- */

const NODE_ENV = getEnv("NODE_ENV", "development");

const DATABASE_URL = getEnv("DATABASE_URL");

if (!DATABASE_URL) {
  throw new Error("DATABASE_URL is required.");
}

const DB_POOL_MAX = getPositiveIntegerEnv("DB_POOL_MAX", 10);

const DB_POOL_MIN = getNonNegativeIntegerEnv("DB_POOL_MIN", 0);

const DB_IDLE_TIMEOUT_MS = getPositiveIntegerEnv("DB_IDLE_TIMEOUT_MS", 30_000);

const DB_CONNECTION_TIMEOUT_MS = getPositiveIntegerEnv("DB_CONNECTION_TIMEOUT_MS", 10_000);

const DB_STATEMENT_TIMEOUT_MS = getPositiveIntegerEnv("DB_STATEMENT_TIMEOUT_MS", 15_000);

const DB_QUERY_TIMEOUT_MS = getPositiveIntegerEnv("DB_QUERY_TIMEOUT_MS", 20_000);

const DB_LOCK_TIMEOUT_MS = getPositiveIntegerEnv("DB_LOCK_TIMEOUT_MS", 5_000);

const DB_IDLE_IN_TRANSACTION_TIMEOUT_MS = getPositiveIntegerEnv(
  "DB_IDLE_IN_TRANSACTION_TIMEOUT_MS",
  30_000
);

const DB_SSL = getBooleanEnv("DB_SSL", NODE_ENV === "production");

const DB_SSL_REJECT_UNAUTHORIZED = getBooleanEnv("DB_SSL_REJECT_UNAUTHORIZED", true);

const DB_APPLICATION_NAME = getEnv("DB_APPLICATION_NAME", "focus-forge-api");

/* -------------------------------------------------------------------------- */
/* PostgreSQL Pool                                                            */
/* -------------------------------------------------------------------------- */

export const pool = new Pool({
  connectionString: DATABASE_URL,

  max: DB_POOL_MAX,
  min: DB_POOL_MIN,

  idleTimeoutMillis: DB_IDLE_TIMEOUT_MS,

  connectionTimeoutMillis: DB_CONNECTION_TIMEOUT_MS,

  statement_timeout: DB_STATEMENT_TIMEOUT_MS,

  query_timeout: DB_QUERY_TIMEOUT_MS,

  application_name: DB_APPLICATION_NAME,

  keepAlive: true,

  ...(DB_SSL
    ? {
        ssl: {
          rejectUnauthorized: DB_SSL_REJECT_UNAUTHORIZED
        }
      }
    : {})
});

/* -------------------------------------------------------------------------- */
/* Pool Error Handling                                                        */
/* -------------------------------------------------------------------------- */

pool.on("error", (error) => {
  /**
   * Never log:
   * - DATABASE_URL
   * - passwords
   * - session tokens
   * - query parameters
   */
  console.error("[database] PostgreSQL pool error:", {
    message: error.message,
    code: error.code
  });
});

/* -------------------------------------------------------------------------- */
/* Query Helpers                                                              */
/* -------------------------------------------------------------------------- */

/**
 * Execute a parameterized query.
 *
 * Example:
 *
 * await query(
 *   "SELECT * FROM users WHERE id = $1",
 *   [userId]
 * );
 */
export async function query(text, values = []) {
  if (typeof text !== "string" || text.trim() === "") {
    throw new TypeError("Database query text must be a non-empty string.");
  }

  if (!Array.isArray(values)) {
    throw new TypeError("Database query values must be an array.");
  }

  return pool.query(text, values);
}

/**
 * Return the first row or null.
 */
export async function queryOne(text, values = []) {
  const result = await query(text, values);

  return result.rows[0] ?? null;
}

/**
 * Return all rows.
 */
export async function queryMany(text, values = []) {
  const result = await query(text, values);

  return result.rows;
}

/**
 * Execute a write operation where only rowCount/command matter.
 */
export async function execute(text, values = []) {
  const result = await query(text, values);

  return {
    rowCount: result.rowCount,

    command: result.command
  };
}

/* -------------------------------------------------------------------------- */
/* Transactions                                                               */
/* -------------------------------------------------------------------------- */

/**
 * Execute operations inside one PostgreSQL transaction.
 *
 * Automatically:
 * - obtains a dedicated client
 * - begins transaction
 * - applies transaction-level safety timeouts
 * - commits on success
 * - rolls back on failure
 * - releases the client
 */
export async function withTransaction(userIdOrCallback, maybeCallback) {
  // Supports both call styles used across the codebase:
  //   withTransaction(async (client) => { ... })          // no RLS context
  //   withTransaction(userId, async (client) => { ... })  // sets app.user_id
  let userId = null;
  let callback = userIdOrCallback;
  if (typeof userIdOrCallback !== "function") {
    userId = userIdOrCallback;
    callback = maybeCallback;
  }
  if (typeof callback !== "function") {
    throw new TypeError("Transaction callback must be a function.");
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    if (userId) {
      await setAppUserContext(client, userId);
    }

    await client.query(`SET LOCAL lock_timeout = '${DB_LOCK_TIMEOUT_MS}ms'`);

    await client.query(
      `SET LOCAL idle_in_transaction_session_timeout = '${DB_IDLE_IN_TRANSACTION_TIMEOUT_MS}ms'`
    );

    const result = await callback(client);

    await client.query("COMMIT");

    return result;
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch (rollbackError) {
      console.error("[database] Transaction rollback failed:", {
        message: rollbackError.message,
        code: rollbackError.code
      });
    }

    throw error;
  } finally {
    client.release();
  }
}

/* -------------------------------------------------------------------------- */
/* Database Health                                                            */
/* -------------------------------------------------------------------------- */

export async function checkDatabase() {
  const startedAt = Date.now();

  try {
    const result = await pool.query("SELECT 1 AS ok");

    return {
      ok: result.rows[0]?.ok === 1,

      latencyMs: Date.now() - startedAt
    };
  } catch (error) {
    return {
      ok: false,

      latencyMs: Date.now() - startedAt,

      error: {
        message: error.message,

        code: error.code
      }
    };
  }
}

/* -------------------------------------------------------------------------- */
/* Pool Diagnostics                                                           */
/* -------------------------------------------------------------------------- */

export function getDatabasePoolStats() {
  return {
    total: pool.totalCount,

    idle: pool.idleCount,

    waiting: pool.waitingCount,

    max: DB_POOL_MAX,

    min: DB_POOL_MIN
  };
}

/* -------------------------------------------------------------------------- */
/* Session Maintenance                                                        */
/* -------------------------------------------------------------------------- */

/**
 * Remove sessions that can no longer become valid.
 *
 * This is intended to be called periodically by the backend rather
 * than on every authentication request.
 */
export async function cleanupExpiredSessions() {
  return execute(
    `
      DELETE FROM sessions
      WHERE
        expires_at <= NOW()
        OR (
          idle_expires_at <= NOW()
          AND revoked_at IS NULL
        )
        OR revoked_at <= NOW() - INTERVAL '30 days'
    `
  );
}

/* -------------------------------------------------------------------------- */
/* Authentication Repository                                                  */
/* -------------------------------------------------------------------------- */

export const authDb = Object.freeze({
  /* ------------------------------------------------------------------------ */
  /* Users                                                                    */
  /* ------------------------------------------------------------------------ */

  async findUserByEmail(email) {
    return queryOne(
      `
        SELECT
          id,
          email,
          password_hash,
          username,
          created_at,
          updated_at
        FROM users
        WHERE email = $1
        LIMIT 1
      `,
      [email]
    );
  },

  async findUserById(userId) {
    return queryOne(
      `
        SELECT
          id,
          email,
          password_hash,
          username,
          created_at,
          updated_at
        FROM users
        WHERE id = $1
        LIMIT 1
      `,
      [userId]
    );
  },

  async createUser({ email, passwordHash, username }) {
    return queryOne(
      `
        INSERT INTO users (
          email,
          password_hash,
          username
        )
        VALUES ($1, $2, $3)
        RETURNING
          id,
          email,
          password_hash,
          username,
          created_at,
          updated_at
      `,
      [email, passwordHash, username]
    );
  },

  async updatePassword(userId, passwordHash) {
    return execute(
      `
        UPDATE users
        SET
          password_hash = $2,
          updated_at = NOW()
        WHERE id = $1
      `,
      [userId, passwordHash]
    );
  },

  /* ------------------------------------------------------------------------ */
  /* Sessions                                                                 */
  /* ------------------------------------------------------------------------ */

  async createSession({ userId, tokenHash, createdAt, lastSeenAt, idleExpiresAt, expiresAt }) {
    return queryOne(
      `
        INSERT INTO sessions (
          user_id,
          token_hash,
          created_at,
          last_seen_at,
          idle_expires_at,
          expires_at
        )
        VALUES (
          $1,
          $2,
          $3,
          $4,
          $5,
          $6
        )
        RETURNING
          id,
          user_id,
          created_at,
          last_seen_at,
          idle_expires_at,
          expires_at
      `,
      [userId, tokenHash, createdAt, lastSeenAt, idleExpiresAt, expiresAt]
    );
  },

  async findValidSessionByTokenHash(tokenHash) {
    return queryOne(
      `
        SELECT
          id,
          user_id,
          created_at,
          last_seen_at,
          idle_expires_at,
          expires_at,
          revoked_at
        FROM sessions
        WHERE
          token_hash = $1
          AND revoked_at IS NULL
          AND expires_at > NOW()
          AND idle_expires_at > NOW()
        LIMIT 1
      `,
      [tokenHash]
    );
  },

  async touchSession(sessionId) {
    return execute(
      `
        UPDATE sessions
        SET
          last_seen_at = NOW(),
          idle_expires_at = LEAST(
            NOW() + INTERVAL '7 days',
            expires_at
          )
        WHERE
          id = $1
          AND revoked_at IS NULL
          AND expires_at > NOW()
      `,
      [sessionId]
    );
  },

  async revokeSessionByTokenHash(tokenHash) {
    return execute(
      `
        UPDATE sessions
        SET
          revoked_at = NOW()
        WHERE
          token_hash = $1
          AND revoked_at IS NULL
      `,
      [tokenHash]
    );
  },

  async revokeAllUserSessions(userId) {
    return execute(
      `
        UPDATE sessions
        SET
          revoked_at = NOW()
        WHERE
          user_id = $1
          AND revoked_at IS NULL
      `,
      [userId]
    );
  },

  async revokeSessionById(sessionId) {
    return execute(
      `
        UPDATE sessions
        SET
          revoked_at = NOW()
        WHERE
          id = $1
          AND revoked_at IS NULL
      `,
      [sessionId]
    );
  }
});

/* -------------------------------------------------------------------------- */
/* Shutdown                                                                   */
/* -------------------------------------------------------------------------- */

/**
 * Gracefully close all PostgreSQL connections.
 *
 * Call this during server shutdown.
 */
export async function closeDatabase() {
  await pool.end();
}

/**
 * Set the app.user_id session variable for RLS policy enforcement.
 * Must be called inside a transaction when user identity is known.
 */
export async function setAppUserContext(client, userId) {
  if (!userId) throw new Error("userId required for RLS context");
  const safeUserId = userId.replace(/'/g, "''");
  await client.query(`SET LOCAL app.user_id = '${safeUserId}'`);
}

/* -------------------------------------------------------------------------- */
/* Public Configuration                                                       */
/* -------------------------------------------------------------------------- */

export const DB_CONFIG = Object.freeze({
  nodeEnv: NODE_ENV,

  poolMax: DB_POOL_MAX,

  poolMin: DB_POOL_MIN,

  idleTimeoutMs: DB_IDLE_TIMEOUT_MS,

  connectionTimeoutMs: DB_CONNECTION_TIMEOUT_MS,

  statementTimeoutMs: DB_STATEMENT_TIMEOUT_MS,

  queryTimeoutMs: DB_QUERY_TIMEOUT_MS,

  lockTimeoutMs: DB_LOCK_TIMEOUT_MS,

  idleInTransactionTimeoutMs: DB_IDLE_IN_TRANSACTION_TIMEOUT_MS,

  ssl: DB_SSL,

  applicationName: DB_APPLICATION_NAME
});
