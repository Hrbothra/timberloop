/**
 * Timberloop — domain constants.
 *
 * These mirror the backend domain layer (05-BACKEND/Business-Logic/domain/*)
 * so the frontend models the same mechanics. When the HTTP API ships (Q8/Q9),
 * this module becomes the source for optimistic values and the API the
 * authority — the shapes stay identical.
 */

// ── Reward policy (rewards.js) ─────────────────────────────────────────────
export const REWARD_POLICY = Object.freeze({
  fullXp: 30,
  partialXp: 15,
  fullCosmeticCurrency: 10,
  minimumPartialSeconds: 8 * 60, // 8 minutes
  // A session that reached the end of its timer but lost a tick or two to
  // browser throttling still counts as full. Mirrors the server's tolerance.
  fullRatioTolerance: 0.98,
});

// ── Focus policy (focus.js) ────────────────────────────────────────────────
export const FOCUS_POLICY = Object.freeze({
  pauseLimitSeconds: 60,
  maxPauseCount: 1,
  browserGraceSeconds: 30,
  minimumFullRatio: 1,
});

// ── Hard limits ────────────────────────────────────────────────────────────
export const MIN_DURATION_MIN = 5;
export const MAX_DURATION_MIN = 120;
export const DEFAULT_DURATION_MIN = 25;

// ── Tree lifecycle (saplings table + 3D asset) ─────────────────────────────
// The database CHECK constraint and the GLB lifecycle share these exact five.
export const TREE_STAGES = Object.freeze([
  'sapling',
  'bush',
  'shrub',
  'small',
  'mature',
]);

export const STAGE_LABELS = Object.freeze({
  sapling: 'Sapling',
  bush: 'Bush',
  shrub: 'Shrub',
  small: 'Small Tree',
  mature: 'Mature Tree',
});

// ── Focus session statuses (focus_sessions.status) ─────────────────────────
export const SESSION_STATUS = Object.freeze({
  IDLE: 'idle',
  RUNNING: 'running',
  PAUSED: 'paused',
  COMPLETED: 'completed',
  FAILED: 'failed',
});

/**
 * XP formula for a completed session.
 * Backend fixes full sessions at 30 XP (rewards.js). We keep that constant.
 * @returns {number}
 */
export function xpForSession(_minutes) {
  return REWARD_POLICY.fullXp;
}

/**
 * Cosmetic currency (the shop currency) earned for a full session.
 */
export function cosmeticsForSession() {
  return REWARD_POLICY.fullCosmeticCurrency;
}

/**
 * Map an active-focus ratio to reward eligibility, matching calculateFocusReward.
 * @param {number} activeSeconds
 * @param {number} requestedSeconds
 */
export function rewardEligibilityFor(activeSeconds, requestedSeconds) {
  // Non-finite input must never produce a reward: Infinity would otherwise
  // pass every ratio check and grant a full completion.
  const active = Number.isFinite(Number(activeSeconds)) ? Math.max(0, Number(activeSeconds)) : 0;
  const requested = Number.isFinite(Number(requestedSeconds)) && Number(requestedSeconds) > 0
    ? Number(requestedSeconds)
    : 1;
  const ratio = active / requested;
  if (ratio >= REWARD_POLICY.fullRatioTolerance)
    return { eligibility: 'full', xp: REWARD_POLICY.fullXp, cosmeticCurrency: REWARD_POLICY.fullCosmeticCurrency };
  if (active >= REWARD_POLICY.minimumPartialSeconds)
    return { eligibility: 'partial', xp: REWARD_POLICY.partialXp, cosmeticCurrency: 0 };
  return { eligibility: 'none', xp: 0, cosmeticCurrency: 0 };
}

/**
 * Map a focus ratio to a tree growth stage (progress within a session).
 */
export function stageForProgress(progress) {
  const p = Math.max(0, Math.min(1, progress));
  if (p >= 0.95) return 'mature';
  if (p >= 0.7) return 'small';
  if (p >= 0.45) return 'shrub';
  if (p >= 0.2) return 'bush';
  return 'sapling';
}

/**
 * Map a final session outcome to a *persisted* tree stage.
 * A full session plants a mature life-stage sapling that will grow in-app;
 * partial sessions plant a smaller start, failed sessions wither.
 */
export function stageForOutcome(activeSeconds, requestedSeconds) {
  const { eligibility } = rewardEligibilityFor(activeSeconds, requestedSeconds);
  if (eligibility === 'full') return 'small';
  if (eligibility === 'partial') return 'bush';
  return 'sapling';
}
