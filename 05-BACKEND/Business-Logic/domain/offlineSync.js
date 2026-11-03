/**
 * Focus Forge — Offline Synchronization Domain Logic
 *
 * Responsibilities:
 * - Validate offline session completion payloads
 * - Enforce clock skew boundaries and temporal ordering
 * - Prevent duration inflation and elapsed time manipulation
 * - Idempotency key validation
 */

const MAX_CLOCK_SKEW_MS = 5 * 60 * 1000; // 5 minutes leeway for client clock drift
const MIN_SESSION_SECONDS = 5 * 60; // 5 minutes minimum
const MAX_SESSION_SECONDS = 120 * 60; // 120 minutes maximum

export function validateOfflineSessionPayload(payload, now = new Date()) {
  if (!payload || typeof payload !== "object") {
    throw createSyncError("INVALID_PAYLOAD", "Offline synchronization payload is required.", 400);
  }

  const {
    idempotencyKey,
    clientSessionId,
    taskId,
    startedAt,
    endedAt,
    activeFocusSeconds,
    requestedFocusSeconds,
    speciesId = "oak"
  } = payload;

  if (typeof idempotencyKey !== "string" || idempotencyKey.trim() === "") {
    throw createSyncError("INVALID_IDEMPOTENCY_KEY", "A valid idempotency key is required.", 400);
  }
  if (idempotencyKey.length > 200) {
    throw createSyncError("INVALID_IDEMPOTENCY_KEY", "Idempotency key is too long.", 400);
  }

  if (typeof clientSessionId !== "string" || clientSessionId.trim() === "") {
    throw createSyncError("INVALID_SESSION_ID", "A valid client session ID is required.", 400);
  }

  if (typeof taskId !== "string" || taskId.trim() === "") {
    throw createSyncError("INVALID_TASK_ID", "A valid task ID is required.", 400);
  }

  const startMs = Date.parse(startedAt);
  const endMs = Date.parse(endedAt);

  if (Number.isNaN(startMs) || Number.isNaN(endMs)) {
    throw createSyncError(
      "INVALID_TIMESTAMPS",
      "Valid startedAt and endedAt timestamps are required.",
      400
    );
  }

  if (endMs <= startMs) {
    throw createSyncError("INVALID_TIME_RANGE", "Session must end after it starts.", 400);
  }

  const nowMs = typeof now === "number" ? now : now.getTime();
  if (endMs > nowMs + MAX_CLOCK_SKEW_MS) {
    throw createSyncError(
      "CLOCK_SKEW_EXCEEDED",
      "Session endedAt timestamp is too far in the future.",
      400
    );
  }

  const elapsedSeconds = Math.floor((endMs - startMs) / 1000);
  const activeSeconds = Number(activeFocusSeconds);
  const requestedSeconds = Number(requestedFocusSeconds);

  if (!Number.isInteger(requestedSeconds) || requestedSeconds < MIN_SESSION_SECONDS) {
    throw createSyncError(
      "INVALID_REQUESTED_SECONDS",
      `Requested focus time must be at least ${MIN_SESSION_SECONDS} seconds.`,
      400
    );
  }
  if (requestedSeconds > MAX_SESSION_SECONDS) {
    throw createSyncError(
      "DURATION_EXCEEDS_MAXIMUM",
      `Requested focus time cannot exceed ${MAX_SESSION_SECONDS} seconds.`,
      400
    );
  }
  if (typeof speciesId !== "string") {
    throw createSyncError("INVALID_SPECIES_ID", "Species ID must be a string.", 400);
  }

  if (!Number.isInteger(activeSeconds) || activeSeconds < MIN_SESSION_SECONDS) {
    throw createSyncError(
      "INVALID_ACTIVE_SECONDS",
      `Active focus time must be at least ${MIN_SESSION_SECONDS} seconds.`,
      400
    );
  }

  if (activeSeconds > MAX_SESSION_SECONDS) {
    throw createSyncError(
      "DURATION_EXCEEDS_MAXIMUM",
      `Active focus time cannot exceed ${MAX_SESSION_SECONDS} seconds.`,
      400
    );
  }

  // Active focus cannot exceed physical wall-clock elapsed time
  if (activeSeconds > elapsedSeconds + 5) {
    throw createSyncError(
      "MANIPULATED_DURATION",
      "Active focus duration cannot exceed actual elapsed wall-clock time.",
      400
    );
  }

  if (activeSeconds > requestedSeconds + 10) {
    throw createSyncError(
      "MANIPULATED_DURATION",
      "Active focus duration cannot exceed requested duration.",
      400
    );
  }

  return Object.freeze({
    idempotencyKey: idempotencyKey.trim(),
    clientSessionId: clientSessionId.trim(),
    taskId: taskId.trim(),
    startedAt: new Date(startMs).toISOString(),
    endedAt: new Date(endMs).toISOString(),
    activeFocusSeconds: activeSeconds,
    requestedFocusSeconds: requestedSeconds,
    speciesId: String(speciesId).trim() || "oak",
    isFullCompletion: activeSeconds >= requestedSeconds
  });
}

function createSyncError(code, message, statusCode = 400) {
  const error = new Error(message);
  error.code = code;
  error.statusCode = statusCode;
  return error;
}
