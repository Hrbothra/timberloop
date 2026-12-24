/**
 * Stats routes — summary and per-day history for charts. Mounted at /api/stats.
 */
import { Router } from 'express'
import { queryOne, queryMany, clampInt } from '../databaseService.js'
import { getAccount } from '../services/accountView.js'
import { getRating } from '../services/rankedService.js'

export function statsRoutes(requireAuth, rateLimit) {
  const router = Router()

  router.get('/summary', requireAuth, rateLimit('general'), async (req, res) => {
    const acc = await getAccount(req.user.id)
    const sessions = await queryOne("SELECT COUNT(*) AS c, COALESCE(SUM(xp_awarded),0) AS xp, COALESCE(SUM(cosmetic_awarded),0) AS cosmetics FROM focus_sessions WHERE user_id = $1", [req.user.id])
    const completedRow = await queryOne("SELECT COUNT(*) AS c FROM focus_sessions WHERE user_id = $1 AND outcome = 'completed'", [req.user.id])
    const completed = completedRow ? completedRow.c : 0
    const treesRow = await queryOne('SELECT COUNT(*) AS c FROM trees WHERE user_id = $1', [req.user.id])
    const trees = treesRow ? treesRow.c : 0
    const treesAliveRow = await queryOne('SELECT COUNT(*) AS c FROM trees WHERE user_id = $1 AND alive = true', [req.user.id])
    const treesAlive = treesAliveRow ? treesAliveRow.c : 0
    const purchasesRow = await queryOne('SELECT COUNT(*) AS c FROM shop_purchases WHERE user_id = $1', [req.user.id])
    const purchases = purchasesRow ? purchasesRow.c : 0
    const rating = await getRating(req.user.id)

    // 30-day streak windows (UTC dates from completed sessions).
    const streakQuery = await queryMany("SELECT DATE(ended_at) AS d FROM focus_sessions WHERE user_id = $1 AND outcome = 'completed' AND ended_at IS NOT NULL GROUP BY DATE(ended_at)", [req.user.id])
    const days = new Set(streakQuery.map((r) => r.d))
    let currentStreak = 0
    const probe = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate()))
    while (days.has(probe.toISOString().slice(0, 10))) {
      currentStreak += 1
      probe.setUTCDate(probe.getUTCDate() - 1)
    }

    res.json({
      account: acc ? { xp: acc.xp, cosmeticCurrency: acc.cosmetic_currency, wither: acc.wither } : null,
      totals: {
        sessions: sessions.c,
        completed,
        xp: sessions.xp,
        cosmetics: sessions.cosmetics,
        trees,
        treesAlive,
        purchases,
      },
      currentStreak,
      rating,
      timezone: req.query.timezone || 'UTC',
    })
  })

  router.get('/daily', requireAuth, rateLimit('general'), async (req, res) => {
    const days = clampInt(req.query.days, 1, 365) || 30
    const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString()
    const rows = await queryMany(`
      SELECT DATE(ended_at) AS day,
             COUNT(*)                              AS sessions,
             SUM(CASE WHEN outcome = 'completed' THEN 1 ELSE 0 END) AS completed,
             COALESCE(SUM(xp_awarded), 0)          AS xp,
             COALESCE(SUM(CASE WHEN reward_eligible = true THEN active_focus_seconds ELSE 0 END), 0) AS focusMinutes
        FROM focus_sessions
       WHERE user_id = $1 AND ended_at IS NOT NULL AND ended_at >= $2
       GROUP BY DATE(ended_at)
       ORDER BY day ASC
    `, [req.user.id, cutoff])
    res.json({
      daily: rows.map((r) => ({
        day: r.day,
        sessions: Number(r.sessions) || 0,
        completed: Number(r.completed) || 0,
        xp: Number(r.xp) || 0,
        focusMinutes: Math.round((Number(r.focusMinutes) || 0) / 60),
      })),
      days,
    })
  })

  return router
}
