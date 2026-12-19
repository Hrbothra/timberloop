import { queryMany } from '../databaseService.js'

const MAX_GOALS = 5
const PRIORITY_LABEL = { 3: 'high', 2: 'medium', 1: 'low' }

function daysUntil(dateStr) {
  if (!dateStr) return null
  const target = new Date(`${dateStr}T00:00:00`)
  if (Number.isNaN(target.getTime())) return null
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  return Math.round((target.getTime() - today.getTime()) / 86400000)
}

/**
 * Build the compact goal context the AI coach can use: active/paused goals,
 * roadmap progress, and the next unfinished step. SQL stays portable so the
 * SQLite (CI journey) and PostgreSQL (production) stores return the same shape.
 */
export async function buildCoachContext(userId) {
  const rows = await queryMany(`
    SELECT g.id, g.title, g.category, g.priority, g.status, g.target_date,
      (SELECT COUNT(*) FROM roadmap_nodes rn JOIN roadmaps r ON r.id = rn.roadmap_id WHERE r.goal_id = g.id) AS node_count,
      (SELECT COUNT(*) FROM roadmap_nodes rn JOIN roadmaps r ON r.id = rn.roadmap_id WHERE r.goal_id = g.id AND rn.status = 'completed') AS completed_node_count
    FROM goals g
    WHERE g.user_id = $1 AND g.status IN ('active', 'paused')
    ORDER BY g.priority DESC, CASE WHEN g.target_date IS NULL THEN 1 ELSE 0 END, g.target_date ASC, g.updated_at DESC
    LIMIT $2
  `, [userId, MAX_GOALS])

  if (rows.length === 0) return []

  const steps = await queryMany(`
    SELECT g.id AS goal_id, rn.id, rn.title, rn.status
    FROM goals g
    JOIN roadmaps r ON r.goal_id = g.id
    JOIN roadmap_nodes rn ON rn.roadmap_id = r.id
    WHERE g.user_id = $1 AND g.status IN ('active', 'paused') AND rn.status <> 'completed'
    ORDER BY rn.sort_order ASC, rn.created_at ASC
  `, [userId])

  const nextByGoal = new Map()
  for (const step of steps) {
    if (!nextByGoal.has(step.goal_id)) {
      nextByGoal.set(step.goal_id, { id: step.id, title: step.title, status: step.status })
    }
  }

  return rows.map((row) => {
    const totalSteps = Number(row.node_count || 0)
    const completedSteps = Number(row.completed_node_count || 0)
    return {
      id: row.id,
      title: row.title,
      category: row.category || null,
      priority: Number(row.priority) || 1,
      status: row.status,
      targetDate: row.target_date || null,
      daysLeft: daysUntil(row.target_date),
      totalSteps,
      completedSteps,
      progressPct: totalSteps === 0 ? 0 : Math.round((completedSteps / totalSteps) * 100),
      nextStep: nextByGoal.get(row.id) || null,
    }
  })
}

/** Render goal context as plain text for the model's system message. */
export function formatCoachContext(goals) {
  if (!Array.isArray(goals) || goals.length === 0) return ''
  const lines = goals
    .filter((goal) => goal && goal.title)
    .map((goal) => {
      const priority = PRIORITY_LABEL[goal.priority] || 'low'
      const total = Number(goal.totalSteps || 0)
      const done = Number(goal.completedSteps || 0)
      let line = `- "${goal.title}" [${priority} priority, ${goal.progressPct || 0}% complete`
      line += total > 0 ? `, ${done} of ${total} roadmap steps done` : ', no roadmap steps yet'
      if (goal.daysLeft != null) {
        line += goal.daysLeft < 0
          ? `, ${Math.abs(goal.daysLeft)} day(s) overdue`
          : goal.daysLeft === 0
            ? ', due today'
            : `, due in ${goal.daysLeft} day(s)`
      }
      line += ']'
      if (goal.nextStep?.title) line += ` Next step: "${goal.nextStep.title}".`
      return line
    })
  if (lines.length === 0) return ''
  return ['The user\'s active goals (use them for concrete next steps when relevant):', ...lines].join('\n')
}
