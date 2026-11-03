/**
 * Focus Forge — Forest Persistence Service
 *
 * Responsibilities:
 * - Full reconstruction of user's 3D forest from persisted records
 * - Complete data alignment with Hermes' frontend store and components
 * - Prevention of cross-user forest data leaks
 */

import { withTransaction, forestQueries, economyQueries } from "../../06-DATABASE/Seed-Data/db.js";
import crypto from "node:crypto";

function pickFreePosition(existingTrees) {
  const MIN_GRID_PLOTS = 6;
  const needed = Math.ceil(Math.sqrt(Math.max(1, existingTrees.length))) + 2;
  const gridSize = Math.max(MIN_GRID_PLOTS, needed);
  const half = Math.floor(gridSize / 2);
  const taken = new Set(existingTrees.map((t) => {
    const x = Math.round(t.position_x);
    const z = Math.round(t.position_z);
    return `${x},${z}`;
  }));
  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      const x = c - half;
      const z = r - half;
      const key = `${x},${z}`;
      if (!taken.has(key)) {
        const jitter = (Math.random() - 0.5) * 0.02;
        return [x + jitter, 0, z + jitter];
      }
    }
  }
  const i = existingTrees.length * 41 + 7;
  function hash01(seed) {
    let v = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b);
    v ^= v >>> 13;
    v = Math.imul(v, 0xc2b2ae35);
    v ^= v >>> 16;
    return (v >>> 0) / 4294967295;
  }
  const x = hash01(i) * 4.2 - 2.1;
  const z = hash01(i + 9) * 3 - 1.5;
  return [x, 0, z];
}

export const forestPersistenceService = Object.freeze({
  async getUserForest(userId) {
    if (!userId) {
      const error = new Error("Authentication is required.");
      error.code = "UNAUTHORIZED";
      error.statusCode = 401;
      throw error;
    }

    return withTransaction(async (client) => {
      const treeRows = await forestQueries.listByUser(client, userId);
      const balance = await economyQueries.getBalance(client, userId);

      const trees = treeRows.map((r) => ({
        id: r.id,
        speciesId: r.species_id,
        stage: r.stage,
        plantedAt: r.planted_at instanceof Date ? r.planted_at.toISOString() : r.planted_at,
        focusMinutes: Number(r.focus_minutes),
        position: [Number(r.position_x), Number(r.position_y), Number(r.position_z)],
        rotationY: Number(r.rotation_y),
        scale: Number(r.scale),
        seed: Number(r.seed),
        alive: Boolean(r.alive)
      }));

      const totalFocusMinutes = trees.reduce((sum, t) => sum + t.focusMinutes, 0);

      return {
        trees,
        wither: Number(balance.wither ?? 0),
        totalTrees: trees.length,
        totalFocusMinutes
      };
    });
  },

  async plantTree(userId, { speciesId = "oak", focusMinutes = 0, outcome = "completed" }) {
    if (!userId) {
      const error = new Error("Authentication is required.");
      error.code = "UNAUTHORIZED";
      error.statusCode = 401;
      throw error;
    }

    return withTransaction(async (client) => {
      const ownedSpecies = await economyQueries.listUnlockedSpecies(client, userId);
      if (!ownedSpecies.includes(speciesId)) {
        const error = new Error("Species is not unlocked for this account.");
        error.code = "SPECIES_NOT_UNLOCKED";
        error.statusCode = 403;
        throw error;
      }

      const existingTrees = await forestQueries.listByUser(client, userId);
      const position = pickFreePosition(existingTrees);
      const seed = Math.floor(Math.random() * 1e6) + 1;
      const startStage = outcome === "completed" ? "small" : outcome === "partial" ? "bush" : "sapling";
      const tree = {
        id: crypto.randomUUID(),
        focusSessionId: null,
        userId,
        speciesId,
        stage: startStage,
        positionX: position[0],
        positionY: position[1],
        positionZ: position[2],
        rotationY: Math.random() * Math.PI * 2 - Math.PI,
        scale: 0.9 + Math.random() * 0.18,
        seed,
        alive: outcome !== "failed",
        focusMinutes,
        plantedAt: new Date(),
        schemaVersion: 1
      };
      const treeRecord = await forestQueries.createTree(client, tree);
      return {
        id: treeRecord.id,
        speciesId: treeRecord.species_id,
        stage: treeRecord.stage,
        plantedAt: treeRecord.planted_at instanceof Date ? treeRecord.planted_at.toISOString() : treeRecord.planted_at,
        focusMinutes: Number(treeRecord.focus_minutes),
        position: [Number(treeRecord.position_x), Number(treeRecord.position_y), Number(treeRecord.position_z)],
        rotationY: Number(treeRecord.rotation_y),
        scale: Number(treeRecord.scale),
        seed: Number(treeRecord.seed),
        alive: Boolean(treeRecord.alive)
      };
    });
  }
});
