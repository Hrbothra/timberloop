import { Router } from 'express'
import {
  createGoal,
  listGoals,
  getGoal,
  updateGoal,
  deleteGoal,
  validateGoalInput,
} from '../services/goalService.js'
import {
  createRoadmap,
  getRoadmapByGoal,
} from '../services/roadmapService.js'
import { generateRoadmapForGoal } from '../services/roadmapAi.js'

export function goalRoutes(requireAuth, rateLimit) {
  const router = Router()

  // POST /api/goals — create a goal
  router.post('/', requireAuth, rateLimit('general'), async (req, res) => {
    try {
      const { title, description, category, target_date, priority } = req.body
      const errors = validateGoalInput({ title, description, category, target_date, priority })
      if (errors.length > 0) {
        return res.status(400).json({ error: 'validation', message: errors.join('; ') })
      }
      const goal = await createGoal(req.user.id, { title, description, category, target_date, priority })
      return res.status(201).json({ goal })
    } catch (err) {
      if (err.code === 'validation') return res.status(400).json({ error: 'validation', message: err.message })
      console.error('[goals] POST /api/goals error', err)
      return res.status(500).json({ error: 'server_error', message: 'Failed to create goal' })
    }
  })

  // GET /api/goals — list goals for authenticated user
  router.get('/', requireAuth, async (req, res) => {
    try {
      const { status, limit, offset } = req.query
      const { goals, total } = await listGoals(req.user.id, { status, limit, offset })
      return res.json({ goals, total })
    } catch (err) {
      if (err.code === 'validation') return res.status(400).json({ error: 'validation', message: err.message })
      console.error('[goals] GET /api/goals error', err)
      return res.status(500).json({ error: 'server_error', message: 'Failed to list goals' })
    }
  })

  // GET /api/goals/:id — get one goal
  router.get('/:id', requireAuth, async (req, res) => {
    try {
      const goal = await getGoal(req.user.id, req.params.id)
      if (!goal) return res.status(404).json({ error: 'not_found', message: 'Goal not found' })
      return res.json({ goal })
    } catch (err) {
      console.error('[goals] GET /api/goals/:id error', err)
      return res.status(500).json({ error: 'server_error', message: 'Failed to get goal' })
    }
  })

  // PATCH /api/goals/:id — update a goal
  router.patch('/:id', requireAuth, rateLimit('general'), async (req, res) => {
    try {
      const goal = await getGoal(req.user.id, req.params.id)
      if (!goal) return res.status(404).json({ error: 'not_found', message: 'Goal not found' })

      // Validate the merged goal so partial updates (e.g. { status }) keep
      // the existing title and other fields instead of failing validation.
      const merged = {
        title: req.body.title !== undefined ? req.body.title : goal.title,
        description: req.body.description !== undefined ? req.body.description : goal.description,
        category: req.body.category !== undefined ? req.body.category : goal.category,
        target_date: req.body.target_date !== undefined ? req.body.target_date : goal.target_date,
        priority: req.body.priority !== undefined ? req.body.priority : goal.priority,
      }
      const errors = validateGoalInput(merged)
      if (errors.length > 0) {
        return res.status(400).json({ error: 'validation', message: errors.join('; ') })
      }

      const result = await updateGoal(req.user.id, req.params.id, req.body)
      if (!result) return res.status(404).json({ error: 'not_found', message: 'Goal not found' })
      return res.json({ goal: result })
    } catch (err) {
      if (err.code === 'validation') return res.status(400).json({ error: 'validation', message: err.message })
      if (err.code === 'incomplete_nodes') return res.status(409).json({ error: 'incomplete_nodes', message: err.message })
      console.error('[goals] PATCH /api/goals/:id error', err)
      return res.status(500).json({ error: 'server_error', message: 'Failed to update goal' })
    }
  })

  // DELETE /api/goals/:id — delete a goal
  router.delete('/:id', requireAuth, rateLimit('general'), async (req, res) => {
    try {
      const ok = await deleteGoal(req.user.id, req.params.id)
      if (!ok) return res.status(404).json({ error: 'not_found', message: 'Goal not found' })
      return res.json({ success: true })
    } catch (err) {
      console.error('[goals] DELETE /api/goals/:id error', err)
      return res.status(500).json({ error: 'server_error', message: 'Failed to delete goal' })
    }
  })

  // POST /api/goals/:id/roadmap — create roadmap for goal
  router.post('/:id/roadmap', requireAuth, rateLimit('general'), async (req, res) => {
    try {
      const roadmap = await createRoadmap(req.user.id, req.params.id)
      if (!roadmap) return res.status(404).json({ error: 'not_found', message: 'Goal not found' })
      return res.status(201).json({ roadmap })
    } catch (err) {
      if (err.code === 'roadmap_exists') return res.status(400).json({ error: 'roadmap_exists', message: err.message })
      console.error('[goals] POST /api/goals/:id/roadmap error', err)
      return res.status(500).json({ error: 'server_error', message: 'Failed to create roadmap' })
    }
  })

  // GET /api/goals/:id/roadmap — get roadmap bundle for goal
  router.get('/:id/roadmap', requireAuth, async (req, res) => {
    try {
      const bundle = await getRoadmapByGoal(req.user.id, req.params.id)
      if (!bundle) return res.status(404).json({ error: 'not_found', message: 'Roadmap not found' })
      return res.json(bundle)
    } catch (err) {
      console.error('[goals] GET /api/goals/:id/roadmap error', err)
      return res.status(500).json({ error: 'server_error', message: 'Failed to get roadmap' })
    }
  })

  // POST /api/goals/:id/roadmap/generate — AI roadmap (template fallback)
  router.post('/:id/roadmap/generate', requireAuth, rateLimit('general'), async (req, res) => {
    try {
      const replace = req.body?.replace === true || req.query.replace === 'true'
      const useAi = req.body?.useAi !== false && req.query.ai !== 'off'
      const bundle = await generateRoadmapForGoal(req.user.id, req.params.id, { replace, useAi })
      if (!bundle) return res.status(404).json({ error: 'not_found', message: 'Goal not found' })
      return res.status(bundle.created ? 201 : 200).json(bundle)
    } catch (err) {
      console.error('[goals] POST /api/goals/:id/roadmap/generate error', err)
      return res.status(500).json({ error: 'server_error', message: 'Failed to generate roadmap' })
    }
  })

  return router
}
