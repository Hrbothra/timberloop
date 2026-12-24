/**
 * roadmapStore — client cache for the active roadmap bundle.
 * Mirrors the server response: { roadmap, nodes[], dependencies[], progress }.
 */
import { create } from 'zustand'
import { api } from './api.js'

function calcProgress(nodes) {
  const total = nodes.length
  const completed = nodes.filter((n) => n.status === 'completed').length
  return {
    total_nodes: total,
    completed_nodes: completed,
    progress_pct: total === 0 ? 0 : Math.round((completed / total) * 100),
  }
}

export const useRoadmapStore = create((set, get) => ({
  roadmap: null,
  nodes: [],
  dependencies: [],
  progress: null,
  selectedNodeId: null,
  loading: false,
  error: null,
  /** Background roadmap generation jobs keyed by goalId so closing the modal never cancels them. */
  generatingGoals: {},
  lastGeneratedGoal: null,

  isGenerating(goalId) {
    return Boolean(get().generatingGoals[goalId])
  },

  clearLastGenerated() {
    set({ lastGeneratedGoal: null })
  },

  async fetchRoadmap(goalId) {
    set({ loading: true, error: null })
    const res = await api.getGoalRoadmap(goalId)
    if (res.ok && res.data) {
      const { roadmap, nodes, dependencies, progress } = res.data
      set({
        roadmap: roadmap || null,
        nodes: nodes ?? [],
        dependencies: dependencies ?? [],
        progress: progress ?? calcProgress(nodes ?? []),
        loading: false,
        error: null,
      })
    } else {
      set({
        roadmap: null,
        nodes: [],
        dependencies: [],
        progress: null,
        error: res.status === 404 ? null : (res.message || 'Failed to load roadmap'),
        loading: false,
      })
    }
  },

  async createRoadmap(goalId) {
    const res = await api.createRoadmap(goalId)
    if (res.ok && res.data?.roadmap) {
      set({
        roadmap: res.data.roadmap,
        nodes: [],
        dependencies: [],
        progress: { total_nodes: 0, completed_nodes: 0, progress_pct: 0 },
        loading: false,
        error: null,
      })
      return { ok: true, roadmap: res.data.roadmap }
    }
    return { ok: false, message: res.message || 'Failed to create roadmap' }
  },

  async generateRoadmap(goalId, payload = {}, goalTitle = 'Goal') {
    if (get().generatingGoals[goalId]) {
      return { ok: false, message: 'Already generating this roadmap.' }
    }
    set((s) => ({
      loading: true,
      error: null,
      generatingGoals: {
        ...s.generatingGoals,
        [goalId]: { title: goalTitle, startedAt: Date.now() },
      },
    }))
    try {
      const res = await api.generateRoadmap(goalId, payload)
      if (res.ok && res.data) {
        const { roadmap, nodes, dependencies, progress, source } = res.data
        set((s) => {
          const nextJobs = { ...s.generatingGoals }
          delete nextJobs[goalId]
          return {
            roadmap: roadmap || null,
            nodes: nodes ?? [],
            dependencies: dependencies ?? [],
            progress: progress ?? calcProgress(nodes ?? []),
            loading: false,
            error: null,
            generatingGoals: nextJobs,
            lastGeneratedGoal: {
              goalId,
              title: goalTitle,
              source,
              nodes: nodes?.length ?? 0,
              completedAt: Date.now(),
            },
          }
        })
        return { ok: true, source, nodes: nodes?.length ?? 0 }
      }
      set((s) => {
        const nextJobs = { ...s.generatingGoals }
        delete nextJobs[goalId]
        return {
          loading: false,
          error: res.message || 'Failed to generate roadmap',
          generatingGoals: nextJobs,
        }
      })
      return { ok: false, message: res.message || 'Failed to generate roadmap' }
    } catch {
      set((s) => {
        const nextJobs = { ...s.generatingGoals }
        delete nextJobs[goalId]
        return { loading: false, error: 'Failed to generate roadmap', generatingGoals: nextJobs }
      })
      return { ok: false, message: 'Failed to generate roadmap' }
    }
  },

  async addNode(roadmapId, payload) {
    const res = await api.createNode(roadmapId, payload)
    if (res.ok && res.data?.node) {
      const node = res.data.node
      set((s) => {
        const nodes = [...s.nodes, node]
        return {
          nodes,
          progress: calcProgress(nodes),
        }
      })
      return { ok: true, node }
    }
    return { ok: false, message: res.message || 'Could not create node', error: res.error }
  },

  async updateNode(nodeId, patch) {
    const res = await api.updateNode(nodeId, patch)
    if (res.ok && res.data?.node) {
      const updated = res.data.node
      set((s) => {
        const nodes = s.nodes.map((n) => (n.id === nodeId ? updated : n))
        return {
          nodes,
          progress: calcProgress(nodes),
        }
      })
      return { ok: true, node: updated }
    }
    return { ok: false, message: res.message || 'Could not update node', error: res.error }
  },

  async deleteNode(nodeId) {
    const res = await api.deleteNode(nodeId)
    if (res.ok) {
      set((s) => {
        const deletedNode = s.nodes.find((n) => n.id === nodeId)
        const parentId = deletedNode?.parent_id ?? null
        const nodes = s.nodes
          .filter((n) => n.id !== nodeId)
          .map((n) => (n.parent_id === nodeId ? { ...n, parent_id: parentId } : n))
        const dependencies = s.dependencies.filter(
          (d) => d.node_id !== nodeId && d.depends_on_node_id !== nodeId
        )
        return {
          nodes,
          dependencies,
          progress: calcProgress(nodes),
          selectedNodeId: s.selectedNodeId === nodeId ? null : s.selectedNodeId,
        }
      })
      return { ok: true }
    }
    return { ok: false, message: res.message || 'Could not delete node' }
  },

  async reorderNodes(roadmapId, siblingIds) {
    const res = await api.reorderNodes(roadmapId, siblingIds)
    if (res.ok && res.data?.nodes) {
      set({ nodes: res.data.nodes })
      return { ok: true }
    }
    return { ok: false, message: res.message }
  },

  async addDependency(nodeId, dependsOnNodeId) {
    const res = await api.addDependency(nodeId, dependsOnNodeId)
    if (res.ok && res.data?.dependency) {
      set((s) => ({
        dependencies: [...s.dependencies, res.data.dependency],
      }))
      return { ok: true, dependency: res.data.dependency }
    }
    return { ok: false, message: res.message || 'Could not add dependency', error: res.error }
  },

  async removeDependency(depId) {
    const res = await api.removeDependency(depId)
    if (res.ok) {
      set((s) => ({
        dependencies: s.dependencies.filter((d) => d.id !== depId),
      }))
      return { ok: true }
    }
    return { ok: false, message: res.message || 'Could not remove dependency' }
  },

  setSelectedNode(id) {
    set({ selectedNodeId: id })
  },
}))
