import { db } from '../databaseService.js'
import { randomUUID } from 'node:crypto'

const GOAL_STATUSES = new Set(['active', 'paused', 'completed', 'abandoned'])

function now() {
  return new Date().toISOString()
}

export function validateGoalInput({ title, description, category, target_date, priority }) {
  const errors = []
  const t = (title ?? '').trim()
  if (!t || t.length > 120) errors.push('title must be 1–120 characters')
  if (description !== undefined && description !== null && String(description).length > 2000)
    errors.push('description must be <= 2000 characters')
  if (category !== undefined && category !== null && String(category).length > 40)
    errors.push('category must be <= 40 characters')
  if (target_date !== undefined && target_date !== null && target_date !== '') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(target_date)) {
      errors.push('target_date must be YYYY-MM-DD')
    }
  }
  if (priority !== undefined && priority !== null) {
    const p = Number(priority)
    if (!Number.isInteger(p) || p < 1 || p > 3) errors.push('priority must be 1, 2, or 3')
  }
  return errors
}

export function createGoal(userId, { title, description, category, target_date, priority }) {
  const t = (title ?? '').trim()
  const id = randomUUID()
  const ts = now()

  if (target_date) {
    const today = new Date().toISOString().slice(0, 10)
    if (target_date < today) {
      throw Object.assign(new Error('target_date must be today or in the future'), { code: 'validation' })
    }
  }

  db.prepare(`
    INSERT INTO goals (id, user_id, title, description, category, target_date, priority, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `).run(
    id,
    userId,
    t,
    description ?? null,
    category ?? null,
    target_date ?? null,
    priority ?? 1,
    ts,
    ts
  )

  return db.prepare('SELECT * FROM goals WHERE id = ?').get(id)
}

export function listGoals(userId, { status, limit = 50, offset = 0 } = {}) {
  const lim = Math.min(Math.max(Number(limit) || 50, 1), 200)
  const off = Math.max(Number(offset) || 0, 0)

  if (status && !GOAL_STATUSES.has(status)) {
    throw Object.assign(new Error('invalid status'), { code: 'validation' })
  }

  let sql = 'SELECT * FROM goals WHERE user_id = ?'
  const params = [userId]
  if (status) {
    sql += ' AND status = ?'
    params.push(status)
  }
  sql += ' ORDER BY created_at DESC LIMIT ? OFFSET ?'
  params.push(lim, off)

  const goals = db.prepare(sql).all(...params)
  const countSql = status
    ? 'SELECT COUNT(*) AS n FROM goals WHERE user_id = ? AND status = ?'
    : 'SELECT COUNT(*) AS n FROM goals WHERE user_id = ?'
  const countParams = status ? [userId, status] : [userId]
  const total = db.prepare(countSql).get(...countParams).n

  return { goals, total }
}

export function getGoal(userId, goalId) {
  return db.prepare('SELECT * FROM goals WHERE id = ? AND user_id = ?').get(goalId, userId) ?? null
}

export function updateGoal(userId, goalId, patch) {
  const goal = getGoal(userId, goalId)
  if (!goal) return null

  // Status transition validation
  if (patch.status !== undefined) {
    if (!GOAL_STATUSES.has(patch.status)) {
      throw Object.assign(new Error('invalid status'), { code: 'validation' })
    }
    // 'completed' is only allowed if no roadmap nodes are incomplete
    if (patch.status === 'completed') {
      const roadmap = db.prepare('SELECT id FROM roadmaps WHERE goal_id = ?').get(goalId)
      if (roadmap) {
        const incompleteCount = db.prepare(
          `SELECT COUNT(*) AS n FROM roadmap_nodes WHERE roadmap_id = ? AND status != 'completed'`
        ).get(roadmap.id).n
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
      sets.push(`${k} = ?`)
      values.push(patch[k] === null ? null : patch[k])
    }
  }
  if (sets.length === 0) return goal

  sets.push('updated_at = ?')
  values.push(now())
  values.push(goalId, userId)

  db.prepare(`UPDATE goals SET ${sets.join(', ')} WHERE id = ? AND user_id = ?`).run(...values)
  return db.prepare('SELECT * FROM goals WHERE id = ?').get(goalId)
}

export function deleteGoal(userId, goalId) {
  const goal = getGoal(userId, goalId)
  if (!goal) return false
  db.prepare('DELETE FROM goals WHERE id = ? AND user_id = ?').run(goalId, userId)
  return true
}
