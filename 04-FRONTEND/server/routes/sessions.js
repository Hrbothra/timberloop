/**
 * Session routes — start, resume, read, complete and fail focus sessions.
 * Mounted at /api/session. Rewards are computed on the server; client claims
 * are capped by wall-clock time.
 */
import { Router } from 'express'
import { randomUUID } from 'node:crypto'
import { queryOne, execute, withTransaction, clampInt, IS_POSTGRES } from '../databaseService.js'
import { schemas, validateBody } from '../services/validation.js'
import { invalidPayload, wrap } from '../services/http.js'
import { writeAudit, writeIntegrityEvent } from '../services/auditLog.js'

// Reward contract (matches State/domain.js rewardEligibilityFor).
const DAILY_XP_CAP = 300
const FULL_XP = 30
const PARTIAL_XP = 15
const FULL_COSMETICS = 10
const MIN_PARTIAL_SECONDS = 8 * 60 // 8 minutes
// A session that reached the end of its timer but lost a couple of ticks to
// browser throttling still counts as full (matches State/domain.js).
const FULL_RATIO_TOLERANCE = 0.98
const VALID_OUTCOMES = new Set(['completed', 'failed', 'partial'])

export function serializeSession(s) {
  return s
    ? {
        id: s.id,
        userId: s.user_id,
        mode: s.mode,
        status: s.status,
        outcome: s.outcome,
        failureReason: s.failure_reason,
        startedAt: s.started_at,
        endedAt: s.ended_at,
        activeFocusSeconds: s.active_focus_seconds,
        requestedFocusSeconds: s.requested_focus_seconds,
        intent: s.intent || null,
        rewardEligible: !!s.reward_eligible,
        xpAwarded: s.xp_awarded,
        cosmeticAwarded: s.cosmetic_awarded,
      }
    : null
}

export function sessionRoutes(requireAuth, rateLimit) {
  const router = Router()

  function validateSessionCompletion(req, res, next) {
    const { id, outcome, xp, cosmetics, activeSeconds } = req.body
    if (!id || typeof id !== 'string' || id.length > 64) return res.status(400).json({ error: 'invalid_payload', message: 'Missing or invalid session id' })
    if (outcome !== undefined && !VALID_OUTCOMES.has(outcome)) return res.status(400).json({ error: 'invalid_payload', message: 'Invalid outcome' })
    if (xp !== undefined && (typeof xp !== 'number' || !Number.isFinite(xp) || xp < 0)) return res.status(400).json({ error: 'invalid_payload', message: 'Invalid xp' })
    if (cosmetics !== undefined && (typeof cosmetics !== 'number' || !Number.isFinite(cosmetics) || cosmetics < 0)) return res.status(400).json({ error: 'invalid_payload', message: 'Invalid cosmetics' })
    if (activeSeconds !== undefined && (typeof activeSeconds !== 'number' || !Number.isFinite(activeSeconds) || activeSeconds < 0)) return res.status(400).json({ error: 'invalid_payload', message: 'Invalid activeSeconds' })
    next()
  }

  async function dailyXpEarned(userId) {
    // Return cached daily XP from accounts table (O(1) instead of O(n) per call)
    const account = await queryOne('SELECT daily_xp FROM accounts WHERE user_id = $1', [userId])
    return account ? account.daily_xp : 0
  }

  // Session recovery + single-session reads (frontend contract).
  // Registered before '/:id' so "active" is not treated as an id.
  router.get('/active', requireAuth, async (req, res) => {
    const s = await queryOne(`
      SELECT * FROM focus_sessions
      WHERE user_id = $1 AND status IN ('running', 'paused')
      ORDER BY started_at DESC LIMIT 1
    `, [req.user.id])
    if (!s) return res.json({ session: null, secondsRemaining: 0 })

    const elapsed = Math.floor((Date.now() - new Date(s.started_at).getTime()) / 1000)
    const secondsRemaining = Math.max(0, (s.requested_focus_seconds || 0) - elapsed)
    res.json({ session: serializeSession(s), secondsRemaining })
  })

  router.get('/:id', requireAuth, async (req, res) => {
    const id = typeof req.params.id === 'string' ? req.params.id.trim() : ''
    if (!id || id.length > 64) return res.status(400).json({ error: 'invalid_session_id', message: 'A valid session id is required.' })
    const s = await queryOne('SELECT * FROM focus_sessions WHERE id = $1 AND user_id = $2', [id, req.user.id])
    if (!s) return res.status(404).json({ error: 'not_found', message: 'Session not found.' })
    res.json({ session: serializeSession(s) })
  })

  router.post('/start', requireAuth, async (req, res) => {
    const parsed = validateBody(schemas.sessionStart, req.body)
    if (!parsed.ok) return invalidPayload(res, parsed.errors)
    const requestedSeconds = parsed.value.durationMinutes * 60
    const mode = parsed.value.mode || 'pomodoro'
    const intent = parsed.value.intent || null
    const now = new Date().toISOString()
    const sessionId = randomUUID()
    await execute(`
      INSERT INTO focus_sessions (id, user_id, started_at, last_active_at, requested_focus_seconds, status, mode, intent)
      VALUES ($1, $2, $3, $3, $4, 'running', $5, $6)
    `, [sessionId, req.user.id, now, requestedSeconds, mode, intent])
    const session = await queryOne('SELECT * FROM focus_sessions WHERE id = $1', [sessionId])
    res.status(201).json({ session: serializeSession(session) })
  })

  router.post('/complete', requireAuth, rateLimit('general'), validateSessionCompletion, wrap(async (req, res) => {
    // Validate before binding: `undefined`/objects as an id used to throw a raw
    // SQLite binding error (which, in an async route, crashed the process).
    const sessionId = typeof req.body.id === 'string' ? req.body.id.trim() : ''
    if (!sessionId || sessionId.length > 64) {
      return res.status(400).json({ error: 'invalid_session_id', message: 'A valid session id is required.' })
    }
    if (IS_POSTGRES) {
      const result = await completeWithTransaction(req, sessionId)
      if (result.kind === 'not_found') return res.status(404).json({ error: 'not_found', message: 'Session not found.' })
      if (result.kind === 'invalid_state') return res.status(409).json({ error: 'invalid_session_state', message: 'Only a running or paused session can be completed.' })
      return res.json({ session: serializeSession(result.session), rewards: result.rewards })
    }

    const s = await queryOne('SELECT * FROM focus_sessions WHERE id = $1 AND user_id = $2', [sessionId, req.user.id])
    if (!s) return res.status(404).json({ error: 'not_found', message: 'Session not found.' })
    if (s.status === 'completed') return res.json({ session: serializeSession(s), rewards: { xp: s.xp_awarded, cosmeticCurrency: s.cosmetic_awarded } })

    // Anti-cheat: trust the smaller of {client-claimed, wall-clock + grace}.
    const clientActive = clampInt(req.body.activeFocusSeconds ?? 0, 0, Infinity)
    const elapsedMs = Date.now() - new Date(s.started_at).getTime()
    const wallClockCap = Math.max(0, Math.floor(elapsedMs / 1000))
    const activeSeconds = Math.min(clientActive, wallClockCap + 5)
    if (clientActive > wallClockCap + 5) {
      writeIntegrityEvent(req.user.id, s.id, 'implausible_active_seconds', {
        claimed: clientActive,
        wallClockCap: wallClockCap + 5,
      })
    }

    const requested = s.requested_focus_seconds
    const ratio = activeSeconds / Math.max(1, requested)

    let xp = 0
    let cosmetics = 0
    let outcome = 'partial'
    if (ratio >= FULL_RATIO_TOLERANCE) {
      xp = FULL_XP; cosmetics = FULL_COSMETICS; outcome = 'completed'
    } else if (activeSeconds >= MIN_PARTIAL_SECONDS) {
      xp = PARTIAL_XP; outcome = 'partial'
    } else {
      outcome = 'completed' // still legitimately finished the timer
    }

    const now = new Date().toISOString()
    await execute(`
      UPDATE focus_sessions
      SET status = 'completed', outcome = $1, active_focus_seconds = $2, xp_awarded = $3, cosmetic_awarded = $4,
          reward_eligible = $5, ended_at = $6, updated_at = $7
      WHERE id = $8
    `, [outcome, activeSeconds, xp, cosmetics, xp > 0, now, now, s.id])

    // Award to the account balance, capped by a daily XP ceiling.
    const dailyXp = await dailyXpEarned(req.user.id)
    if (xp > 0 && dailyXp + xp > DAILY_XP_CAP) {
      const allowed = Math.max(0, DAILY_XP_CAP - dailyXp)
      writeIntegrityEvent(req.user.id, s.id, 'daily_xp_cap_hit', { earned: dailyXp, requested: xp, allowed })
      xp = allowed
    }
    if (xp > 0 || cosmetics > 0) {
      await execute('UPDATE accounts SET xp = xp + $1, cosmetic_currency = cosmetic_currency + $2, daily_xp = daily_xp + $3, updated_at = $4 WHERE user_id = $5',
        [xp, cosmetics, xp, now, req.user.id])
      writeAudit(req.user.id, 'session.complete', req, { sessionId: s.id, xp, cosmetics })
    }

    const final = await queryOne('SELECT * FROM focus_sessions WHERE id = $1', [s.id])
    res.json({ session: serializeSession(final), rewards: { xp, cosmeticCurrency: cosmetics } })
  }))

  async function completeWithTransaction(req, sessionId) {
    const clientActiveInput = clampInt(req.body.activeFocusSeconds ?? 0, 0, Infinity)
    return await withTransaction(async (client) => {
      const locked = await client.query('SELECT * FROM focus_sessions WHERE id = $1 AND user_id = $2 FOR UPDATE', [sessionId, req.user.id])
      const session = locked.rows?.[0]
      if (!session) return { kind: 'not_found' }
      if (session.status === 'completed') {
        return { kind: 'completed', session, rewards: { xp: session.xp_awarded, cosmeticCurrency: session.cosmetic_awarded } }
      }
      if (!['running', 'paused'].includes(session.status)) return { kind: 'invalid_state' }

      const elapsedMs = Date.now() - new Date(session.started_at).getTime()
      const wallClockCap = Math.max(0, Math.floor(elapsedMs / 1000))
      const activeSeconds = Math.min(clientActiveInput, wallClockCap + 5)
      const now = new Date().toISOString()
      const requested = session.requested_focus_seconds
      const ratio = activeSeconds / Math.max(1, requested)
      let xp = 0
      let cosmetics = 0
      let outcome = 'partial'
      if (ratio >= FULL_RATIO_TOLERANCE) {
        xp = FULL_XP
        cosmetics = FULL_COSMETICS
        outcome = 'completed'
      } else if (activeSeconds >= MIN_PARTIAL_SECONDS) {
        xp = PARTIAL_XP
      } else {
        outcome = 'completed'
      }

      if (clientActiveInput > wallClockCap + 5) {
        await client.query(
          'INSERT INTO integrity_events (id, user_id, session_id, event_type, detail, created_at) VALUES ($1, $2, $3, $4, $5, $6)',
          [randomUUID(), req.user.id, session.id, 'implausible_active_seconds', JSON.stringify({ claimed: clientActiveInput, wallClockCap: wallClockCap + 5 }), now],
        )
      }

      const accountResult = await client.query('SELECT daily_xp FROM accounts WHERE user_id = $1 FOR UPDATE', [req.user.id])
      const accountRow = accountResult.rows?.[0]
      if (!accountRow) throw new Error('Account not found for session completion')
      const dailyXp = Number(accountRow.daily_xp) || 0
      if (xp > 0 && dailyXp + xp > DAILY_XP_CAP) {
        const requestedXp = xp
        xp = Math.max(0, DAILY_XP_CAP - dailyXp)
        await client.query(
          'INSERT INTO integrity_events (id, user_id, session_id, event_type, detail, created_at) VALUES ($1, $2, $3, $4, $5, $6)',
          [randomUUID(), req.user.id, session.id, 'daily_xp_cap_hit', JSON.stringify({ earned: dailyXp, requested: requestedXp, allowed: xp }), now],
        )
      }

      const updatedSession = await client.query(`
        UPDATE focus_sessions
        SET status='completed', outcome=$1, active_focus_seconds=$2, xp_awarded=$3, cosmetic_awarded=$4,
            reward_eligible=$5, ended_at=$6, updated_at=$6
        WHERE id=$7 AND user_id=$8 AND status IN ('running', 'paused')
        RETURNING *
      `, [outcome, activeSeconds, xp, cosmetics, xp > 0, now, session.id, req.user.id])
      if (updatedSession.rowCount !== 1) throw new Error('Session state changed during completion')

      if (xp > 0 || cosmetics > 0) {
        await client.query(
          'UPDATE accounts SET xp=xp+$1, cosmetic_currency=cosmetic_currency+$2, daily_xp=daily_xp+$1, updated_at=$3 WHERE user_id=$4',
          [xp, cosmetics, now, req.user.id],
        )
        await client.query(
          'INSERT INTO audit_events (id, user_id, event_type, ip, meta, created_at) VALUES ($1, $2, $3, $4, $5, $6)',
          [randomUUID(), req.user.id, 'session.complete', req.ip || req.socket?.remoteAddress || null, JSON.stringify({ sessionId: session.id, xp, cosmetics }), now],
        )
      }

      return {
        kind: 'completed',
        session: updatedSession.rows?.[0],
        rewards: { xp, cosmeticCurrency: cosmetics },
      }
    })
  }

  router.post('/fail', requireAuth, rateLimit('general'), wrap(async (req, res) => {
    const id = req.body?.id
    if (typeof id !== 'string' || !id.trim() || id.length > 64) {
      return res.status(400).json({ error: 'invalid_session_id', message: 'A valid session id is required.' })
    }
    const s = await queryOne('SELECT * FROM focus_sessions WHERE id = $1 AND user_id = $2', [id, req.user.id])
    if (!s) return res.status(404).json({ error: 'not_found', message: 'Session not found.' })
    if (s.status === 'failed') return res.json({ session: serializeSession(s), rewards: { xp: 0, cosmeticCurrency: 0 } })

    const activeSeconds = clampInt(req.body.activeFocusSeconds ?? s.active_focus_seconds, 0, Infinity)
    const reason = String(req.body.reason || 'abandoned').slice(0, 200)
    const now = new Date().toISOString()
    await execute(`
      UPDATE focus_sessions SET status = 'failed', outcome = 'failed', failure_reason = $1,
        active_focus_seconds = $2, xp_awarded = 0, cosmetic_awarded = 0, reward_eligible = false,
        ended_at = $3, updated_at = $3 WHERE id = $4
    `, [reason, activeSeconds, now, s.id])

    const final = await queryOne('SELECT * FROM focus_sessions WHERE id = $1', [s.id])
    res.json({ session: serializeSession(final), rewards: { xp: 0, cosmeticCurrency: 0 } })
  }))

  return router
}
