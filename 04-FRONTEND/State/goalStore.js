/**
 * goalStore — client-side cache for Goals domain.
 * The server is authoritative; this store holds the last-fetched snapshot
 * and the loading/error state for UI. Never write goal state from client logic.
 */
import { create } from 'zustand'
import { api } from './api.js'

export const useGoalStore = create((set) => ({
  goals: [],
  total: 0,
  loading: false,
  error: null,

  async fetchGoals(params = {}) {
    set({ loading: true, error: null })
    const res = await api.listGoals(params)
    if (res.ok) {
      set({
        goals: res.data?.goals ?? [],
        total: res.data?.total ?? 0,
        loading: false,
        error: null,
      })
    } else {
      set({
        error: res.message || 'Failed to load goals',
        loading: false,
      })
    }
  },

  async createGoal(payload) {
    const res = await api.createGoal(payload)
    if (res.ok && res.data?.goal) {
      set((s) => ({
        goals: [res.data.goal, ...s.goals],
        total: s.total + 1,
      }))
      return { ok: true, goal: res.data.goal }
    }
    return { ok: false, message: res.message || 'Could not create goal' }
  },

  async updateGoal(id, patch) {
    const res = await api.updateGoal(id, patch)
    if (res.ok && res.data?.goal) {
      set((s) => ({
        goals: s.goals.map((g) => (g.id === id ? res.data.goal : g)),
      }))
      return { ok: true, goal: res.data.goal }
    }
    return { ok: false, message: res.message || 'Could not update goal', error: res.error }
  },

  async deleteGoal(id) {
    const res = await api.deleteGoal(id)
    if (res.ok) {
      set((s) => ({
        goals: s.goals.filter((g) => g.id !== id),
        total: Math.max(0, s.total - 1),
      }))
      return { ok: true }
    }
    return { ok: false, message: res.message || 'Could not delete goal' }
  },
}))
