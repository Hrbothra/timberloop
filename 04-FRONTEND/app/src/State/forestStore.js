// Species catalog for the forest — sourced from the full 100+ species module.
// The starter species is always 'oak'. Trees reference SPECIES_BY_ID via getSpecies.
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { TREE_STAGES, STAGE_LABELS } from './domain.js'
import { SPECIES } from './species.js'

export const SPECIES_CATALOG = SPECIES.map((s) => ({
  id: s.id,
  name: s.name,
  definitionId: s.id,
  asset: `/assets/trees/${s.id}-lifecycle.glb`,
  description: s.blurb,
  unlock: s.unlockCost === 0 ? 'starter' : 'shop',
}))

// Placement mechanics: dynamic grid-based planting tiles
export const MIN_GRID_PLOTS = 6 // minimum grid size
export function getGridSize(trees) {
  // Ensure at least MIN_GRID_PLOTS, and enough to hold trees with some padding
  const needed = Math.ceil(Math.sqrt(Math.max(1, trees.length))) + 2
  return Math.max(MIN_GRID_PLOTS, needed)
}

function hash01(seed) {
  let v = Math.imul(seed ^ 0x9e3779b9, 0x85ebca6b)
  v ^= v >>> 13
  v = Math.imul(v, 0xc2b2ae35)
  v ^= v >>> 16
  return (v >>> 0) / 4294967295
}

let _seq = 1
function newId() {
  if (globalThis.crypto?.randomUUID) return crypto.randomUUID()
  return `tree-${Date.now()}-${_seq++}`
}

function pickFreePosition(trees) {
  const gridSize = getGridSize(trees)
  const half = Math.floor(gridSize / 2)
  const taken = new Set(trees.map((t) => {
    // Snap to grid cell center (integer coordinates)
    const x = Math.round(t.position[0]);
    const z = Math.round(t.position[2]);
    return `${x},${z}`;
  }));
  for (let r = 0; r < gridSize; r++) {
    for (let c = 0; c < gridSize; c++) {
      const x = c - half
      const z = r - half
      const key = `${x},${z}`
      if (!taken.has(key)) {
        // Add tiny jitter to avoid z-fighting (same cell)
        const jitter = (Math.random() - 0.5) * 0.02
        return [x + jitter, 0, z + jitter]
      }
    }
  }
  // Fallback: scatter within a larger area
  const i = trees.length * 41 + 7
  const x = hash01(i) * 4.2 - 2.1
  const z = hash01(i + 9) * 3 - 1.5
  return [x, 0, z]
}

export const useForestStore = create(
  persist(
    (set, get) => ({
      trees: [],
      wither: 0, // 0–100 forest health, mirrors applyForestConsequence

      /**
       * Plant a tree from a finished focus session.
       * @param {{outcome:'completed'|'failed'|'partial', focusMinutes:number, betweenStages:number}} session
       * @returns {object} the new tree
       */
      addTree: (session) => {
        const { trees } = get()

        // Full sessions: planted at 'small', otherwise lower — but always a real,
        // living start. Wither reflects the outcome (matching rewards.js).
        const startStage = session.outcome === 'completed' ? 'small' : session.outcome === 'partial' ? 'bush' : 'sapling'
        const witherDelta = session.outcome === 'completed' ? -8 : 0
        const species = SPECIES_CATALOG.find((s) => s.id === (session.species || 'oak')) || SPECIES_CATALOG[0]

        const position = pickFreePosition(trees)
        const seed = Math.floor(Math.random() * 1e6) + 1
        const tree = {
          id: newId(),
          speciesId: species.id,
          stage: startStage,
          plantedAt: new Date().toISOString(),
          focusMinutes: session.focusMinutes || 0,
          position,
          rotationY: hash01(seed) * Math.PI * 2 - Math.PI,
          scale: 0.9 + hash01(seed + 3) * 0.18,
          seed,
          alive: session.outcome !== 'failed',
        }

        const nextWither = Math.max(0, Math.min(100, get().wither + (session.outcome === 'failed' ? 8 : witherDelta)))
        set({ trees: [...trees, tree], wither: nextWither })
        return tree
      },

      /**
       * Advance a tree's life-stage (growth over focus / care).
       */
      growTree: (id) => {
        set((state) => ({
          trees: state.trees.map((t) => {
            if (t.id !== id) return t
            const idx = TREE_STAGES.indexOf(t.stage)
            if (idx >= TREE_STAGES.length - 1) return t
            return { ...t, stage: TREE_STAGES[idx + 1] }
          }),
        }))
      },

      /**
       * Remove a tree from the forest.
       */
      removeTree: (id) => set((s) => ({ trees: s.trees.filter((t) => t.id !== id) })),

      clearForest: () => set({ trees: [], wither: 0 }),
    }),
    {
      name: 'ff-forest-v2',
      partialize: (s) => ({ trees: s.trees, wither: s.wither }),
    },
  ),
)

export { STAGE_LABELS }
