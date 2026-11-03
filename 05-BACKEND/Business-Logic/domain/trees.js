/**
 * Focus Forge — Tree Domain Logic
 *
 * Responsibilities:
 * - Tree lifecycle stages: sapling -> bush -> shrub -> small -> mature
 * - Deterministic progression transitions and boundary enforcement
 * - Deterministic 3D forest placement coordinates matching Three.js grid
 * - Tree validation and immutability
 */

export const TREE_STAGES = Object.freeze(["sapling", "bush", "shrub", "small", "mature"]);

export const TREE_PROGRESS_THRESHOLDS = Object.freeze({
  sapling: 0,
  bush: 0.32,
  shrub: 0.64,
  small: 1
});

export const STAGE_LABELS = Object.freeze({
  sapling: "Sapling",
  bush: "Bush",
  shrub: "Shrub",
  small: "Small Tree",
  mature: "Mature Tree"
});

export const GRID_PLOTS = 6;

/**
 * Deterministic hash in [0, 1) based on a 32-bit integer seed.
 * Matches the spatial distribution generator in frontend forestStore.js.
 */
export function hash01(seed) {
  let v = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b);
  v ^= v >>> 13;
  v = Math.imul(v, 0xc2b2ae35);
  v ^= v >>> 16;
  return (v >>> 0) / 4294967295;
}

/**
 * Deterministically calculate a free [x, y, z] coordinate in the 3D forest plot.
 */
export function pickFreePosition(existingTrees = []) {
  const taken = new Set(
    existingTrees.map(
      (t) =>
        `${(t.position?.[0] ?? t.position_x ?? 0).toFixed(1)},${(t.position?.[2] ?? t.position_z ?? 0).toFixed(1)}`
    )
  );

  for (let r = 0; r < GRID_PLOTS; r++) {
    for (let c = 0; c < GRID_PLOTS; c++) {
      if (existingTrees.length < GRID_PLOTS * GRID_PLOTS && exactTaken(existingTrees, c, r)) {
        continue;
      }
      if (taken.has(`${c},${r}`)) continue;

      const jitter = hash01(c * 7 + r * 13 + existingTrees.length * 31) * 0.22 - 0.11;
      const jitterZ = hash01(c * 31 + r * 7 + existingTrees.length * 17) * 0.22 - 0.11;
      return [
        round4(c - (GRID_PLOTS - 1) / 2 + jitter),
        0,
        round4(r - (GRID_PLOTS - 1) / 2 + jitterZ)
      ];
    }
  }

  // Fallback: scatter within plot bounds
  const i = existingTrees.length * 41 + 7;
  return [round4(hash01(i) * 4.2 - 2.1), 0, round4(hash01(i + 9) * 3 - 1.5)];
}

function exactTaken(trees, c, r) {
  return trees.some((t) => {
    const px = t.position?.[0] ?? Number(t.position_x ?? 0);
    const pz = t.position?.[2] ?? Number(t.position_z ?? 0);
    return Math.abs(px - c) < 0.05 && Math.abs(pz - r) < 0.05;
  });
}

function round4(n) {
  return Math.round(n * 10000) / 10000;
}

function nonNegativeInteger(value, label) {
  const number = Number(value);
  if (!Number.isInteger(number) || number < 0) {
    throw new RangeError(`${label} must be a non-negative integer.`);
  }
  return number;
}

function positiveInteger(value, label) {
  const number = Number(value);
  if (!Number.isInteger(number) || number <= 0) {
    throw new RangeError(`${label} must be a positive integer.`);
  }
  return number;
}

/**
 * Create a validated tree record.
 */
export function createTree({
  id,
  userId,
  focusSessionId,
  speciesId = "oak",
  stage = "sapling",
  focusMinutes = 0,
  plantedAt = new Date().toISOString(),
  existingTrees = []
}) {
  if (!id || typeof id !== "string") throw new TypeError("Tree id is required.");
  if (!userId || typeof userId !== "string") throw new TypeError("User id is required.");
  if (!focusSessionId || typeof focusSessionId !== "string") {
    throw new TypeError("Focus session id is required.");
  }
  if (!speciesId || typeof speciesId !== "string" || speciesId.trim() === "") {
    throw new TypeError("Species id is required.");
  }
  if (!TREE_STAGES.includes(stage)) {
    throw new RangeError(`Invalid tree stage: ${stage}`);
  }

  const seed = Math.floor(hash01(Date.parse(plantedAt) + existingTrees.length * 1000) * 1e6) + 1;
  const position = pickFreePosition(existingTrees);
  const rotationY = round4(hash01(seed) * Math.PI * 2 - Math.PI);
  const scale = round4(0.9 + hash01(seed + 3) * 0.18);

  return Object.freeze({
    id,
    userId,
    focusSessionId,
    speciesId,
    stage,
    focusMinutes: Math.max(0, Math.round(focusMinutes)),
    plantedAt: new Date(plantedAt).toISOString(),
    position,
    positionX: position[0],
    positionY: position[1],
    positionZ: position[2],
    rotationY,
    scale,
    seed,
    alive: true,
    schemaVersion: 1
  });
}

/** Derive the canonical stage from server-authoritative focused time. */
export function stageForFocusProgress({ activeFocusSeconds, requestedFocusSeconds }) {
  const active = nonNegativeInteger(activeFocusSeconds, "activeFocusSeconds");
  const requested = positiveInteger(requestedFocusSeconds, "requestedFocusSeconds");
  const ratio = Math.min(1, active / requested);

  if (ratio >= TREE_PROGRESS_THRESHOLDS.small) return "small";
  if (ratio >= TREE_PROGRESS_THRESHOLDS.shrub) return "shrub";
  if (ratio >= TREE_PROGRESS_THRESHOLDS.bush) return "bush";
  return "sapling";
}

export function updateTreeFromFocusProgress(tree, { activeFocusSeconds, requestedFocusSeconds }) {
  if (!tree || typeof tree !== "object" || !tree.id) {
    throw new TypeError("A valid tree is required.");
  }
  return {
    ...structuredClone(tree),
    stage: stageForFocusProgress({ activeFocusSeconds, requestedFocusSeconds }),
    focusMinutes: Math.floor(Number(activeFocusSeconds) / 60),
    updatedAt: new Date().toISOString()
  };
}

/**
 * Deterministically advance a tree to the next life stage.
 * Enforces stage order and boundaries.
 */
export function advanceTreeStage(tree) {
  if (!tree || typeof tree !== "object" || !tree.id) {
    throw new TypeError("A valid tree is required.");
  }
  if (!TREE_STAGES.includes(tree.stage)) {
    throw new RangeError(`Invalid tree stage: ${tree.stage}`);
  }

  const currentIndex = TREE_STAGES.indexOf(tree.stage);
  if (currentIndex >= TREE_STAGES.length - 1) {
    // Already mature: boundary reached, return immutable copy unchanged
    return {
      advanced: false,
      tree: structuredClone(tree),
      fromStage: tree.stage,
      toStage: tree.stage,
      matured: false
    };
  }

  const nextStage = TREE_STAGES[currentIndex + 1];
  const updatedTree = {
    ...structuredClone(tree),
    stage: nextStage,
    updatedAt: new Date().toISOString()
  };

  return {
    advanced: true,
    tree: updatedTree,
    fromStage: tree.stage,
    toStage: nextStage,
    matured: nextStage === "mature"
  };
}
