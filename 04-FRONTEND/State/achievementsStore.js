import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { SPECIES } from './species.js'
import { useStatsStore } from './statsStore.js'
import { useForestStore } from './forestStore.js'
import { useShopStore } from './shopStore.js'

/**
 * ACHIEVEMENTS STORE — milestone achievement system for Focus Forge.
 *
 * Each achievement is a pre-defined milestone with a stable `id`, display
 * metadata (`title`, `description`, `icon` as SVG path data), and a
 * `check` predicate that reads live app state (sessions, trees, species,
 * XP). Progress is evaluated by `checkAndUnlock` which is idempotent
 * and safe to call after every session completion.
 *
 * Unlock state is persisted to localStorage (`ff-achievements-v1`). Only
 * the `unlockedAt` map is persisted — the definitions themselves are
 * constants and never written to storage.
 *
 * @module State/achievementsStore
 */

// ── Helpers ─────────────────────────────────────────────────────────────────

/** Compute current streak (consecutive calendar days with ≥1 completed session). */
function computeStreak(sessions) {
  if (!Array.isArray(sessions) || sessions.length === 0) return 0;
  const days = [
    ...new Set(
      sessions
        .map((s) => (typeof s?.startedAt === 'string' ? s.startedAt.slice(0, 10) : null))
        .filter(Boolean),
    ),
  ].sort().reverse();
  if (days.length === 0) return 0;
  // Streak must include today or yesterday to be "alive"
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  if (days[0] !== today && days[0] !== yesterday) return 0;
  let streak = 1;
  for (let i = 1; i < days.length; i++) {
    const prev = new Date(days[i - 1]);
    const cur = new Date(days[i]);
    const diff = (prev - cur) / 86400000;
    if (Math.round(diff) === 1) streak++;
    else break;
  }
  return streak;
}

/** Derive player level from total XP. */
function levelFromXp(xp) {
  const n = Number(xp);
  if (!Number.isFinite(n) || n < 0) return 1;
  if (n < 300) return 1;
  if (n < 600) return 2;
  if (n < 1000) return 3;
  if (n < 1500) return 4;
  if (n < 2100) return 5;
  if (n < 2800) return 6;
  return 7 + Math.floor((n - 2800) / 800);
}

// ── Achievement definitions ─────────────────────────────────────────────────

/** SVG path data for each achievement icon (24×24 viewBox, Heroicons style). */
const ICONS = {
  spark: 'M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z',
  clock: 'M12 6v6l4 2M12 22a10 10 0 100-20 10 10 0 000 20z',
  fire: 'M12 2a7 7 0 017 7c0 3.5-2.5 6-5 8l-2 1.5-2-1.5C7.5 15 5 12.5 5 9a7 7 0 017-7z',
  leaf: 'M12 2C8 6 4 10 4 14a8 8 0 0016 0c0-4-4-8-8-12z',
  tree: 'M12 2l-4 6h3l-3 5h2l-2 7 8-9h-3l3-5h-3z',
  star: 'M12 2l2.47 5.01 5.53.8-4 3.9.94 5.48L12 14.77 7.06 17.19 8 11.71 4 7.83l5.53-.8z',
  gem: 'M12 2l9 6-9 12L3 8z M3 8h18',
  trophy: 'M8 21h8M12 17a5 5 0 005-5V7H7v5a5 5 0 005 5z M7 7H5a3 3 0 003 3 M17 7h2a3 3 0 01-3 3',
};

/** Canonical achievement definitions. `check(ctx)` returns true when the
 * requirement is satisfied. `ctx` is assembled inside `checkAndUnlock`.
 * @type {Array<{id:string,title:string,description:string,icon:string,check:(ctx:object)=>boolean}>}
 */
export const ACHIEVEMENT_DEFS = Object.freeze([
  { id: 'first_session', title: 'First Focus', description: 'Complete your first focus session.', icon: ICONS.spark, check: (c) => c.completedCount >= 1 },
  { id: 'focus_1h', title: 'One Hour In', description: 'Accumulate 60 minutes of focus.', icon: ICONS.clock, check: (c) => c.totalMinutes >= 60 },
  { id: 'focus_10h', title: 'Deep Work', description: 'Accumulate 10 hours of focus.', icon: ICONS.clock, check: (c) => c.totalMinutes >= 600 },
  { id: 'focus_100h', title: 'Century', description: 'Accumulate 100 hours of focus.', icon: ICONS.clock, check: (c) => c.totalMinutes >= 6000 },
  { id: 'streak_3', title: 'On a Roll', description: 'Maintain a 3-day focus streak.', icon: ICONS.fire, check: (c) => c.streak >= 3 },
  { id: 'streak_7', title: 'Week Warrior', description: 'Maintain a 7-day focus streak.', icon: ICONS.fire, check: (c) => c.streak >= 7 },
  { id: 'streak_30', title: 'Unbreakable', description: 'Maintain a 30-day focus streak.', icon: ICONS.fire, check: (c) => c.streak >= 30 },
  { id: 'species_5', title: 'Budding Collector', description: 'Own 5 different tree species.', icon: ICONS.leaf, check: (c) => c.ownedSpecies >= 5 },
  { id: 'species_10', title: 'Arborist', description: 'Own 10 different tree species.', icon: ICONS.leaf, check: (c) => c.ownedSpecies >= 10 },
  { id: 'species_all', title: 'Master Botanist', description: 'Collect every species in the catalog.', icon: ICONS.gem, check: (c) => c.ownedSpecies >= c.totalSpecies },
  { id: 'first_tree', title: 'First Sprout', description: 'Grow your first tree in the forest.', icon: ICONS.tree, check: (c) => c.treeCount >= 1 },
  { id: 'tree_10', title: 'Young Grove', description: 'Grow 10 trees.', icon: ICONS.tree, check: (c) => c.treeCount >= 10 },
  { id: 'tree_50', title: 'Ancient Forest', description: 'Grow 50 trees.', icon: ICONS.tree, check: (c) => c.treeCount >= 50 },
  { id: 'level_5', title: 'Rising Focus', description: 'Reach level 5.', icon: ICONS.star, check: (c) => c.level >= 5 },
  { id: 'level_7', title: 'Focus Master', description: 'Reach level 7.', icon: ICONS.star, check: (c) => c.level >= 7 },
  { id: 'unlock_legendary', title: 'Legendary Touch', description: 'Unlock a legendary species.', icon: ICONS.trophy, check: (c) => c.hasLegendary },
]);

// ── Store ───────────────────────────────────────────────────────────────────

export const useAchievementsStore = create(
  persist(
    (set, get) => ({
      /** @type {Record<string,string>} id → ISO timestamp when unlocked */
      unlocked: {},

      /** 
       * Evaluate every achievement against current app state and unlock any
       * newly satisfied ones. Idempotent — already-unlocked are skipped.
       * @returns {string[]} ids newly unlocked this call
       */
      checkAndUnlock: () => {
        // Read live state from sibling stores using safe accessors
        const stats = useStatsStore.getState();
        const forest = useForestStore.getState();
        const shop = useShopStore.getState();

        const sessions = Array.isArray(stats?.sessions) ? stats.sessions : [];
        const totalMinutes = sessions.reduce((acc, r) => {
          const m = Number(r?.minutes);
          return acc + (Number.isFinite(m) && m > 0 ? m : 0);
        }, 0);
        const completedCount = sessions.length;
        const streak = computeStreak(sessions);
        const treeCount = (forest && forest.trees) ? forest.trees.length : 0;
        const ownedSpecies = (shop && shop.ownedSpecies) ? shop.ownedSpecies.length : 0;
        const totalSpecies = SPECIES ? SPECIES.length : 0;
        const xp = shop && shop.xp !== undefined ? shop.xp : 0;
        const level = levelFromXp(xp);
        const legendaryIds = SPECIES ? new Set(SPECIES.filter((s) => s.rarity === 'legendary').map((s) => s.id)) : new Set();
        const hasLegendary = shop && shop.ownedSpecies ? shop.ownedSpecies.some((id) => legendaryIds.has(id)) : false;

        const ctx = { completedCount, totalMinutes, streak, treeCount, ownedSpecies, totalSpecies, xp, level, hasLegendary };
        const unlocked = get().unlocked && typeof get().unlocked === 'object' ? get().unlocked : {};
        const now = new Date().toISOString();
        const newly = [];
        const next = { ...unlocked };

        for (const def of ACHIEVEMENT_DEFS) {
          if (next[def.id]) continue;
          // Safe check — any error in the check predicate is silently ignored
          try { if (def.check(ctx)) { next[def.id] = now; newly.push(def.id); } } catch { /* bad check */ }
        }

        if (newly.length) set({ unlocked: next });
        return newly;
      },

      /** Force-unlock a specific achievement (for testing / devtools). */
      unlockManually: (id) => {
        if (!ACHIEVEMENT_DEFS.some((d) => d.id === id)) return false;
        const unlocked = get().unlocked && typeof get().unlocked === 'object' ? get().unlocked : {};
        if (unlocked[id]) return true;
        set({ unlocked: { ...unlocked, [id]: new Date().toISOString() } });
        return true;
      },

      /** Check whether an achievement is unlocked. */
      isUnlocked: (id) => !!(get().unlocked && typeof get().unlocked === 'object' && get().unlocked[id]),

      /** Reset all achievement progress (keeps definitions). @returns {void} */
      resetAll: () => set({ unlocked: {} }),

      // NOTE: there used to be a `get unlockedCount()` here. It was both
      // unused and wrong: zustand's setState merges with Object.assign, which
      // evaluates accessor properties once and stores a frozen number, so the
      // count never changed after the first write. Callers should derive it
      // from `unlocked` directly (including inside selectors).
    }),
    {
      name: 'ff-achievements-v1',
      partialize: (s) => ({ unlocked: s.unlocked }),
    }
  )
)

/** Derive player level from total XP — exported for use by other modules. */
export { levelFromXp }