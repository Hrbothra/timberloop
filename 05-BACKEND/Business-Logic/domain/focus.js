export const DEFAULT_TIMER_CONFIG = Object.freeze({
  focusSeconds: 25 * 60,
  shortBreakSeconds: 5 * 60,
  longBreakSeconds: 15 * 60,
  cyclesBeforeLongBreak: 4
});

export const DEFAULT_FOCUS_POLICY = Object.freeze({
  pauseLimitSeconds: 60,
  maxPauseCount: 1,
  browserGraceSeconds: 30,
  minimumPartialSeconds: 8 * 60,
  minimumFullRatio: 1
});

const ACTIVE_STATUSES = new Set(["running", "paused"]);

export function createFocusSession({
  id,
  userId,
  taskId,
  startedAt,
  timer = DEFAULT_TIMER_CONFIG,
  policy = DEFAULT_FOCUS_POLICY
}) {
  assertNonEmpty(id, "session id");
  assertNonEmpty(userId, "user id");
  assertNonEmpty(taskId, "task id");
  const start = parseTimestamp(startedAt, "startedAt");
  const normalizedTimer = normalizeTimer(timer);
  const normalizedPolicy = normalizePolicy(policy);

  return {
    id,
    userId,
    taskId,
    mode: "pomodoro",
    phase: "focus",
    status: "running",
    outcome: null,
    failureReason: null,
    startedAt: start,
    endedAt: null,
    lastActiveAt: start,
    pausedAt: null,
    activeFocusSeconds: 0,
    pausedSeconds: 0,
    pauseCount: 0,
    requestedFocusSeconds: normalizedTimer.focusSeconds,
    timer: normalizedTimer,
    policy: normalizedPolicy,
    rewardEligible: false,
    serverAuthoritative: true,
    schemaVersion: 1
  };
}

export function advanceFocusSession(session, now) {
  assertSession(session);
  if (!ACTIVE_STATUSES.has(session.status)) return clone(session);

  const timestamp = parseTimestamp(now, "now");
  const current = clone(session);
  const currentMs = Date.parse(timestamp);
  const lastReference = current.status === "paused" ? current.pausedAt : current.lastActiveAt;
  const lastMs = Date.parse(lastReference);

  if (currentMs < lastMs) {
    return finalizeFailure(current, timestamp, "clock_anomaly");
  }

  if (current.status === "paused") {
    const pausedSeconds = Math.floor((currentMs - lastMs) / 1000);
    if (pausedSeconds > current.policy.pauseLimitSeconds) {
      current.pausedSeconds += pausedSeconds;
      return finalizeFailure(current, timestamp, "pause_timeout");
    }
    return current;
  }

  const activeSeconds = Math.floor((currentMs - lastMs) / 1000);
  current.activeFocusSeconds = Math.min(
    current.requestedFocusSeconds,
    current.activeFocusSeconds + activeSeconds
  );
  current.lastActiveAt = timestamp;

  if (current.activeFocusSeconds >= current.requestedFocusSeconds) {
    return finalizeSuccess(current, timestamp);
  }

  return current;
}

export function pauseFocusSession(session, now) {
  assertSession(session);
  if (session.status !== "running") return clone(session);
  const advanced = advanceFocusSession(session, now);
  if (advanced.status !== "running") return advanced;
  if (advanced.pauseCount >= advanced.policy.maxPauseCount) {
    return finalizeFailure(advanced, advanced.lastActiveAt, "pause_limit_reached");
  }

  const paused = clone(advanced);
  paused.status = "paused";
  paused.pausedAt = advanced.lastActiveAt;
  paused.pauseCount += 1;
  return paused;
}

export function resumeFocusSession(session, now) {
  assertSession(session);
  if (session.status !== "paused") return clone(session);
  const timestamp = parseTimestamp(now, "now");
  const pausedAtMs = Date.parse(session.pausedAt);
  const timestampMs = Date.parse(timestamp);
  if (timestampMs < pausedAtMs) return finalizeFailure(clone(session), timestamp, "clock_anomaly");

  const pausedSeconds = Math.floor((timestampMs - pausedAtMs) / 1000);
  const resumed = clone(session);
  resumed.pausedSeconds += pausedSeconds;
  if (pausedSeconds > resumed.policy.pauseLimitSeconds) {
    return finalizeFailure(resumed, timestamp, "pause_timeout");
  }
  resumed.status = "running";
  resumed.pausedAt = null;
  resumed.lastActiveAt = timestamp;
  return resumed;
}

export function endFocusSession(session, now, reason = "user_ended") {
  assertSession(session);
  if (!ACTIVE_STATUSES.has(session.status)) return clone(session);
  const advanced = advanceFocusSession(session, now);
  if (advanced.status === "completed" || advanced.status === "failed") return advanced;
  const endedAt = parseTimestamp(now, "now");
  if (advanced.status === "paused" && advanced.pausedAt) {
    const pausedSeconds = Math.floor((Date.parse(endedAt) - Date.parse(advanced.pausedAt)) / 1000);
    const finalized = clone(advanced);
    finalized.pausedSeconds += Math.max(0, pausedSeconds);
    return finalizeFailure(finalized, endedAt, reason);
  }
  return finalizeFailure(advanced, endedAt, reason);
}

export function completeFocusSession(session, now) {
  assertSession(session);
  if (session.status === "completed") return clone(session);
  if (session.status === "failed") {
    const error = new Error("Cannot complete a failed focus session.");
    error.code = "SESSION_ALREADY_FAILED";
    error.statusCode = 409;
    throw error;
  }
  const advanced = advanceFocusSession(session, now);
  if (advanced.status === "completed") return advanced;
  if (advanced.status === "failed") return advanced;

  // If time elapsed meets requested target
  const timestamp = parseTimestamp(now, "now");
  if (advanced.activeFocusSeconds >= advanced.requestedFocusSeconds) {
    return finalizeSuccess(advanced, timestamp);
  }

  // If client requests completion before target elapsed
  const error = new Error(
    `Focus session has not reached target duration (${advanced.activeFocusSeconds}/${advanced.requestedFocusSeconds} seconds).`
  );
  error.code = "INSUFFICIENT_DURATION";
  error.statusCode = 400;
  throw error;
}

function finalizeSuccess(session, endedAt) {
  const completed = clone(session);
  completed.status = "completed";
  completed.outcome = "completed";
  completed.endedAt = endedAt;
  completed.lastActiveAt = endedAt;
  completed.rewardEligible = true;
  completed.failureReason = null;
  return completed;
}

function finalizeFailure(session, endedAt, reason) {
  const failed = clone(session);
  failed.status = "failed";
  failed.outcome = reason;
  failed.failureReason = reason;
  failed.endedAt = endedAt;
  failed.rewardEligible = false;
  return failed;
}

function normalizeTimer(timer) {
  timer = timer ?? DEFAULT_TIMER_CONFIG;
  return Object.freeze({
    focusSeconds: positiveInteger(timer.focusSeconds, DEFAULT_TIMER_CONFIG.focusSeconds),
    shortBreakSeconds: positiveInteger(
      timer.shortBreakSeconds,
      DEFAULT_TIMER_CONFIG.shortBreakSeconds
    ),
    longBreakSeconds: positiveInteger(
      timer.longBreakSeconds,
      DEFAULT_TIMER_CONFIG.longBreakSeconds
    ),
    cyclesBeforeLongBreak: positiveInteger(
      timer.cyclesBeforeLongBreak,
      DEFAULT_TIMER_CONFIG.cyclesBeforeLongBreak
    )
  });
}

function normalizePolicy(policy) {
  policy = policy ?? DEFAULT_FOCUS_POLICY;
  return Object.freeze({
    pauseLimitSeconds: positiveInteger(
      policy.pauseLimitSeconds,
      DEFAULT_FOCUS_POLICY.pauseLimitSeconds
    ),
    maxPauseCount: positiveInteger(policy.maxPauseCount, DEFAULT_FOCUS_POLICY.maxPauseCount),
    browserGraceSeconds: positiveInteger(
      policy.browserGraceSeconds,
      DEFAULT_FOCUS_POLICY.browserGraceSeconds
    ),
    minimumPartialSeconds: positiveInteger(
      policy.minimumPartialSeconds,
      DEFAULT_FOCUS_POLICY.minimumPartialSeconds
    ),
    minimumFullRatio: 1
  });
}

function assertSession(session) {
  if (!session || typeof session !== "object" || !session.id || !session.taskId) {
    throw new TypeError("A valid focus session is required.");
  }
}

function assertNonEmpty(value, label) {
  if (typeof value !== "string" || value.trim() === "")
    throw new TypeError(`${label} is required.`);
}

function parseTimestamp(value, label) {
  const parsed = new Date(value);
  if (!value || Number.isNaN(parsed.getTime()))
    throw new TypeError(`${label} must be a valid timestamp.`);
  return parsed.toISOString();
}

function positiveInteger(value, fallback) {
  const number = Number(value);
  return Number.isInteger(number) && number > 0 ? number : fallback;
}

function clone(value) {
  return structuredClone(value);
}
