const DEFAULT_REWARD_POLICY = Object.freeze({
  fullXp: 30,
  fullCosmeticCurrency: 10,
  partialXp: 15,
  minimumPartialSeconds: 8 * 60,
  failureWither: 10,
  successRepair: 8,
  partialRepair: 2
});

export function calculateFocusReward({
  activeFocusSeconds,
  requestedFocusSeconds,
  policy = DEFAULT_REWARD_POLICY
}) {
  const active = nonNegativeNumber(activeFocusSeconds, "activeFocusSeconds");
  const requested = positiveNumber(requestedFocusSeconds, "requestedFocusSeconds");
  const ratio = Math.min(1, active / requested);

  if (ratio >= 1) {
    return {
      eligibility: "full",
      xp: policy.fullXp,
      cosmeticCurrency: policy.fullCosmeticCurrency,
      competitiveScore: 0,
      trackedMinutes: Math.floor(active / 60)
    };
  }

  if (active >= policy.minimumPartialSeconds) {
    return {
      eligibility: "partial",
      xp: policy.partialXp,
      cosmeticCurrency: 0,
      competitiveScore: 0,
      trackedMinutes: Math.floor(active / 60)
    };
  }

  return {
    eligibility: "none",
    xp: 0,
    cosmeticCurrency: 0,
    competitiveScore: 0,
    trackedMinutes: Math.floor(active / 60)
  };
}

export function applyForestConsequence(forest, outcome, policy = DEFAULT_REWARD_POLICY) {
  const wither = clamp(nonNegativeNumber(forest?.wither ?? 0, "wither"), 0, 100);
  const nextWither =
    outcome?.kind === "success"
      ? Math.max(0, wither - policy.successRepair)
      : outcome?.kind === "partial"
        ? Math.max(0, wither - policy.partialRepair)
        : Math.min(100, wither + policy.failureWither);

  return {
    wither: nextWither,
    destroyed: false,
    repairable: nextWither > 0
  };
}

export function applyRewardToForest(forest, reward, policy = DEFAULT_REWARD_POLICY) {
  const consequence = applyForestConsequence(
    forest,
    {
      kind:
        reward.eligibility === "full"
          ? "success"
          : reward.eligibility === "partial"
            ? "partial"
            : "failure"
    },
    policy
  );
  return {
    ...forest,
    xp: nonNegativeNumber(forest?.xp ?? 0, "xp") + reward.xp,
    cosmeticCurrency:
      nonNegativeNumber(forest?.cosmeticCurrency ?? 0, "cosmeticCurrency") +
      reward.cosmeticCurrency,
    wither: consequence.wither,
    competitiveScore:
      nonNegativeNumber(forest?.competitiveScore ?? 0, "competitiveScore") + reward.competitiveScore
  };
}

function nonNegativeNumber(value, label) {
  const number = Number(value);
  if (!Number.isFinite(number) || number < 0)
    throw new RangeError(`${label} must be zero or greater.`);
  return number;
}

function positiveNumber(value, label) {
  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0)
    throw new RangeError(`${label} must be greater than zero.`);
  return number;
}

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}
