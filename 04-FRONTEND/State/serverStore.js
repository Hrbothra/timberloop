import { create } from 'zustand'

/**
 * SERVER store — a thin, read-only mirror of what the backend knows.
 *
 * The backend is the authority for progression (XP, cosmetics, owned species,
 * trees, streaks). This store holds the latest server-derived facts so the UI
 * can render authoritative numbers (e.g. "XP earned today", streak, per-day
 * history) without every page re-fetching them.
 *
 * When the backend is unreachable the store reports `linked: false` and the UI
 * falls back to the local offline cache — it never fabricates server data.
 */
export const useServerStore = create((set) => ({
  linked: false,        // backend reachable AND we are authenticated
  syncing: false,
  lastSyncAt: null,
  summary: null,        // payload of GET /api/stats/summary
  daily: [],            // payload.daily of GET /api/stats/daily
  catalogById: {},      // server-authoritative species prices: id -> cost
  ownedSpecies: null,   // server-authoritative owned list (null = unknown)

  setLinked: (linked) => set({ linked: !!linked }),
  setSyncing: (syncing) => set({ syncing: !!syncing }),
  setSummary: (summary) => set({ summary: summary || null, lastSyncAt: new Date().toISOString() }),
  setDaily: (daily) => set({ daily: Array.isArray(daily) ? daily : [] }),
  setCatalog: (inventory) => {
    const catalogById = {}
    const owned = []
    for (const item of Array.isArray(inventory) ? inventory : []) {
      if (item && item.id != null) catalogById[item.id] = item.cost
      if (item && item.unlocked && item.id != null) owned.push(item.id)
    }
    set({ catalogById, ownedSpecies: owned })
  },
  clear: () => set({ linked: false, syncing: false, summary: null, daily: [], catalogById: {}, ownedSpecies: null, lastSyncAt: null }),
}))
