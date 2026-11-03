/**
 * Focus Forge — Focus Integrity Service
 *
 * Responsibilities:
 * - Server-authoritative validation of structured integrity events
 * - Session ownership verification (preventing cross-user reporting)
 * - Temporal bounds validation against session startedAt / endedAt
 * - Integrity event batch insertion and summary calculation
 * - Zero raw video persistence (metadata and structured events only)
 */

import {
  withTransaction,
  integrityQueries,
  sessionQueries
} from "../../06-DATABASE/Seed-Data/db.js";

function createError(code, message, statusCode = 400) {
  const error = new Error(message);
  error.code = code;
  error.statusCode = statusCode;
  return error;
}

const ALLOWED_EVENT_TYPES = new Set([
  "monitoring_started",
  "monitoring_stopped",
  "user_out_of_frame",
  "possible_phone",
  "possible_person",
  "possible_sleeping",
  "integrity_warning",
  "camera_temporarily_unavailable",
  "camera_restored"
]);

export const integrityService = Object.freeze({
  /**
   * Validate and record a batch of integrity observation events.
   */
  async recordIntegrityEvents({ userId, sessionId, events }) {
    if (!userId) throw createError("UNAUTHORIZED", "Authentication required.", 401);
    if (!sessionId || typeof sessionId !== "string") {
      throw createError("INVALID_SESSION_ID", "A valid session ID is required.", 400);
    }
    if (!Array.isArray(events) || events.length === 0) {
      throw createError(
        "INVALID_EVENTS",
        "A non-empty array of integrity events is required.",
        400
      );
    }
    if (events.length > 50) {
      throw createError("EVENT_BATCH_TOO_LARGE", "Maximum 50 events allowed per batch.", 400);
    }

    return withTransaction(async (client) => {
      // 1. Verify session exists and belongs to the authenticated user
      const session = await sessionQueries.findById(client, sessionId, userId);
      if (!session) {
        // Check if session exists under another user to avoid leakage while rejecting
        const otherUserSession = await sessionQueries.findByIdAnyUser(client, sessionId);
        if (otherUserSession) {
          throw createError("FORBIDDEN", "You do not own this focus session.", 403);
        }
        throw createError("SESSION_NOT_FOUND", "Focus session not found.", 404);
      }

      const sessionStartMs = new Date(session.started_at).getTime();
      const sessionEndMs = session.ended_at ? new Date(session.ended_at).getTime() : Date.now();
      const nowWithLeeway = Date.now() + 5000; // 5s clock skew tolerance

      const validatedEvents = [];

      // 2. Validate each event structure and timestamp
      for (const evt of events) {
        if (!evt || typeof evt !== "object") {
          throw createError("INVALID_EVENT_FORMAT", "Each event must be an object.", 400);
        }

        const {
          eventType,
          confidence = 1.0,
          durationSeconds = 0.0,
          occurredAt,
          metadata = {}
        } = evt;

        if (!ALLOWED_EVENT_TYPES.has(eventType)) {
          throw createError(
            "INVALID_EVENT_TYPE",
            `Unsupported integrity event type: ${eventType}`,
            400
          );
        }

        const occurredMs = Date.parse(occurredAt);
        if (Number.isNaN(occurredMs)) {
          throw createError(
            "INVALID_TIMESTAMP",
            "Event timestamp must be a valid ISO 8601 string.",
            400
          );
        }

        // Event cannot occur before the session started (with 10s leeway for client clock drift)
        if (occurredMs < sessionStartMs - 10000) {
          throw createError(
            "EVENT_BEFORE_SESSION_START",
            "Event timestamp occurs before session start time.",
            400
          );
        }

        // Event cannot occur in the future
        if (occurredMs > nowWithLeeway || occurredMs > sessionEndMs + 10000) {
          throw createError("EVENT_IN_FUTURE", "Event timestamp cannot be in the future.", 400);
        }

        const numConfidence = Number(confidence);
        if (Number.isNaN(numConfidence) || numConfidence < 0 || numConfidence > 1) {
          throw createError(
            "INVALID_CONFIDENCE",
            "Confidence must be a number between 0.0 and 1.0.",
            400
          );
        }

        const numDuration = Number(durationSeconds);
        if (Number.isNaN(numDuration) || numDuration < 0 || numDuration > 7200) {
          throw createError(
            "INVALID_DURATION",
            "Duration must be a non-negative number up to 7200 seconds.",
            400
          );
        }

        // Security check: ensure metadata contains no base64 images or tokens
        const sanitizedMeta = {};
        if (metadata && typeof metadata === "object" && !Array.isArray(metadata)) {
          for (const [key, val] of Object.entries(metadata).slice(0, 30)) {
            if (typeof key !== "string" || key.length > 100) continue;
            if (typeof val === "string" && (val.startsWith("data:") || val.length > 500)) {
              continue; // Exclude image payloads or huge strings
            }
            sanitizedMeta[key] = val;
          }
        }

        validatedEvents.push({
          sessionId,
          userId,
          eventType,
          confidence: numConfidence,
          durationSeconds: numDuration,
          occurredAt: new Date(occurredMs).toISOString(),
          metadata: sanitizedMeta
        });
      }

      // 3. Batch insert validated events atomically with the ownership check
      const recorded = await integrityQueries.recordEventsBatch(client, validatedEvents);

      return {
        recordedCount: recorded.length,
        sessionId
      };
    });
  },

  /**
   * Retrieve session integrity summary and event log.
   */
  async getSessionIntegrity({ userId, sessionId }) {
    if (!userId) throw createError("UNAUTHORIZED", "Authentication required.", 401);
    if (!sessionId) throw createError("INVALID_SESSION_ID", "Session ID required.", 400);

    return withTransaction(async (client) => {
      const session = await sessionQueries.findById(client, sessionId, userId);
      if (!session) {
        throw createError("SESSION_NOT_FOUND", "Session not found or access denied.", 404);
      }

      const summary = await integrityQueries.getIntegritySummary(client, sessionId, userId);
      const events = await integrityQueries.listEventsBySession(client, sessionId, userId);

      return {
        sessionId,
        summary,
        events
      };
    });
  }
});
