import { Router } from 'express'
import {
  getRoadmapById,
  deleteRoadmap,
  createNode,
  updateNode,
  deleteNode,
  reorderNodes,
  addDependency,
  removeDependency,
} from '../services/roadmapService.js'

export function roadmapRoutes(requireAuth, rateLimit) {
  const router = Router()

  // GET /api/roadmaps/:id — get roadmap bundle
  router.get('/:id', requireAuth, async (req, res) => {
    try {
      const bundle = await getRoadmapById(req.user.id, req.params.id)
      if (!bundle) return res.status(404).json({ error: 'not_found', message: 'Roadmap not found' })
      return res.json(bundle)
    } catch (err) {
      console.error('[roadmaps] GET /:id error', err)
      return res.status(500).json({ error: 'server_error', message: 'Failed to get roadmap' })
    }
  })

  // DELETE /api/roadmaps/:id — delete roadmap
  router.delete('/:id', requireAuth, rateLimit('general'), async (req, res) => {
    try {
      const ok = await deleteRoadmap(req.user.id, req.params.id)
      if (!ok) return res.status(404).json({ error: 'not_found', message: 'Roadmap not found' })
      return res.json({ success: true })
    } catch (err) {
      console.error('[roadmaps] DELETE /:id error', err)
      return res.status(500).json({ error: 'server_error', message: 'Failed to delete roadmap' })
    }
  })

  // POST /api/roadmaps/:id/nodes — create node in roadmap
  router.post('/:id/nodes', requireAuth, rateLimit('general'), async (req, res) => {
    try {
      const { title, description, parent_id, sort_order, estimated_effort_minutes } = req.body
      const node = await createNode(req.user.id, req.params.id, {
        title,
        description,
        parent_id,
        sort_order,
        estimated_effort_minutes,
      })
      if (!node) return res.status(404).json({ error: 'not_found', message: 'Roadmap not found' })
      return res.status(201).json({ node })
    } catch (err) {
      if (err.code === 'validation') return res.status(400).json({ error: 'validation', message: err.message })
      if (err.code === 'invalid_parent') return res.status(400).json({ error: 'invalid_parent', message: err.message })
      if (err.code === 'node_limit') return res.status(400).json({ error: 'node_limit', message: err.message })
      console.error('[roadmaps] POST /:id/nodes error', err)
      return res.status(500).json({ error: 'server_error', message: 'Failed to create node' })
    }
  })

  // PATCH /api/roadmaps/nodes/:id — update node
  router.patch('/nodes/:id', requireAuth, rateLimit('general'), async (req, res) => {
    try {
      const node = await updateNode(req.user.id, req.params.id, req.body)
      if (!node) return res.status(404).json({ error: 'not_found', message: 'Node not found' })
      return res.json({ node })
    } catch (err) {
      if (err.code === 'validation') return res.status(400).json({ error: 'validation', message: err.message })
      if (err.code === 'unmet_dependencies') {
        return res.status(409).json({
          error: 'unmet_dependencies',
          message: err.message,
          blocking_ids: err.blocking_ids,
        })
      }
      console.error('[roadmaps] PATCH /nodes/:id error', err)
      return res.status(500).json({ error: 'server_error', message: 'Failed to update node' })
    }
  })

  // DELETE /api/roadmaps/nodes/:id — delete node
  router.delete('/nodes/:id', requireAuth, rateLimit('general'), async (req, res) => {
    try {
      const ok = await deleteNode(req.user.id, req.params.id)
      if (!ok) return res.status(404).json({ error: 'not_found', message: 'Node not found' })
      return res.json({ success: true })
    } catch (err) {
      console.error('[roadmaps] DELETE /nodes/:id error', err)
      return res.status(500).json({ error: 'server_error', message: 'Failed to delete node' })
    }
  })

  // PATCH /api/roadmaps/:id/order — reorder sibling nodes
  router.patch('/:id/order', requireAuth, rateLimit('general'), async (req, res) => {
    try {
      const { sibling_ids } = req.body
      if (!Array.isArray(sibling_ids)) {
        return res.status(400).json({ error: 'validation', message: 'sibling_ids must be an array' })
      }
      const nodes = await reorderNodes(req.user.id, req.params.id, sibling_ids)
      if (!nodes) return res.status(404).json({ error: 'not_found', message: 'Roadmap not found' })
      return res.json({ nodes })
    } catch (err) {
      if (err.code === 'validation') return res.status(400).json({ error: 'validation', message: err.message })
      if (err.code === 'invalid_node') return res.status(400).json({ error: 'invalid_node', message: err.message })
      console.error('[roadmaps] PATCH /:id/order error', err)
      return res.status(500).json({ error: 'server_error', message: 'Failed to reorder nodes' })
    }
  })

  // POST /api/roadmaps/nodes/:id/dependencies — add prerequisite edge
  router.post('/nodes/:id/dependencies', requireAuth, rateLimit('general'), async (req, res) => {
    try {
      const { depends_on_node_id } = req.body
      if (!depends_on_node_id || typeof depends_on_node_id !== 'string' || depends_on_node_id.length > 64) {
        return res.status(400).json({ error: 'validation', message: 'depends_on_node_id is required' })
      }
      const dep = await addDependency(req.user.id, req.params.id, depends_on_node_id)
      if (!dep) return res.status(404).json({ error: 'not_found', message: 'Node not found' })
      return res.status(201).json({ dependency: dep })
    } catch (err) {
      if (err.code === 'validation') return res.status(400).json({ error: 'validation', message: err.message })
      if (err.code === 'self_dependency') return res.status(400).json({ error: 'self_dependency', message: err.message })
      if (err.code === 'circular_dependency') {
        return res.status(400).json({
          error: 'circular_dependency',
          message: err.message,
          cycle_path: err.cycle_path,
        })
      }
      if (err.code === 'cross_roadmap_dependency') return res.status(400).json({ error: 'cross_roadmap_dependency', message: err.message })
      if (err.code === 'duplicate_dependency') return res.status(400).json({ error: 'duplicate_dependency', message: err.message })
      if (err.code === 'node_not_found') return res.status(404).json({ error: 'node_not_found', message: err.message })
      if (err.code === 'edge_limit') return res.status(400).json({ error: 'edge_limit', message: err.message })
      console.error('[roadmaps] POST /nodes/:id/dependencies error', err)
      return res.status(500).json({ error: 'server_error', message: 'Failed to add dependency' })
    }
  })

  // DELETE /api/roadmaps/dependencies/:id — remove dependency
  router.delete('/dependencies/:id', requireAuth, rateLimit('general'), async (req, res) => {
    try {
      const ok = await removeDependency(req.user.id, req.params.id)
      if (!ok) return res.status(404).json({ error: 'not_found', message: 'Dependency not found' })
      return res.json({ success: true })
    } catch (err) {
      console.error('[roadmaps] DELETE /dependencies/:id error', err)
      return res.status(500).json({ error: 'server_error', message: 'Failed to delete dependency' })
    }
  })

  return router
}
