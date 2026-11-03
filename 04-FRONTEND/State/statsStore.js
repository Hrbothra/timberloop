import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/**
 * Statistics store — actual focus history.
 *
 * Records every completed/abandoned session so Statistics shows real data:
 * completed sessions, focus time, daily/minutes distribution, forest growth.
 * Nothing is fabricated — only what actually happened is persisted.
 */
export const useStatsStore = create(
  persist(
    (set, get) => ({
      // Completed focus sessions
      sessions: [],
      // Failed/abandoned
      failures: [],

      /**
       * Record a settled focus session.
       * @param {{id:string, outcome:'completed'|'failed'|'partial', minutes:number, startedAt:string, durationMinutes:number}} rec
       */
      recordSession: (rec) => {
        const item = {
          id: rec.id,
          outcome: rec.outcome,
          minutes: rec.minutes, // actual active focus minutes
          activeSeconds: (rec.minutes || 0) * 60,
          durationMinutes: rec.durationMinutes,
          startedAt: rec.startedAt,
          planted: rec.outcome === 'completed', // completed sessions plant a tree
        }
        if (rec.outcome === 'completed') {
          set((s) => ({ sessions: [...s.sessions, item].sort((a, b) => b.startedAt.localeCompare(a.startedAt)) }))
        } else {
          set((s) => ({ failures: [...s.failures, item].sort((a, b) => b.startedAt.localeCompare(a.startedAt)) }))
        }
      },

      clearStats: () => set({ sessions: [], failures: [] }),

      get totalMinutes() {
        return get().sessions.reduce((sum, s) => sum + s.minutes, 0)
      },
      get completedCount() {
        return get().sessions.length
      },
    }),
    {
      name: 'ff-stats-v1',
      partialize: (s) => ({ sessions: s.sessions, failures: s.failures }),
    },
  ),
)