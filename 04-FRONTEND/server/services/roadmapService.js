import { db, withTransaction } from '../databaseService.js'
import { randomUUID } from 'node:crypto'

const MAX_NODES_PER_ROADMAP = 500
const MAX_EDGES_PER_NODE = 50
const NODE_STATUSES = new Set(['not_started', 'in_progress', 'completed', 'blocked'])

function now() {
  return new Date().toISOString()
}

// ── Dependency engine ──────────────────────────────────────────────────────

/**
 * Load all dependency edges for a roadmap into an adjacency map.
 * Returns Map<nodeId, Set<dependsOnId>>.
 */
export function loadEdges(roadmapId) {
  const edges = db.prepare(`
    SELECT rd.node_id, rd.depends_on_node_id
    FROM roadmap_dependencies rd
    JOIN roadmap_nodes rn ON rn.id = rd.node_id
    WHERE rn.roadmap_id = ?
  `).all(roadmapId)

  const map = new Map()
  for (const e of edges) {
    if (!map.has(e.node_id)) map.set(e.node_id, new Set())
    map.get(e.node_id).add(e.depends_on_node_id)
  }
  return map
}

/**
 * Build reverse edges map: depends_on_node_id -> Set<node_id>
 * That is: "which nodes depend on X?"
 */
export function buildReverseEdges(edges) {
  const rev = new Map()
  for (const [nodeId, prereqs] of edges) {
    for (const prereq of prereqs) {
      if (!rev.has(prereq)) rev.set(prereq, new Set())
      rev.get(prereq).add(nodeId)
    }
  }
  return rev
}

/**
 * Check if target is reachable from start following reverse edges.
 * If target depends on start (directly or transitively), then start -> ... -> target in reverse edges.
 * When adding edge (nodeId depends_on dependsOnNodeId), a cycle is formed if
 * dependsOnNodeId is already reachable from nodeId (i.e. dependsOnNodeId depends on nodeId).
 */
export function isReachable(reverseEdges, start, target) {
  const visited = new Set()
  const queue = [start]
  while (queue.length > 0) {
    const cur = queue.shift()
    if (cur === target) return true
    if (visited.has(cur)) continue
    visited.add(cur)
    const neighbors = reverseEdges.get(cur) || new Set()
    for (const n of neighbors) {
      if (!visited.has(n)) queue.push(n)
    }
  }
  return false
}

export function getCyclePath(reverseEdges, start, target) {
  const queue = [[start]]
  const visited = new Set()
  while (queue.length > 0) {
    const path = queue.shift()
    const cur = path[path.length - 1]
    if (cur === target) return path
    if (visited.has(cur)) continue
    visited.add(cur)
    const neighbors = reverseEdges.get(cur) || new Set()
    for (const n of neighbors) {
      if (!visited.has(n)) queue.push([...path, n])
    }
  }
  return [start, target]
}

function bumpRoadmapVersion(roadmapId) {
  db.prepare('UPDATE roadmaps SET version = version + 1, updated_at = ? WHERE id = ?').run(now(), roadmapId)
}

function verifyRoadmapOwnership(userId, roadmapId) {
  return db.prepare(
    'SELECT r.id, r.goal_id FROM roadmaps r JOIN goals g ON g.id = r.goal_id WHERE r.id = ? AND g.user_id = ?'
  ).get(roadmapId, userId) ?? null
}

function buildRoadmapBundle(roadmap) {
  const nodes = db.prepare('SELECT * FROM roadmap_nodes WHERE roadmap_id = ? ORDER BY sort_order ASC, created_at ASC').all(roadmap.id)
  const deps = db.prepare(
    `SELECT rd.* FROM roadmap_dependencies rd
     JOIN roadmap_nodes rn ON rn.id = rd.node_id
     WHERE rn.roadmap_id = ?`
  ).all(roadmap.id)

  const total = nodes.length
  const completed = nodes.filter(n => n.status === 'completed').length
  const progress_pct = total === 0 ? 0 : Math.round((completed / total) * 100)

  return {
    roadmap: { ...roadmap },
    nodes,
    dependencies: deps,
    progress: { total_nodes: total, completed_nodes: completed, progress_pct },
  }
}

// ── Roadmap CRUD ──────────────────────────────────────────────────────────

export function createRoadmap(userId, goalId) {
  const goal = db.prepare('SELECT id FROM goals WHERE id = ? AND user_id = ?').get(goalId, userId)
  if (!goal) return null

  const existing = db.prepare('SELECT id FROM roadmaps WHERE goal_id = ?').get(goalId)
  if (existing) {
    throw Object.assign(new Error('A roadmap already exists for this goal'), { code: 'roadmap_exists' })
  }

  const id = randomUUID()
  const ts = now()
  db.prepare('INSERT INTO roadmaps (id, goal_id, version, created_at, updated_at) VALUES (?, ?, 1, ?, ?)').run(id, goalId, ts, ts)
  return db.prepare('SELECT * FROM roadmaps WHERE id = ?').get(id)
}

export function getRoadmapByGoal(userId, goalId) {
  const goal = db.prepare('SELECT id FROM goals WHERE id = ? AND user_id = ?').get(goalId, userId)
  if (!goal) return null

  const roadmap = db.prepare('SELECT * FROM roadmaps WHERE goal_id = ?').get(goalId)
  if (!roadmap) return null

  return buildRoadmapBundle(roadmap)
}

export function getRoadmapById(userId, roadmapId) {
  const roadmap = db.prepare(
    'SELECT r.* FROM roadmaps r JOIN goals g ON g.id = r.goal_id WHERE r.id = ? AND g.user_id = ?'
  ).get(roadmapId, userId)
  if (!roadmap) return null
  return buildRoadmapBundle(roadmap)
}

export function deleteRoadmap(userId, roadmapId) {
  const roadmap = db.prepare(
    'SELECT r.id FROM roadmaps r JOIN goals g ON g.id = r.goal_id WHERE r.id = ? AND g.user_id = ?'
  ).get(roadmapId, userId)
  if (!roadmap) return false
  db.prepare('DELETE FROM roadmaps WHERE id = ?').run(roadmapId)
  return true
}

// ── Node CRUD ─────────────────────────────────────────────────────────────

export function createNode(userId, roadmapId, { title, description, parent_id, sort_order, estimated_effort_minutes }) {
  const roadmap = verifyRoadmapOwnership(userId, roadmapId)
  if (!roadmap) return null

  const t = (title ?? '').trim()
  if (!t || t.length > 120) {
    throw Object.assign(new Error('title must be 1–120 characters'), { code: 'validation' })
  }

  if (estimated_effort_minutes !== undefined && estimated_effort_minutes !== null) {
    const e = Number(estimated_effort_minutes)
    if (!Number.isInteger(e) || e < 0 || e > 10080) {
      throw Object.assign(new Error('estimated_effort_minutes must be between 0 and 10080'), { code: 'validation' })
    }
  }

  const count = db.prepare('SELECT COUNT(*) AS n FROM roadmap_nodes WHERE roadmap_id = ?').get(roadmapId).n
  if (count >= MAX_NODES_PER_ROADMAP) {
    throw Object.assign(new Error(`Node limit reached (max ${MAX_NODES_PER_ROADMAP})`), { code: 'node_limit' })
  }

  if (parent_id) {
    const parent = db.prepare('SELECT id FROM roadmap_nodes WHERE id = ? AND roadmap_id = ?').get(parent_id, roadmapId)
    if (!parent) {
      throw Object.assign(new Error('parent_id does not belong to this roadmap'), { code: 'invalid_parent' })
    }
  }

  let order = sort_order
  if (order === undefined || order === null) {
    const maxRow = parent_id
      ? db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM roadmap_nodes WHERE roadmap_id = ? AND parent_id = ?').get(roadmapId, parent_id)
      : db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM roadmap_nodes WHERE roadmap_id = ? AND parent_id IS NULL').get(roadmapId)
    order = (maxRow?.m ?? 0) + 1
  }

  const id = randomUUID()
  const ts = now()
  db.prepare(`
    INSERT INTO roadmap_nodes (id, roadmap_id, parent_id, title, description, sort_order, estimated_effort_minutes, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(id, roadmapId, parent_id ?? null, t, description ?? null, order, estimated_effort_minutes ?? null, ts, ts)

  bumpRoadmapVersion(roadmapId)
  return db.prepare('SELECT * FROM roadmap_nodes WHERE id = ?').get(id)
}

export function updateNode(userId, nodeId, patch) {
  const node = db.prepare(`
    SELECT rn.* FROM roadmap_nodes rn
    JOIN roadmaps r ON r.id = rn.roadmap_id
    JOIN goals g ON g.id = r.goal_id
    WHERE rn.id = ? AND g.user_id = ?
  `).get(nodeId, userId)
  if (!node) return null

  if (patch.title !== undefined) {
    const t = String(patch.title).trim()
    if (!t || t.length > 120) {
      throw Object.assign(new Error('title must be 1–120 characters'), { code: 'validation' })
    }
  }

  if (patch.estimated_effort_minutes !== undefined && patch.estimated_effort_minutes !== null) {
    const e = Number(patch.estimated_effort_minutes)
    if (!Number.isInteger(e) || e < 0 || e > 10080) {
      throw Object.assign(new Error('estimated_effort_minutes must be between 0 and 10080'), { code: 'validation' })
    }
  }

  if (patch.status !== undefined) {
    if (!NODE_STATUSES.has(patch.status)) {
      throw Object.assign(new Error('invalid status'), { code: 'validation' })
    }
    if (patch.status === 'completed') {
      const blocking = db.prepare(`
        SELECT rd.depends_on_node_id, rn2.status, rn2.title
        FROM roadmap_dependencies rd
        JOIN roadmap_nodes rn2 ON rn2.id = rd.depends_on_node_id
        WHERE rd.node_id = ? AND rn2.status != 'completed'
      `).all(nodeId)
      if (blocking.length > 0) {
        throw Object.assign(
          new Error('Cannot complete node: unmet dependencies'),
          { code: 'unmet_dependencies', blocking_ids: blocking.map(b => b.depends_on_node_id) }
        )
      }
    }
  }

  const ts = now()
  const allowed = ['title', 'description', 'estimated_effort_minutes', 'status', 'parent_id', 'sort_order']
  const sets = []
  const values = []

  for (const k of allowed) {
    if (patch[k] !== undefined) {
      sets.push(`${k} = ?`)
      values.push(patch[k] === null ? null : (k === 'title' ? String(patch[k]).trim() : patch[k]))
    }
  }

  if (patch.status === 'completed') {
    sets.push('completed_at = ?')
    values.push(ts)
  } else if (patch.status !== undefined && patch.status !== 'completed') {
    sets.push('completed_at = ?')
    values.push(null)
  }

  if (sets.length === 0) return node

  sets.push('updated_at = ?')
  values.push(ts)
  values.push(nodeId)

  db.prepare(`UPDATE roadmap_nodes SET ${sets.join(', ')} WHERE id = ?`).run(...values)
  bumpRoadmapVersion(node.roadmap_id)

  return db.prepare('SELECT * FROM roadmap_nodes WHERE id = ?').get(nodeId)
}

export function deleteNode(userId, nodeId) {
  const node = db.prepare(`
    SELECT rn.* FROM roadmap_nodes rn
    JOIN roadmaps r ON r.id = rn.roadmap_id
    JOIN goals g ON g.id = r.goal_id
    WHERE rn.id = ? AND g.user_id = ?
  `).get(nodeId, userId)
  if (!node) return false

  // Re-parent children to deleted node's parent (prevent orphan nodes)
  db.prepare('UPDATE roadmap_nodes SET parent_id = ? WHERE parent_id = ?').run(node.parent_id ?? null, nodeId)
  db.prepare('DELETE FROM roadmap_nodes WHERE id = ?').run(nodeId)
  bumpRoadmapVersion(node.roadmap_id)
  return true
}

export function reorderNodes(userId, roadmapId, siblingIds) {
  const roadmap = verifyRoadmapOwnership(userId, roadmapId)
  if (!roadmap) return null

  if (!Array.isArray(siblingIds) || siblingIds.length === 0) {
    throw Object.assign(new Error('sibling_ids must be a non-empty array'), { code: 'validation' })
  }

  return withTransaction(() => {
    for (let i = 0; i < siblingIds.length; i++) {
      const id = siblingIds[i]
      const owned = db.prepare('SELECT id FROM roadmap_nodes WHERE id = ? AND roadmap_id = ?').get(id, roadmapId)
      if (!owned) {
        throw Object.assign(new Error(`Node ${id} does not belong to this roadmap`), { code: 'invalid_node' })
      }
      db.prepare('UPDATE roadmap_nodes SET sort_order = ?, updated_at = ? WHERE id = ?').run(i + 1, now(), id)
    }
    bumpRoadmapVersion(roadmapId)
    return db.prepare('SELECT * FROM roadmap_nodes WHERE roadmap_id = ? ORDER BY sort_order ASC').all(roadmapId)
  })
}

// ── Dependencies ──────────────────────────────────────────────────────────

export function addDependency(userId, nodeId, dependsOnNodeId) {
  const node = db.prepare(`
    SELECT rn.id, rn.roadmap_id FROM roadmap_nodes rn
    JOIN roadmaps r ON r.id = rn.roadmap_id
    JOIN goals g ON g.id = r.goal_id
    WHERE rn.id = ? AND g.user_id = ?
  `).get(nodeId, userId)
  if (!node) return null

  if (nodeId === dependsOnNodeId) {
    throw Object.assign(new Error('A node cannot depend on itself'), { code: 'self_dependency' })
  }

  const prereq = db.prepare('SELECT id, roadmap_id FROM roadmap_nodes WHERE id = ?').get(dependsOnNodeId)
  if (!prereq) {
    throw Object.assign(new Error('Prerequisite node not found'), { code: 'node_not_found' })
  }
  if (prereq.roadmap_id !== node.roadmap_id) {
    throw Object.assign(new Error('Cannot create cross-roadmap dependency'), { code: 'cross_roadmap_dependency' })
  }

  const exists = db.prepare('SELECT id FROM roadmap_dependencies WHERE node_id = ? AND depends_on_node_id = ?').get(nodeId, dependsOnNodeId)
  if (exists) {
    throw Object.assign(new Error('Dependency already exists'), { code: 'duplicate_dependency' })
  }

  const edgeCount = db.prepare('SELECT COUNT(*) AS n FROM roadmap_dependencies WHERE node_id = ?').get(nodeId).n
  if (edgeCount >= MAX_EDGES_PER_NODE) {
    throw Object.assign(new Error(`Edge limit reached (max ${MAX_EDGES_PER_NODE} per node)`), { code: 'edge_limit' })
  }

  // Cycle check: If node depends on prereq, a cycle occurs if prereq already depends on node (transitively).
  // In reverseEdges (prereq -> node), we check if node can reach dependsOnNodeId.
  const forwardEdges = loadEdges(node.roadmap_id)
  const reverseEdges = buildReverseEdges(forwardEdges)
  if (isReachable(reverseEdges, nodeId, dependsOnNodeId)) {
    const cyclePath = getCyclePath(reverseEdges, nodeId, dependsOnNodeId)
    throw Object.assign(
      new Error('Adding this dependency would create a cycle'),
      { code: 'circular_dependency', cycle_path: cyclePath }
    )
  }

  const id = randomUUID()
  const ts = now()
  db.prepare('INSERT INTO roadmap_dependencies (id, node_id, depends_on_node_id, created_at) VALUES (?, ?, ?, ?)').run(id, nodeId, dependsOnNodeId, ts)
  bumpRoadmapVersion(node.roadmap_id)

  return db.prepare('SELECT * FROM roadmap_dependencies WHERE id = ?').get(id)
}

export function removeDependency(userId, dependencyId) {
  const dep = db.prepare(`
    SELECT rd.* FROM roadmap_dependencies rd
    JOIN roadmap_nodes rn ON rn.id = rd.node_id
    JOIN roadmaps r ON r.id = rn.roadmap_id
    JOIN goals g ON g.id = r.goal_id
    WHERE rd.id = ? AND g.user_id = ?
  `).get(dependencyId, userId)
  if (!dep) return false

  const roadmapId = db.prepare('SELECT roadmap_id FROM roadmap_nodes WHERE id = ?').get(dep.node_id).roadmap_id
  db.prepare('DELETE FROM roadmap_dependencies WHERE id = ?').run(dependencyId)
  bumpRoadmapVersion(roadmapId)
  return true
}
