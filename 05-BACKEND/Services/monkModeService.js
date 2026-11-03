/**
 * Focus Forge — Monk Mode configuration service.
 *
 * This is a persistence and synchronization boundary for a future extension
 * or desktop companion. It intentionally does not claim to block websites
 * from a normal browser tab.
 */

import { withTransaction, monkQueries, sessionQueries } from "../../06-DATABASE/Seed-Data/db.js";
import { assertDomainList, assertString } from "../Validation/validators.js";

function serviceError(code, message, statusCode = 400) {
  const error = new Error(message);
  error.code = code;
  error.statusCode = statusCode;
  return error;
}

export const monkModeService = Object.freeze({
  async getConfig(userId) {
    if (!userId) throw serviceError("UNAUTHORIZED", "Authentication required.", 401);
    return withTransaction(async (client) => {
      const config = await monkQueries.getConfig(client, userId);
      return config ? mapConfig(config) : defaultConfig();
    });
  },

  async updateConfig(userId, { enabled = false, blockedDomains = [], focusSessionId = null } = {}) {
    if (!userId) throw serviceError("UNAUTHORIZED", "Authentication required.", 401);
    if (typeof enabled !== "boolean") {
      throw serviceError("INVALID_ENABLED", "enabled must be a boolean.", 400);
    }
    const domains = assertDomainList(blockedDomains);
    let sessionId = null;
    if (focusSessionId !== null && focusSessionId !== undefined) {
      sessionId = assertString(focusSessionId, "focusSessionId", 1, 200);
    }

    return withTransaction(async (client) => {
      if (sessionId) {
        const session = await sessionQueries.findById(client, sessionId, userId);
        if (!session) {
          throw serviceError("SESSION_NOT_FOUND", "Focus session not found or access denied.", 404);
        }
        if (["completed", "failed"].includes(session.status)) {
          throw serviceError(
            "INVALID_SESSION_STATE",
            "Monk Mode must reference an active session.",
            409
          );
        }
      }
      const config = await monkQueries.upsertConfig(client, {
        userId,
        enabled,
        blockedDomains: domains,
        focusSessionId: sessionId
      });
      return mapConfig(config);
    });
  }
});

function defaultConfig() {
  return { enabled: false, blockedDomains: [], focusSessionId: null };
}

function mapConfig(config) {
  return {
    enabled: Boolean(config.enabled),
    blockedDomains: Array.isArray(config.blocked_domains) ? config.blocked_domains : [],
    focusSessionId: config.focus_session_id ?? null,
    updatedAt: config.updated_at
  };
}
