/**
 * Admin API — overview metrics, user management and recent activity.
 * Every route requires an authenticated user with role = 'admin'.
 */
import { Router } from 'express'
import { randomUUID } from 'node:crypto'
import { queryOne, queryMany, execute, getDbStats } from '../databaseService.js'
import { rateLimiterStatus } from '../security.js'
import { monitoringSnapshot } from '../services/monitoring.js'

const ROLES = new Set(['user', 'admin'])
const clampInt = (v, min, max, fallback) => {
  const n = Number.parseInt(v, 10)
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : fallback
}
const userRow = (u) => ({
  id: u.id,
  email: u.email,
  username: u.username,
  role: u.role || 'user',
  verified: !!u.email_verified_at,
  createdAt: u.created_at,
  xp: u.xp || 0,
  cosmetics: u.cosmetics || 0,
  sessions: u.sessions || 0,
  completedSessions: u.completed_sessions || 0,
  focusMinutes: Math.round((u.focus_seconds || 0) / 60),
  trees: u.trees || 0,
  goals: u.goals || 0,
  lastSessionAt: u.last_session_at || null,
})

export function adminRoutes(requireAuth, rateLimit) {
  const router = Router()
  const requireAdmin = (req, res, next) => {
    if ((req.user?.role || 'user') !== 'admin') {
      return res.status(403).json({ error: 'forbidden', message: 'Admin access required.' })
    }
    next()
  }
  router.use(requireAuth, rateLimit('general'), requireAdmin)

  router.get('/overview', async (_req, res, next) => {
    try {
      const totals = await queryOne(`
        SELECT
          (SELECT COUNT(*) FROM users) AS users,
          (SELECT COUNT(*) FROM users WHERE role = 'admin') AS admins,
          (SELECT COUNT(*) FROM focus_sessions) AS sessions,
          (SELECT COUNT(*) FROM focus_sessions WHERE outcome = 'completed') AS completed_sessions,
          (SELECT COALESCE(SUM(active_focus_seconds), 0) FROM focus_sessions WHERE outcome = 'completed') AS focus_seconds,
          (SELECT COUNT(*) FROM focus_sessions WHERE status IN ('running', 'paused')) AS active_sessions,
          (SELECT COUNT(*) FROM trees) AS trees,
          (SELECT COUNT(*) FROM goals) AS goals,
          (SELECT COUNT(*) FROM roadmaps) AS roadmaps,
          (SELECT COUNT(*) FROM roadmap_nodes) AS roadmap_nodes,
          (SELECT COUNT(*) FROM roadmap_nodes WHERE status = 'completed') AS roadmap_nodes_done,
          (SELECT COUNT(*) FROM chat_messages) AS messages,
          (SELECT COUNT(*) FROM shop_purchases) AS purchases
      `)
      const since = new Date(Date.now() - 6 * 86400000).toISOString()
      const rows = await queryMany(`
        SELECT substr(COALESCE(ended_at, started_at), 1, 10) AS day,
               COUNT(*) AS sessions,
               COALESCE(SUM(active_focus_seconds), 0) AS seconds
        FROM focus_sessions
        WHERE outcome = 'completed' AND COALESCE(ended_at, started_at) >= $1
        GROUP BY substr(COALESCE(ended_at, started_at), 1, 10)
        ORDER BY day ASC
      `, [since])
      const byDay = new Map(rows.map((r) => [r.day, r]))
      const daily = Array.from({ length: 7 }, (_, i) => {
        const d = new Date(Date.now() - (6 - i) * 86400000).toISOString().slice(0, 10)
        const row = byDay.get(d)
        return { day: d, sessions: row?.sessions || 0, minutes: Math.round((row?.seconds || 0) / 60) }
      })
      const topUsers = await queryMany(`
        SELECT u.id, u.email, u.username, u.role, COALESCE(a.xp, 0) AS xp,
               (SELECT COUNT(*) FROM focus_sessions fs WHERE fs.user_id = u.id AND fs.outcome = 'completed') AS sessions
        FROM users u LEFT JOIN accounts a ON a.user_id = u.id
        ORDER BY xp DESC, u.created_at ASC LIMIT 5
      `)
      const events = await queryMany(`
        SELECT e.id, e.user_id, e.event_type, e.meta, e.created_at, u.email
        FROM audit_events e LEFT JOIN users u ON u.id = e.user_id
        ORDER BY e.created_at DESC LIMIT 10
      `)
      return res.json({
        totals: {
          users: totals.users,
          admins: totals.admins,
          sessions: totals.sessions,
          completedSessions: totals.completed_sessions,
          focusMinutes: Math.round((totals.focus_seconds || 0) / 60),
          activeSessions: totals.active_sessions,
          trees: totals.trees,
          goals: totals.goals,
          roadmaps: totals.roadmaps,
          roadmapNodes: totals.roadmap_nodes,
          roadmapNodesDone: totals.roadmap_nodes_done,
          messages: totals.messages,
          purchases: totals.purchases,
        },
        daily,
        topUsers: topUsers.map((u) => ({ id: u.id, email: u.email, username: u.username, role: u.role || 'user', xp: u.xp, sessions: u.sessions })),
        recentEvents: events,
      })
    } catch (err) {
      next(err)
    }
  })

  router.get('/users', async (req, res, next) => {
    try {
      const search = String(req.query.search || '').trim().toLowerCase().slice(0, 80)
      const pattern = `%${search}%`
      const limit = clampInt(req.query.limit, 1, 100, 25)
      const offset = clampInt(req.query.offset, 0, 100000, 0)
      const rows = await queryMany(`
        SELECT u.id, u.email, u.username, u.role, u.created_at, u.email_verified_at,
               COALESCE(a.xp, 0) AS xp, COALESCE(a.cosmetic_currency, 0) AS cosmetics,
               (SELECT COUNT(*) FROM focus_sessions fs WHERE fs.user_id = u.id) AS sessions,
               (SELECT COUNT(*) FROM focus_sessions fs WHERE fs.user_id = u.id AND fs.outcome = 'completed') AS completed_sessions,
               (SELECT COALESCE(SUM(fs.active_focus_seconds), 0) FROM focus_sessions fs WHERE fs.user_id = u.id AND fs.outcome = 'completed') AS focus_seconds,
               (SELECT COUNT(*) FROM trees t WHERE t.user_id = u.id) AS trees,
               (SELECT COUNT(*) FROM goals g WHERE g.user_id = u.id) AS goals,
               (SELECT MAX(fs.ended_at) FROM focus_sessions fs WHERE fs.user_id = u.id) AS last_session_at
        FROM users u LEFT JOIN accounts a ON a.user_id = u.id
        WHERE $1 = '' OR u.email LIKE $2 OR u.username LIKE $3
        ORDER BY u.created_at DESC LIMIT $4 OFFSET $5
      `, [search, pattern, pattern, limit, offset])
      const totalRow = await queryOne(`
        SELECT COUNT(*) AS c FROM users u
        WHERE $1 = '' OR u.email LIKE $2 OR u.username LIKE $3
      `, [search, pattern, pattern])
      return res.json({ users: rows.map(userRow), total: totalRow?.c || 0, limit, offset })
    } catch (err) {
      next(err)
    }
  })

  router.patch('/users/:id', async (req, res, next) => {
    try {
      const role = String(req.body?.role || '').trim()
      if (!ROLES.has(role)) return res.status(400).json({ error: 'validation', message: 'role must be "user" or "admin".' })
      const target = await queryOne('SELECT id, email, role FROM users WHERE id = $1', [req.params.id])
      if (!target) return res.status(404).json({ error: 'not_found', message: 'User not found.' })
      if (target.id === req.user.id) {
        return res.status(400).json({ error: 'self_role_change', message: 'You cannot change your own role.' })
      }
      if (target.role === 'admin' && role === 'user') {
        const admins = await queryOne("SELECT COUNT(*) AS c FROM users WHERE role = 'admin'")
        if ((admins?.c || 0) <= 1) return res.status(409).json({ error: 'last_admin', message: 'At least one admin must remain.' })
      }
      const now = new Date().toISOString()
      await execute('UPDATE users SET role = $1, updated_at = $2 WHERE id = $3', [role, now, target.id])
      await execute(
        'INSERT INTO audit_events (id, user_id, event_type, ip, meta, created_at) VALUES ($1, $2, $3, $4, $5, $6)',
        [randomUUID(), req.user.id, 'admin.role_change', req.ip || null, JSON.stringify({ targetId: target.id, from: target.role, to: role }), now],
      )
      return res.json({ user: { id: target.id, email: target.email, role } })
    } catch (err) {
      next(err)
    }
  })

  // Operational monitoring for admins: process counters, rate-limit store
  // status and database stats. No external monitoring service is required.
  router.get('/system', async (_req, res, next) => {
    try {
      const db = await getDbStats()
      return res.json({
        ...monitoringSnapshot(),
        rateLimit: rateLimiterStatus(),
        db,
      })
    } catch (err) {
      next(err)
    }
  })

  router.get('/activity', async (req, res, next) => {
    try {
      const limit = clampInt(req.query.limit, 1, 100, 20)
      const sessions = await queryMany(`
        SELECT fs.id, fs.user_id, fs.mode, fs.intent, fs.outcome, fs.status,
               fs.active_focus_seconds, fs.requested_focus_seconds,
               fs.xp_awarded, fs.started_at, fs.ended_at, u.email
        FROM focus_sessions fs JOIN users u ON u.id = fs.user_id
        ORDER BY fs.started_at DESC LIMIT $1
      `, [limit])
      const events = await queryMany(`
        SELECT e.id, e.user_id, e.event_type, e.meta, e.created_at, u.email
        FROM audit_events e LEFT JOIN users u ON u.id = e.user_id
        ORDER BY e.created_at DESC LIMIT $1
      `, [limit])
      return res.json({
        sessions: sessions.map((s) => ({
          id: s.id,
          userId: s.user_id,
          email: s.email,
          mode: s.mode,
          intent: s.intent || null,
          outcome: s.outcome,
          status: s.status,
          activeMinutes: Math.round((s.active_focus_seconds || 0) / 60),
          requestedMinutes: Math.round((s.requested_focus_seconds || 0) / 60),
          xpAwarded: s.xp_awarded || 0,
          startedAt: s.started_at,
          endedAt: s.ended_at,
        })),
        events,
      })
    } catch (err) {
      next(err)
    }
  })

  return router
}
