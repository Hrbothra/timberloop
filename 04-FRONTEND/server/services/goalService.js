import { execute, queryMany, queryOne } from '../databaseService.js'
import { randomUUID } from 'node:crypto'

const GOAL_STATUSES = new Set(['active', 'paused', 'completed', 'abandoned'])

// Goals always carry roadmap step counts so the list and detail views can show
// progress. Correlated subqueries work on both PostgreSQL and SQLite.
const GOAL_SELECT = `
  SELECT g.*,
    (SELECT COUNT(*) FROM roadmap_nodes rn JOIN roadmaps r ON r.id = rn.roadmap_id WHERE r.goal_id = g.id) AS node_count,
    (SELECT COUNT(*) FROM roadmap_nodes rn JOIN roadmaps r ON r.id = rn.roadmap_id WHERE r.goal_id = g.id AND rn.status = 'completed') AS completed_node_count
  FROM goals g
`

function withProgress(row) {
  if (!row) return null
  return {
    ...row,
    node_count: Number(row.node_count || 0),
    completed_node_count: Number(row.completed_node_count || 0),
  }
}

function now() {
  return new Date().toISOString()
}

export function validateGoalInput({ title, description, category, target_date, priority }) {
  const errors = []
  const t = typeof title === 'string' ? title.trim() : ''
  if (!t || t.length > 120) errors.push('title must be 1–120 characters')
  if (description !== undefined && description !== null) {
    if (typeof description !== 'string') errors.push('description must be text')
    else if (description.length > 2000) errors.push('description must be <= 2000 characters')
  }
  if (category !== undefined && category !== null) {
    if (typeof category !== 'string') errors.push('category must be text')
    else if (category.length > 40) errors.push('category must be <= 40 characters')
  }
  if (target_date !== undefined && target_date !== null && target_date !== '') {
    if (typeof target_date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(target_date)) {
      errors.push('target_date must be YYYY-MM-DD')
    }
  }
  if (priority !== undefined && priority !== null) {
    const p = Number(priority)
    if (!Number.isInteger(p) || p < 1 || p > 3) errors.push('priority must be 1, 2, or 3')
  }
  return errors
}

export async function createGoal(userId, { title, description, category, target_date, priority }) {
  const t = typeof title === 'string' ? title.trim() : ''
  const id = randomUUID()
  const ts = now()

  if (target_date) {
    const today = new Date().toISOString().slice(0, 10)
    if (target_date < today) {
      throw Object.assign(new Error('target_date must be today or in the future'), { code: 'validation' })
    }
  }

  await execute(`
    INSERT INTO goals (id, user_id, title, description, category, target_date, priority, created_at, updated_at)
    VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
  `, [
    id,
    userId,
    t,
    description ?? null,
    category ?? null,
    target_date ?? null,
    priority ?? 1,
    ts,
    ts,
  ])

  return getGoal(userId, id)
}

export async function listGoals(userId, { status, limit = 50, offset = 0 } = {}) {
  const lim = Math.min(Math.max(Number(limit) || 50, 1), 200)
  const off = Math.max(Number(offset) || 0, 0)

  if (status && !GOAL_STATUSES.has(status)) {
    throw Object.assign(new Error('invalid status'), { code: 'validation' })
  }

  let sql = `${GOAL_SELECT} WHERE g.user_id = $1`
  const params = [userId]
  let parameterIndex = 2
  if (status) {
    sql += ` AND status = $${parameterIndex}`
    params.push(status)
    parameterIndex += 1
  }
  sql += ` ORDER BY created_at DESC LIMIT $${parameterIndex} OFFSET $${parameterIndex + 1}`
  params.push(lim, off)

  const goals = (await queryMany(sql, params)).map(withProgress)
  const countSql = status
    ? 'SELECT COUNT(*) AS n FROM goals WHERE user_id = $1 AND status = $2'
    : 'SELECT COUNT(*) AS n FROM goals WHERE user_id = $1'
  const countParams = status ? [userId, status] : [userId]
  const total = Number((await queryOne(countSql, countParams))?.n || 0)

  return { goals, total }
}

export async function getGoal(userId, goalId) {
  return withProgress(await queryOne(`${GOAL_SELECT} WHERE g.id = $1 AND g.user_id = $2`, [goalId, userId]))
}

export async function updateGoal(userId, goalId, patch) {
  const goal = await getGoal(userId, goalId)
  if (!goal) return null

  // Status transition validation
  if (patch.status !== undefined) {
    if (!GOAL_STATUSES.has(patch.status)) {
      throw Object.assign(new Error('invalid status'), { code: 'validation' })
    }
    // 'completed' is only allowed if no roadmap nodes are incomplete
    if (patch.status === 'completed') {
      const roadmap = await queryOne('SELECT id FROM roadmaps WHERE goal_id = $1', [goalId])
      if (roadmap) {
        const incompleteCount = Number((await queryOne(
          `SELECT COUNT(*) AS n FROM roadmap_nodes WHERE roadmap_id = $1 AND status != 'completed'`,
          [roadmap.id],
        ))?.n || 0)
        if (incompleteCount > 0) {
          throw Object.assign(
            new Error(`Cannot complete goal: ${incompleteCount} roadmap node(s) are not completed`),
            { code: 'incomplete_nodes', count: incompleteCount }
          )
        }
      }
    }
  }

  const allowed = ['title', 'description', 'category', 'target_date', 'priority', 'status']
  const sets = []
  const values = []
  for (const k of allowed) {
    if (patch[k] !== undefined) {
      values.push(patch[k] === null ? null : patch[k])
      sets.push(`${k} = $${values.length}`)
    }
  }
  if (sets.length === 0) return goal

  values.push(now())
  sets.push(`updated_at = $${values.length}`)
  values.push(goalId)
  const goalIdPlaceholder = values.length
  values.push(userId)
  const userIdPlaceholder = values.length

  await execute(`UPDATE goals SET ${sets.join(', ')} WHERE id = $${goalIdPlaceholder} AND user_id = $${userIdPlaceholder}`, values)
  return getGoal(userId, goalId)
}

export async function deleteGoal(userId, goalId) {
  const goal = await getGoal(userId, goalId)
  if (!goal) return false
  await execute('DELETE FROM goals WHERE id = $1 AND user_id = $2', [goalId, userId])
  return true
}
