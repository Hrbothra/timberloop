/**
 * Ranked routes — leaderboard, practice self-reports, and server-verified
 * focus duels. Mounted at /api/ranked.
 *
 * A duel is settled only after the server finds a completed focus session
 * that fits the duel window and duration. Practice self-reports still earn
 * nothing.
 */
import { Router } from 'express'
import { queryOne, queryMany, withTransaction, clampInt } from '../databaseService.js'
import { schemas, validateBody } from '../services/validation.js'
import { invalidPayload } from '../services/http.js'
import { balancesOf } from '../services/accountView.js'
import { writeAudit, writeIntegrityEvent } from '../services/auditLog.js'
import { createDuelHub } from '../services/duelHub.js'
import { RANKED_RULES, ensureRating, getRating, settleVerifiedDuel } from '../services/rankedService.js'
import { cosmeticTitle } from '../../app/src/State/cosmetics.js'
import { randomUUID } from 'node:crypto'

const DUEL_MIN_DURATION = 5
const DUEL_MAX_DURATION = 60
const FULL_RATIO_TOLERANCE = 0.98
const DUEL_FINISH_GRACE_MS = 2 * 60 * 1000

function publicDuel(d) {
  return d
    ? {
        id: d.id,
        hostId: d.hostId,
        hostName: d.hostName,
        hostRating: d.hostRating,
        guestId: d.guestId,
        guestName: d.guestName,
        guestRating: d.guestRating,
        durationMinutes: d.durationMinutes,
        status: d.status,
        winnerId: d.winnerId,
        startedAt: d.startedAt,
        endsAt: d.endsAt,
        createdAt: d.createdAt,
        updatedAt: d.updatedAt,
      }
    : null
}

function hubErrorStatus(code) {
  if (code === 'not_found') return 404
  if (code === 'forbidden') return 403
  return 409
}

/**
 * Find a focus session that proves the user completed a fair duel run:
 * started inside the duel window, full outcome, at least the duel duration.
 */
async function findEligibleDuelSession(duel, userId, sessionId) {
  if (sessionId) {
    const row = await queryOne('SELECT * FROM focus_sessions WHERE id = $1 AND user_id = $2', [sessionId, userId])
    return row && isEligibleDuelSession(row, duel) ? row : null
  }
  const startedAtMs = new Date(duel.startedAt).getTime()
  const endsAtMs = new Date(duel.endsAt).getTime()
  const rows = await queryMany(
    `SELECT * FROM focus_sessions
      WHERE user_id = $1 AND status = 'completed' AND outcome = 'completed'
        AND ended_at IS NOT NULL AND ended_at <= $2
      ORDER BY ended_at DESC LIMIT 10`,
    [userId, new Date(endsAtMs + DUEL_FINISH_GRACE_MS).toISOString()],
  )
  return rows.find((row) => isEligibleDuelSession(row, duel, startedAtMs, endsAtMs)) || null
}

function isEligibleDuelSession(row, duel, startedAtMs = new Date(duel.startedAt).getTime(), endsAtMs = new Date(duel.endsAt).getTime()) {
  if (!row || row.status !== 'completed' || row.outcome !== 'completed') return false
  const startedMs = new Date(row.started_at).getTime()
  const endedMs = row.ended_at ? new Date(row.ended_at).getTime() : NaN
  if (!Number.isFinite(startedMs) || !Number.isFinite(endedMs)) return false
  if (startedMs < startedAtMs - 2000 || startedMs > endsAtMs) return false
  if (endedMs > endsAtMs + DUEL_FINISH_GRACE_MS) return false
  const requested = Number(row.requested_focus_seconds) || 0
  const active = Number(row.active_focus_seconds) || 0
  if (requested < duel.durationMinutes * 60) return false
  return active >= requested * FULL_RATIO_TOLERANCE
}

export function rankedRoutes(requireAuth, rateLimit, duelHub = createDuelHub()) {
  const router = Router()

  router.get('/leaderboard', requireAuth, rateLimit('general'), async (req, res) => {
    const limit = req.query.limit === undefined || req.query.limit === ''
      ? 50
      : clampInt(req.query.limit, 1, 100)
    const offset = clampInt(req.query.offset, 0, 100000)
    const by = req.query.orderBy === 'rating' ? 'rating' : 'xp'

    const totalRow = await queryOne('SELECT COUNT(*) AS c FROM accounts')
    const total = totalRow ? Number(totalRow.c) : 0
    const orderCol = by === 'rating'
      ? 'COALESCE(r.rating, 1000)'
      : 'a.xp'
    const rows = await queryMany(`
      SELECT a.user_id AS userId, u.username AS username, a.xp,
             a.equipped_cosmetic AS equippedCosmetic,
             COALESCE(r.rating, 1000) AS rating,
             COALESCE(r.wins, 0) AS wins, COALESCE(r.losses, 0) AS losses, COALESCE(r.draws, 0) AS draws
      FROM accounts a
      JOIN users u ON u.id = a.user_id
      LEFT JOIN ratings r ON r.user_id = a.user_id
      ORDER BY ${orderCol} DESC, a.updated_at ASC
      LIMIT $1 OFFSET $2
    `, [limit, offset])
    const myRatingRow = await queryOne('SELECT r.rating FROM ratings r WHERE r.user_id = $1', [req.user.id])
    res.json({
      leaderboard: rows.map((row) => ({ ...row, equippedTitle: cosmeticTitle(row.equippedCosmetic) })),
      myRating: myRatingRow ? myRatingRow.rating : 1000,
      totalPlayers: total,
      orderBy: by,
      page: { limit, offset },
    })
  })

  // Self-reported match: practice record only (no XP, no rating change).
  router.post('/match', requireAuth, rateLimit('ranked'), async (req, res) => {
    const parsed = validateBody(schemas.rankedMatch, req.body)
    if (!parsed.ok) return invalidPayload(res, parsed.errors)
    const outcome = String(parsed.value.outcome || '').toLowerCase()
    const opponentId = parsed.value.opponentId || null

    // Anti-cheat: cooldown + daily match cap
    const now = new Date().toISOString()
    const last = await queryOne('SELECT created_at FROM ranked_matches WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1', [req.user.id])
    if (last) {
      const elapsed = Date.now() - new Date(last.created_at).getTime()
      if (elapsed < RANKED_RULES.COOLDOWN_S * 1000) {
        return res.status(429).json({
          error: 'cooldown',
          message: `Please wait ${RANKED_RULES.COOLDOWN_S}s between ranked matches.`,
          retryAfterSec: Math.max(1, Math.ceil((RANKED_RULES.COOLDOWN_S * 1000 - elapsed) / 1000)),
        })
      }
    }
    const startOfUtcDay = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate()))
    const todayMatchesRow = await queryOne('SELECT COUNT(*) AS c FROM ranked_matches WHERE user_id = $1 AND created_at >= $2', [req.user.id, startOfUtcDay.toISOString()])
    const todayMatches = todayMatchesRow ? Number(todayMatchesRow.c) : 0
    if (todayMatches >= RANKED_RULES.DAILY_CAP) {
      return res.status(429).json({ error: 'daily_cap', message: 'Daily ranked match limit reached.' })
    }

    const outcomeStr = ['win', 'loss', 'draw'].includes(outcome) ? outcome : 'draw'
    if (outcomeStr !== outcome) {
      writeIntegrityEvent(req.user.id, null, 'invalid_outcome', { submitted: outcome })
    }

    // Self-reported outcomes are not verified matches.
    await ensureRating(req.user.id)
    const myRating = await getRating(req.user.id)
    const newRating = myRating
    const xpDelta = 0

    let matchId
    try {
      await withTransaction(async (client) => {
        matchId = randomUUID()
        await client.query(`
          INSERT INTO ranked_matches (id, user_id, opponent_id, outcome, xp_delta, created_at)
          VALUES ($1, $2, $3, $4, $5, $6)
        `, [matchId, req.user.id, opponentId, outcomeStr, xpDelta, now])
      })
    } catch (err) {
      console.error('[ranked/match] failed:', err)
      return res.status(500).json({ error: 'server_error', message: 'Could not record match.' })
    }

    const match = await queryOne('SELECT * FROM ranked_matches WHERE id = $1', [matchId])
    writeAudit(req.user.id, 'ranked.match', req, { matchId, outcome: outcomeStr, newRating, xpDelta, verified: false })
    res.status(201).json({
      match: {
        id: match.id,
        userId: match.user_id,
        opponentId: match.opponent_id,
        outcome: match.outcome,
        xpDelta: match.xp_delta,
        createdAt: match.created_at,
      },
      rating: { old: myRating, new: newRating },
      verified: false,
      note: 'Self-reported results do not change XP or rating.',
      balances: await balancesOf(req.user.id),
    })
  })

  // ── Verified focus duels ──────────────────────────────────────────────────
  router.get('/duels', requireAuth, rateLimit('general'), (_req, res) => {
    res.json({ duels: duelHub.list().map(publicDuel) })
  })

  router.post('/duels', requireAuth, rateLimit('ranked'), async (req, res) => {
    const raw = req.body?.durationMinutes
    const minutes = raw === undefined ? 25 : Number(raw)
    if (!Number.isInteger(minutes) || minutes < DUEL_MIN_DURATION || minutes > DUEL_MAX_DURATION) {
      return res.status(400).json({ error: 'invalid_payload', message: `durationMinutes must be ${DUEL_MIN_DURATION}-${DUEL_MAX_DURATION}.` })
    }
    const rating = await getRating(req.user.id)
    const duel = duelHub.createChallenge({
      userId: req.user.id,
      username: req.user.username || 'Player',
      rating,
      durationMinutes: minutes,
    })
    res.status(201).json({ duel: publicDuel(duel) })
  })

  router.post('/duels/:id/join', requireAuth, rateLimit('ranked'), async (req, res) => {
    const rating = await getRating(req.user.id)
    const result = duelHub.joinChallenge({
      duelId: req.params.id,
      userId: req.user.id,
      username: req.user.username || 'Player',
      rating,
    })
    if (result.error) return res.status(hubErrorStatus(result.error)).json({ error: result.error, message: result.message })
    res.json({ duel: publicDuel(result.duel) })
  })

  router.post('/duels/:id/cancel', requireAuth, rateLimit('ranked'), (req, res) => {
    const result = duelHub.cancelChallenge({ duelId: req.params.id, userId: req.user.id })
    if (result.error) return res.status(hubErrorStatus(result.error)).json({ error: result.error, message: result.message })
    res.json({ duel: publicDuel(result.duel) })
  })

  async function completeDuel(req, res) {
    const duel = duelHub.get(req.params.id)
    if (!duel) return res.status(404).json({ error: 'not_found', message: 'Duel room not found.' })
    if (duel.hostId !== req.user.id && duel.guestId !== req.user.id) {
      return res.status(403).json({ error: 'forbidden', message: 'You are not a participant in this duel.' })
    }
    if (duel.status === 'settled') {
      return res.status(200).json({ duel: publicDuel(duel), alreadySettled: true, verified: true })
    }
    if (duel.status !== 'active') {
      return res.status(409).json({ error: 'not_active', message: 'Duel is not active.' })
    }

    const sessionId = typeof req.body?.sessionId === 'string' ? req.body.sessionId.trim() : null
    const session = await findEligibleDuelSession(duel, req.user.id, sessionId)
    if (!session) {
      return res.status(409).json({
        error: 'session_not_eligible',
        message: `No completed ${duel.durationMinutes}-minute focus session was found inside this duel window. Finish a full focus session during the duel, then submit again.`,
      })
    }

    const finished = duelHub.finishParticipant({ duelId: duel.id, userId: req.user.id })
    if (finished.error) return res.status(hubErrorStatus(finished.error)).json({ error: finished.error, message: finished.message })
    if (finished.alreadySettled) {
      return res.status(200).json({ duel: publicDuel(finished.duel), alreadySettled: true, verified: true })
    }

    const settlement = await settleVerifiedDuel({
      duelId: duel.id,
      winnerId: req.user.id,
      loserId: finished.opponentId,
    })
    if (settlement.alreadySettled) {
      return res.status(200).json({ duel: publicDuel(finished.duel), alreadySettled: true, verified: true })
    }

    writeAudit(req.user.id, 'ranked.duel_verified', req, {
      duelId: duel.id, outcome: 'win', xpDelta: settlement.winner.xpDelta, rating: settlement.winner.ratingNew,
    })
    res.json({
      verified: true,
      duel: publicDuel(finished.duel),
      outcome: 'win',
      sessionId: session.id,
      xpDelta: settlement.winner.xpDelta,
      rating: { old: settlement.winner.ratingOld, new: settlement.winner.ratingNew },
      opponent: {
        userId: settlement.loser.userId,
        rating: { old: settlement.loser.ratingOld, new: settlement.loser.ratingNew },
        xpDelta: settlement.loser.xpDelta,
      },
      balances: await balancesOf(req.user.id),
    })
  }

  async function abandonDuel(req, res) {
    const duel = duelHub.get(req.params.id)
    if (!duel) return res.status(404).json({ error: 'not_found', message: 'Duel room not found.' })
    const finished = duelHub.finishParticipant({ duelId: duel.id, userId: req.user.id, abandoned: true })
    if (finished.error) return res.status(hubErrorStatus(finished.error)).json({ error: finished.error, message: finished.message })
    if (finished.alreadySettled) {
      return res.status(200).json({ duel: publicDuel(finished.duel), alreadySettled: true, verified: true })
    }

    const settlement = await settleVerifiedDuel({
      duelId: duel.id,
      winnerId: finished.opponentId,
      loserId: req.user.id,
    })
    if (settlement.alreadySettled) {
      return res.status(200).json({ duel: publicDuel(finished.duel), alreadySettled: true, verified: true })
    }

    writeAudit(req.user.id, 'ranked.duel_abandoned', req, { duelId: duel.id, xpDelta: settlement.loser.xpDelta })
    res.json({
      verified: true,
      duel: publicDuel(finished.duel),
      outcome: 'loss',
      xpDelta: settlement.loser.xpDelta,
      rating: { old: settlement.loser.ratingOld, new: settlement.loser.ratingNew },
      balances: await balancesOf(req.user.id),
    })
  }

  router.post('/duels/:id/complete', requireAuth, rateLimit('ranked'), async (req, res, next) => {
    try { await completeDuel(req, res) } catch (err) { next(err) }
  })
  router.post('/duels/:id/abandon', requireAuth, rateLimit('ranked'), async (req, res, next) => {
    try { await abandonDuel(req, res) } catch (err) { next(err) }
  })

  return router
}
