/**
 * Seeds a local audit account with a valid session cookie, plus a goal and a
 * small roadmap, directly into the SQLite dev database.
 *
 * Why: registration/login require a reCAPTCHA token, which headless Playwright
 * cannot obtain. This touches only local dev data (server/data/focusforge.db),
 * never application code or production data.
 *
 * Usage (from 04-FRONTEND): node audit/seed-auth.mjs
 * Prints JSON: { token, email, goalId }
 */
import crypto from 'node:crypto'
import { db } from '../server/db.js'

const EMAIL = process.env.AUDIT_EMAIL || 'audit.user@timberloop.test'
const USERNAME = 'Audit User'

export function seed() {
  const now = new Date().toISOString()
  const expires = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString()

  let user = db.prepare('SELECT * FROM users WHERE email = ?').get(EMAIL)
  if (!user) {
    const userId = crypto.randomUUID()
    db.prepare(
      'INSERT INTO users (id, email, password_hash, username, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    ).run(userId, EMAIL, 'audit-seeded-no-login', USERNAME, now, now)
    db.prepare(
      `INSERT INTO accounts (id, user_id, email, username, xp, cosmetic_currency, wither, created_at, updated_at)
       VALUES (?, ?, ?, ?, 120, 40, 0, ?, ?)`,
    ).run(crypto.randomUUID(), userId, EMAIL, USERNAME, now, now)
    user = db.prepare('SELECT * FROM users WHERE id = ?').get(userId)
  }

  // Fresh session for this run; revoke older ones so the cookie is unambiguous.
  db.prepare('UPDATE sessions SET revoked_at = ? WHERE user_id = ? AND revoked_at IS NULL').run(now, user.id)
  const token = crypto.randomBytes(32).toString('hex')
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex')
  db.prepare(
    'INSERT INTO sessions (id, user_id, token_hash, created_at, expires_at) VALUES (?, ?, ?, ?, ?)',
  ).run(crypto.randomUUID(), user.id, tokenHash, now, expires)

  // Goal + roadmap (read-only convenience for the /roadmap route screenshot).
  let goal = db.prepare('SELECT * FROM goals WHERE user_id = ? ORDER BY created_at ASC LIMIT 1').get(user.id)
  if (!goal) {
    const goalId = crypto.randomUUID()
    db.prepare(
      `INSERT INTO goals (id, user_id, title, description, category, target_date, priority, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)`,
    ).run(
      goalId,
      user.id,
      'Audit baseline goal',
      'Goal created by the automated audit harness to exercise the roadmap route.',
      'learning',
      new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10),
      2,
      now,
      now,
    )
    goal = db.prepare('SELECT * FROM goals WHERE id = ?').get(goalId)
  }

  let roadmap = db.prepare('SELECT * FROM roadmaps WHERE goal_id = ?').get(goal.id)
  if (!roadmap) {
    const roadmapId = crypto.randomUUID()
    db.prepare('INSERT INTO roadmaps (id, goal_id, version, created_at, updated_at) VALUES (?, ?, 1, ?, ?)').run(
      roadmapId, goal.id, now, now,
    )
    const insertNode = db.prepare(
      `INSERT INTO roadmap_nodes (id, roadmap_id, parent_id, title, description, sort_order, status, estimated_effort_minutes, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    const rootId = crypto.randomUUID()
    insertNode.run(rootId, roadmapId, null, 'Set up a daily study routine', 'Pick a fixed time and a distraction-free place.', 0, 'in_progress', 60, now, now)
    insertNode.run(crypto.randomUUID(), roadmapId, rootId, 'Choose the first topic', 'Start with the highest-value topic for the exam.', 1, 'not_started', 45, now, now)
    insertNode.run(crypto.randomUUID(), roadmapId, rootId, 'Schedule two focus sessions', 'Plan two 25-minute sessions this week.', 2, 'not_started', 50, now, now)
    roadmap = db.prepare('SELECT * FROM roadmaps WHERE id = ?').get(roadmapId)
  }

  return { token, email: EMAIL, goalId: goal.id, roadmapId: roadmap.id }
}

import { pathToFileURL } from 'node:url'

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(JSON.stringify(seed()))
}
