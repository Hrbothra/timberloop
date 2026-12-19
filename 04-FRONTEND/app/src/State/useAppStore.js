import { create } from 'zustand'

/**
 * UI-store — cross-cutting transient UI state only.
 * No product data lives here (that belongs to the domain stores).
 */
export const useAppStore = create((set) => ({
  shopFilter: 'all', // 'all' | 'owned' | 'locked'
  navOpen: false, // mobile nav drawer
  focusGoal: 25, // daily focus goal (minutes)

  setShopFilter: (filter) => set({ shopFilter: filter }),
  setNavOpen: (open) => set({ navOpen: open }),
  setFocusGoal: (minutes) => set({ focusGoal: Math.max(1, Math.min(180, minutes)) }),
}))