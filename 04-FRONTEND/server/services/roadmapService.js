import { queryOne, queryMany, execute, withTransaction } from '../databaseService.js'
import { randomUUID } from 'node:crypto'

const MAX_NODES_PER_ROADMAP = 500
const MAX_EDGES_PER_NODE = 50
const NODE_STATUSES = new Set(['not_started', 'in_progress', 'completed', 'blocked'])

function now() {
  return new Date().toISOString()
}

// Bounded validation for roadmap node fields shared by create + update.
function assertNodeFields({ title, description, parent_id, sort_order, estimated_effort_minutes }, { requireTitle = false } = {}) {
  if (requireTitle || title !== undefined) {
    const t = typeof title === 'string' ? title.trim() : ''
    if (!t || t.length > 120) {
      throw Object.assign(new Error('title must be 1–120 characters'), { code: 'validation' })
    }
  }
  if (description !== undefined && description !== null) {
    if (typeof description !== 'string') {
      throw Object.assign(new Error('description must be text'), { code: 'validation' })
    }
    if (description.length > 4000) {
      throw Object.assign(new Error('description must be <= 4000 characters'), { code: 'validation' })
    }
  }
  if (parent_id !== undefined && parent_id !== null) {
    if (typeof parent_id !== 'string' || parent_id.length > 64) {
      throw Object.assign(new Error('parent_id must be a valid id'), { code: 'validation' })
    }
  }
  if (sort_order !== undefined && sort_order !== null) {
    const s = typeof sort_order === 'boolean' ? NaN : Number(sort_order)
    if (!Number.isInteger(s) || s < 0 || s > 1_000_000) {
      throw Object.assign(new Error('sort_order must be an integer between 0 and 1000000'), { code: 'validation' })
    }
  }
  if (estimated_effort_minutes !== undefined && estimated_effort_minutes !== null) {
    const e = typeof estimated_effort_minutes === 'boolean' ? NaN : Number(estimated_effort_minutes)
    if (!Number.isInteger(e) || e < 0 || e > 10080) {
      throw Object.assign(new Error('estimated_effort_minutes must be between 0 and 10080'), { code: 'validation' })
    }
  }
}

// ── Dependency engine ──────────────────────────────────────────────────────

/**
 * Load all dependency edges for a roadmap into an adjacency map.
 * Returns Map<nodeId, Set<dependsOnId>>.
 */
export async function loadEdges(roadmapId) {
  const edges = await queryMany(`
    SELECT rd.node_id, rd.depends_on_node_id
    FROM roadmap_dependencies rd
    JOIN roadmap_nodes rn ON rn.id = rd.node_id
    WHERE rn.roadmap_id = $1
  `, [roadmapId])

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

async function bumpRoadmapVersion(roadmapId, client) {
  const queryFn = client
    ? (sql, params) => client.query(sql, params)
    : (sql, params) => execute(sql, params)
  await queryFn('UPDATE roadmaps SET version = version + 1, updated_at = $1 WHERE id = $2', [now(), roadmapId])
}

async function verifyRoadmapOwnership(userId, roadmapId) {
  return await queryOne(
    `SELECT r.id, r.goal_id FROM roadmaps r JOIN goals g ON g.id = r.goal_id WHERE r.id = $1 AND g.user_id = $2`,
    [roadmapId, userId]
  ) ?? null
}

function buildRoadmapBundle(roadmap) {
  // roadmap, nodes, dependencies are expected to be pre-loaded
  const total = roadmap.nodes.length
  const completed = roadmap.nodes.filter((n) => n.status === 'completed').length
  const progress_pct = total === 0 ? 0 : Math.round((completed / total) * 100)

  return {
    roadmap: { ...roadmap },
    nodes: roadmap.nodes,
    dependencies: roadmap.dependencies,
    progress: { total_nodes: total, completed_nodes: completed, progress_pct },
  }
}

// ── Roadmap CRUD ──────────────────────────────────────────────────────────

export async function createRoadmap(userId, goalId) {
  const goal = await queryOne('SELECT id FROM goals WHERE id = $1 AND user_id = $2', [goalId, userId])
  if (!goal) return null

  const existing = await queryOne('SELECT id FROM roadmaps WHERE goal_id = $1', [goalId])
  if (existing) {
    throw Object.assign(new Error('A roadmap already exists for this goal'), { code: 'roadmap_exists' })
  }

  const id = randomUUID()
  const ts = now()
  await execute('INSERT INTO roadmaps (id, goal_id, version, created_at, updated_at) VALUES ($1, $2, 1, $3, $4)', [id, goalId, ts, ts])
  return await queryOne('SELECT * FROM roadmaps WHERE id = $1', [id])
}

export async function getRoadmapByGoal(userId, goalId) {
  const goal = await queryOne('SELECT id FROM goals WHERE id = $1 AND user_id = $2', [goalId, userId])
  if (!goal) return null

  const roadmap = await queryOne('SELECT * FROM roadmaps WHERE goal_id = $1', [goalId])
  if (!roadmap) return null

  const nodes = await queryMany('SELECT * FROM roadmap_nodes WHERE roadmap_id = $1 ORDER BY sort_order ASC, created_at ASC', [roadmap.id])
  const deps = await queryMany(
    `SELECT rd.* FROM roadmap_dependencies rd
     JOIN roadmap_nodes rn ON rn.id = rd.node_id
     WHERE rn.roadmap_id = $1`,
    [roadmap.id]
  )

  return buildRoadmapBundle({ ...roadmap, nodes, dependencies: deps })
}

export async function getRoadmapById(userId, roadmapId) {
  const roadmap = await queryOne(
    `SELECT r.* FROM roadmaps r JOIN goals g ON g.id = r.goal_id WHERE r.id = $1 AND g.user_id = $2`,
    [roadmapId, userId]
  )
  if (!roadmap) return null

  const nodes = await queryMany('SELECT * FROM roadmap_nodes WHERE roadmap_id = $1 ORDER BY sort_order ASC, created_at ASC', [roadmap.id])
  const deps = await queryMany(
    `SELECT rd.* FROM roadmap_dependencies rd
     JOIN roadmap_nodes rn ON rn.id = rd.node_id
     WHERE rn.roadmap_id = $1`,
    [roadmap.id]
  )

  return buildRoadmapBundle({ ...roadmap, nodes, dependencies: deps })
}

export async function deleteRoadmap(userId, roadmapId) {
  const roadmap = await queryOne(
    `SELECT r.id FROM roadmaps r JOIN goals g ON g.id = r.goal_id WHERE r.id = $1 AND g.user_id = $2`,
    [roadmapId, userId]
  )
  if (!roadmap) return false
  await execute('DELETE FROM roadmaps WHERE id = $1', [roadmapId])
  return true
}

// ── Node CRUD ─────────────────────────────────────────────────────────────

export async function createNode(userId, roadmapId, { title, description, parent_id, sort_order, estimated_effort_minutes }) {
  const roadmap = await verifyRoadmapOwnership(userId, roadmapId)
  if (!roadmap) return null

  assertNodeFields({ title, description, parent_id, sort_order, estimated_effort_minutes }, { requireTitle: true })
  const t = title.trim()

  const countRow = await queryOne('SELECT COUNT(*) AS n FROM roadmap_nodes WHERE roadmap_id = $1', [roadmapId])
  const count = countRow ? Number(countRow.n) : 0
  if (count >= MAX_NODES_PER_ROADMAP) {
    throw Object.assign(new Error(`Node limit reached (max ${MAX_NODES_PER_ROADMAP})`), { code: 'node_limit' })
  }

  if (parent_id) {
    const parent = await queryOne('SELECT id FROM roadmap_nodes WHERE id = $1 AND roadmap_id = $2', [parent_id, roadmapId])
    if (!parent) {
      throw Object.assign(new Error('parent_id does not belong to this roadmap'), { code: 'invalid_parent' })
    }
  }

  let order = sort_order
  if (order === undefined || order === null) {
    const maxRow = parent_id
      ? await queryOne('SELECT COALESCE(MAX(sort_order), 0) AS m FROM roadmap_nodes WHERE roadmap_id = $1 AND parent_id = $2', [roadmapId, parent_id])
      : await queryOne('SELECT COALESCE(MAX(sort_order), 0) AS m FROM roadmap_nodes WHERE roadmap_id = $1 AND parent_id IS NULL', [roadmapId])
    order = (maxRow?.m ?? 0) + 1
  }

  const id = randomUUID()
  const ts = now()
  await execute(`
    INSERT INTO roadmap_nodes (id, roadmap_id, parent_id, title, description, sort_order, estimated_effort_minutes, created_at, updated_at)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
  `, [id, roadmapId, parent_id ?? null, t, description ?? null, order, estimated_effort_minutes ?? null, ts, ts])

  await bumpRoadmapVersion(roadmapId)
  return await queryOne('SELECT * FROM roadmap_nodes WHERE id = $1', [id])
}

export async function updateNode(userId, nodeId, patch) {
  const node = await queryOne(`
    SELECT rn.* FROM roadmap_nodes rn
    JOIN roadmaps r ON r.id = rn.roadmap_id
    JOIN goals g ON g.id = r.goal_id
    WHERE rn.id = $1 AND g.user_id = $2
  `, [nodeId, userId])
  if (!node) return null

  assertNodeFields(patch)
  if (patch.title !== undefined) {
    const t = patch.title.trim()
    if (!t || t.length > 120) {
      throw Object.assign(new Error('title must be 1–120 characters'), { code: 'validation' })
    }
  }

  if (patch.status !== undefined) {
    if (!NODE_STATUSES.has(patch.status)) {
      throw Object.assign(new Error('invalid status'), { code: 'validation' })
    }
    if (patch.status === 'completed') {
      const blocking = await queryMany(`
        SELECT rd.depends_on_node_id, rn2.status, rn2.title
        FROM roadmap_dependencies rd
        JOIN roadmap_nodes rn2 ON rn2.id = rd.depends_on_node_id
        WHERE rd.node_id = $1 AND rn2.status != 'completed'
      `, [nodeId])
      if (blocking.length > 0) {
        throw Object.assign(
          new Error('Cannot complete node: unmet dependencies'),
          { code: 'unmet_dependencies', blocking_ids: blocking.map((b) => b.depends_on_node_id) }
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
      sets.push(`${k} = $${values.length + 1}`)
      values.push(patch[k] === null ? null : (k === 'title' ? String(patch[k]).trim() : patch[k]))
    }
  }

  if (patch.status === 'completed') {
    sets.push(`completed_at = $${values.length + 1}`)
    values.push(ts)
  } else if (patch.status !== undefined && patch.status !== 'completed') {
    sets.push(`completed_at = $${values.length + 1}`)
    values.push(null)
  }

  if (sets.length === 0) return node

  sets.push(`updated_at = $${values.length + 1}`)
  values.push(ts)
  values.push(nodeId)

  await execute(`UPDATE roadmap_nodes SET ${sets.join(', ')} WHERE id = $${values.length}`, values)
  await bumpRoadmapVersion(node.roadmap_id)

  return await queryOne('SELECT * FROM roadmap_nodes WHERE id = $1', [nodeId])
}

export async function deleteNode(userId, nodeId) {
  const node = await queryOne(`
    SELECT rn.* FROM roadmap_nodes rn
    JOIN roadmaps r ON r.id = rn.roadmap_id
    JOIN goals g ON g.id = r.goal_id
    WHERE rn.id = $1 AND g.user_id = $2
  `, [nodeId, userId])
  if (!node) return false

  // Re-parent children to deleted node's parent (prevent orphan nodes)
  await execute('UPDATE roadmap_nodes SET parent_id = $1 WHERE parent_id = $2', [node.parent_id ?? null, nodeId])
  await execute('DELETE FROM roadmap_nodes WHERE id = $1', [nodeId])
  await bumpRoadmapVersion(node.roadmap_id)
  return true
}

export async function reorderNodes(userId, roadmapId, siblingIds) {
  const roadmap = await verifyRoadmapOwnership(userId, roadmapId)
  if (!roadmap) return null

  if (!Array.isArray(siblingIds) || siblingIds.length === 0) {
    throw Object.assign(new Error('sibling_ids must be a non-empty array'), { code: 'validation' })
  }
  if (
    siblingIds.length > MAX_NODES_PER_ROADMAP ||
    siblingIds.some((id) => typeof id !== 'string' || !id || id.length > 64)
  ) {
    throw Object.assign(new Error('sibling_ids must be an array of valid node ids'), { code: 'validation' })
  }

  return await withTransaction(async (client) => {
    for (let i = 0; i < siblingIds.length; i++) {
      const id = siblingIds[i]
      const owned = await client.query('SELECT id FROM roadmap_nodes WHERE id = $1 AND roadmap_id = $2', [id, roadmapId])
      if (!owned.rows[0]) {
        throw Object.assign(new Error(`Node ${id} does not belong to this roadmap`), { code: 'invalid_node' })
      }
      await client.query('UPDATE roadmap_nodes SET sort_order = $1, updated_at = $2 WHERE id = $3', [i + 1, now(), id])
    }
    await bumpRoadmapVersion(roadmapId, client)
    return await client.query('SELECT * FROM roadmap_nodes WHERE roadmap_id = $1 ORDER BY sort_order ASC', [roadmapId])
  })
}

// ── Dependencies ──────────────────────────────────────────────────────────

export async function addDependency(userId, nodeId, dependsOnNodeId) {
  const node = await queryOne(`
    SELECT rn.id, rn.roadmap_id FROM roadmap_nodes rn
    JOIN roadmaps r ON r.id = rn.roadmap_id
    JOIN goals g ON g.id = r.goal_id
    WHERE rn.id = $1 AND g.user_id = $2
  `, [nodeId, userId])
  if (!node) return null

  if (typeof dependsOnNodeId !== 'string' || !dependsOnNodeId || dependsOnNodeId.length > 64) {
    throw Object.assign(new Error('depends_on_node_id must be a valid node id'), { code: 'validation' })
  }

  if (nodeId === dependsOnNodeId) {
    throw Object.assign(new Error('A node cannot depend on itself'), { code: 'self_dependency' })
  }

  const prereq = await queryOne('SELECT id, roadmap_id FROM roadmap_nodes WHERE id = $1', [dependsOnNodeId])
  if (!prereq) {
    throw Object.assign(new Error('Prerequisite node not found'), { code: 'node_not_found' })
  }
  if (prereq.roadmap_id !== node.roadmap_id) {
    throw Object.assign(new Error('Cannot create cross-roadmap dependency'), { code: 'cross_roadmap_dependency' })
  }

  const exists = await queryOne('SELECT id FROM roadmap_dependencies WHERE node_id = $1 AND depends_on_node_id = $2', [nodeId, dependsOnNodeId])
  if (exists) {
    throw Object.assign(new Error('Dependency already exists'), { code: 'duplicate_dependency' })
  }

  const edgeCountRow = await queryOne('SELECT COUNT(*) AS n FROM roadmap_dependencies WHERE node_id = $1', [nodeId])
  const edgeCount = edgeCountRow ? Number(edgeCountRow.n) : 0
  if (edgeCount >= MAX_EDGES_PER_NODE) {
    throw Object.assign(new Error(`Edge limit reached (max ${MAX_EDGES_PER_NODE} per node)`), { code: 'edge_limit' })
  }

  // Cycle check: If node depends on prereq, a cycle occurs if prereq already depends on node (transitively).
  const forwardEdges = await loadEdges(node.roadmap_id)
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
  await execute('INSERT INTO roadmap_dependencies (id, node_id, depends_on_node_id, created_at) VALUES ($1, $2, $3, $4)', [id, nodeId, dependsOnNodeId, ts])
  await bumpRoadmapVersion(node.roadmap_id)

  return await queryOne('SELECT * FROM roadmap_dependencies WHERE id = $1', [id])
}

export async function removeDependency(userId, dependencyId) {
  const dep = await queryOne(`
    SELECT rd.* FROM roadmap_dependencies rd
    JOIN roadmap_nodes rn ON rn.id = rd.node_id
    JOIN roadmaps r ON r.id = rn.roadmap_id
    JOIN goals g ON g.id = r.goal_id
    WHERE rd.id = $1 AND g.user_id = $2
  `, [dependencyId, userId])
  if (!dep) return false

  const roadmapIdRow = await queryOne('SELECT roadmap_id FROM roadmap_nodes WHERE id = $1', [dep.node_id])
  const roadmapId = roadmapIdRow?.roadmap_id

  await execute('DELETE FROM roadmap_dependencies WHERE id = $1', [dependencyId])
  await bumpRoadmapVersion(roadmapId)
  return true
}
