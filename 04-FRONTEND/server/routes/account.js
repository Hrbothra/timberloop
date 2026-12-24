/**
 * Account routes — profile read, full data export, and account deletion.
 * Mounted at /api. Deletion and export are scoped to the session user only.
 */
import { Router } from 'express'
import { queryOne, queryMany, withTransaction } from '../databaseService.js'
import { publicUser, publicAccount, getAccount } from '../services/accountView.js'
import { writeAudit } from '../services/auditLog.js'
import { safeJsonArr } from '../services/http.js'
import { log } from '../security.js'

// Every user-owned table, children first. Audit/integrity rows are removed
// with the account so no personal identifiers remain after deletion.
const DELETE_ORDER = [
  'DELETE FROM trees WHERE user_id = $1',
  'DELETE FROM focus_sessions WHERE user_id = $1',
  'DELETE FROM ranked_matches WHERE user_id = $1',
  'DELETE FROM ratings WHERE user_id = $1',
  'DELETE FROM shop_purchases WHERE user_id = $1',
  'DELETE FROM cosmetic_purchases WHERE user_id = $1',
  'DELETE FROM chat_conversations WHERE user_id = $1',
  `DELETE FROM roadmap_dependencies WHERE node_id IN (
     SELECT rn.id FROM roadmap_nodes rn JOIN roadmaps r ON r.id = rn.roadmap_id
     JOIN goals g ON g.id = r.goal_id WHERE g.user_id = $1)`,
  `DELETE FROM milestones WHERE roadmap_id IN (
     SELECT r.id FROM roadmaps r JOIN goals g ON g.id = r.goal_id WHERE g.user_id = $1)`,
  `DELETE FROM roadmap_nodes WHERE roadmap_id IN (
     SELECT r.id FROM roadmaps r JOIN goals g ON g.id = r.goal_id WHERE g.user_id = $1)`,
  `DELETE FROM roadmaps WHERE goal_id IN (SELECT id FROM goals WHERE user_id = $1)`,
  'DELETE FROM goals WHERE user_id = $1',
  'DELETE FROM monk_mode_configs WHERE user_id = $1',
  'DELETE FROM offline_sync_logs WHERE user_id = $1',
  'DELETE FROM phone_otps WHERE user_id = $1',
  'DELETE FROM user_mfa WHERE user_id = $1',
  'DELETE FROM auth_tokens WHERE user_id = $1',
  'DELETE FROM sessions WHERE user_id = $1',
  'DELETE FROM audit_events WHERE user_id = $1',
  'DELETE FROM integrity_events WHERE user_id = $1',
  'DELETE FROM auth_attempts WHERE email = (SELECT email FROM users WHERE id = $1)',
  'DELETE FROM accounts WHERE user_id = $1',
  'DELETE FROM users WHERE id = $1',
]

export function accountRoutes(requireAuth, rateLimit) {
  const router = Router()

  router.get('/user/me', requireAuth, async (req, res) => {
    res.json({ user: publicUser(req.user), account: publicAccount(await getAccount(req.user.id)) })
  })

  // Download every stored record for the signed-in user as one JSON bundle.
  router.get('/account/export', requireAuth, rateLimit('general'), async (req, res) => {
    const userId = req.user.id
    const [
      account, sessions, trees, shopPurchases, cosmeticPurchases, goals, roadmaps,
      roadmapNodes, roadmapDependencies, rankedMatches, rating, conversations,
      messages, monkMode, auditEvents, integrityEvents,
    ] = await Promise.all([
      getAccount(userId),
      queryMany('SELECT * FROM focus_sessions WHERE user_id = $1 ORDER BY started_at DESC', [userId]),
      queryMany('SELECT * FROM trees WHERE user_id = $1 ORDER BY planted_at ASC', [userId]),
      queryMany('SELECT * FROM shop_purchases WHERE user_id = $1 ORDER BY created_at DESC', [userId]),
      queryMany('SELECT * FROM cosmetic_purchases WHERE user_id = $1 ORDER BY created_at DESC', [userId]),
      queryMany('SELECT * FROM goals WHERE user_id = $1 ORDER BY created_at DESC', [userId]),
      queryMany('SELECT r.* FROM roadmaps r JOIN goals g ON g.id = r.goal_id WHERE g.user_id = $1', [userId]),
      queryMany('SELECT rn.* FROM roadmap_nodes rn JOIN roadmaps r ON r.id = rn.roadmap_id JOIN goals g ON g.id = r.goal_id WHERE g.user_id = $1', [userId]),
      queryMany('SELECT rd.* FROM roadmap_dependencies rd JOIN roadmap_nodes rn ON rn.id = rd.node_id JOIN roadmaps r ON r.id = rn.roadmap_id JOIN goals g ON g.id = r.goal_id WHERE g.user_id = $1', [userId]),
      queryMany('SELECT * FROM ranked_matches WHERE user_id = $1 ORDER BY created_at DESC', [userId]),
      queryOne('SELECT * FROM ratings WHERE user_id = $1', [userId]),
      queryMany('SELECT * FROM chat_conversations WHERE user_id = $1 ORDER BY created_at DESC', [userId]),
      queryMany('SELECT * FROM chat_messages WHERE user_id = $1 ORDER BY created_at ASC', [userId]),
      queryOne('SELECT * FROM monk_mode_configs WHERE user_id = $1', [userId]),
      queryMany('SELECT event_type, ip, meta, created_at FROM audit_events WHERE user_id = $1 ORDER BY created_at DESC', [userId]),
      queryMany('SELECT event_type, detail, created_at FROM integrity_events WHERE user_id = $1 ORDER BY created_at DESC', [userId]),
    ])

    writeAudit(userId, 'account.export', req, {})
    res.setHeader('Cache-Control', 'no-store')
    res.json({
      exportedAt: new Date().toISOString(),
      format: 'timberloop-export-v1',
      user: publicUser(req.user),
      account: publicAccount(account),
      focusSessions: sessions,
      trees,
      shopPurchases,
      cosmeticPurchases,
      goals,
      roadmaps: roadmaps.map((r) => ({
        ...r,
        nodes: roadmapNodes.filter((n) => n.roadmap_id === r.id),
        dependencies: roadmapDependencies.filter((d) => roadmapNodes.some((n) => n.id === d.node_id && n.roadmap_id === r.id)),
      })),
      rankedMatches,
      rating: rating || { rating: 1000 },
      chat: {
        conversations,
        messages,
      },
      monkMode: monkMode
        ? { enabled: !!monkMode.enabled, blockedDomains: safeJsonArr(monkMode.blocked_domains), updatedAt: monkMode.updated_at }
        : null,
      auditEvents,
      integrityEvents,
    })
  })

  // Permanently delete the signed-in account and all its data.
  router.delete('/account', requireAuth, rateLimit('general'), async (req, res, next) => {
    try {
      if (String(req.body?.confirm || '').trim().toUpperCase() !== 'DELETE') {
        return res.status(400).json({ error: 'confirmation_required', message: 'Send { "confirm": "DELETE" } to delete the account.' })
      }
      if ((req.user.role || 'user') === 'admin') {
        const admins = await queryOne("SELECT COUNT(*) AS c FROM users WHERE role = 'admin'")
        if (Number(admins?.c || 0) <= 1) {
          return res.status(409).json({ error: 'last_admin', message: 'The last admin account cannot be deleted.' })
        }
      }
      const userId = req.user.id
      await withTransaction(async (client) => {
        for (const statement of DELETE_ORDER) {
          await client.query(statement, [userId])
        }
      })
      const isProd = process.env.NODE_ENV === 'production'
      res.clearCookie('ff_session', { httpOnly: true, sameSite: 'lax', path: '/', secure: isProd })
      res.clearCookie('timberloop-csrf', { sameSite: 'lax', path: '/', secure: isProd })
      log('info', 'account.deleted', { userId })
      res.json({ deleted: true })
    } catch (err) {
      next(err)
    }
  })

  return router
}
