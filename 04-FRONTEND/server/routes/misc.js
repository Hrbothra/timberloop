/**
 * Misc routes — webcam mock check, offline sync replay log, monk mode and the
 * user's own audit trail. Mounted at /api.
 */
import { Router } from 'express'
import { randomUUID } from 'node:crypto'
import { queryOne, queryMany, execute } from '../databaseService.js'
import { schemas, validateBody } from '../services/validation.js'
import { invalidPayload, safeJsonArr } from '../services/http.js'
import { writeAudit, writeIntegrityEvent } from '../services/auditLog.js'

/**
 * Mock focus-confidence scoring for /api/webcam/verify.
 * No real ML model is wired. This derives a plausible, deterministic score
 * from frame size so the endpoint returns its documented contract.
 */
export function computeFocusConfidence(frameBase64) {
  if (typeof frameBase64 !== 'string' || frameBase64.length === 0) return 0
  const decodedBytes = (frameBase64.length * 3) / 4
  // Larger sampled frames -> slightly higher confidence, capped below the
  // focused threshold most of the time; bounded to [0.5, 0.95].
  const sizeSignal = Math.min(1, decodedBytes / (200 * 1024))
  return Math.round((0.5 + sizeSignal * 0.45) * 100) / 100
}

export function miscRoutes(requireAuth, rateLimit, jsonBig) {
  const router = Router()

  // The 2mb parser is applied ONLY here (frames), never globally.
  router.post('/webcam/verify', requireAuth, rateLimit('webcam'), jsonBig, (req, res) => {
    let frame = null
    const b64 = req.body?.frame
    if (typeof b64 === 'string' && b64.length > 0) {
      // Accept either pure base64 or a data:image URL; strip the header.
      const dataUrl = b64.match(/^data:image\/(?:jpeg|png|webp);base64,([\s\S]+)$/i)
      frame = dataUrl ? dataUrl[1] : b64.includes(',') ? '' : b64
    }

    // Hardening: reject empty/oversized/clearly-invalid frames up front.
    const validBase64 = typeof frame === 'string' && frame.length % 4 === 0 && Buffer.from(frame, 'base64').toString('base64') === frame
    const DECODED = validBase64 ? Buffer.from(frame, 'base64').byteLength : 0
    if (!frame || DECODED < 500) {
      return res.status(400).json({ error: 'invalid_frame', message: 'No usable frame provided.' })
    }
    if (DECODED > 1_500_000) {
      writeIntegrityEvent(req.user.id, null, 'oversized_frame', { bytes: frame.length })
      return res.status(413).json({ error: 'payload_too_large', message: 'Frame too large.' })
    }

    const confidence = computeFocusConfidence(frame)
    const isFocused = confidence >= 0.8

    res.json({
      focusConfidence: confidence,
      isFocused,
      model: null, // set by real ML; null = not yet wired
      frameReceived: true,
      note: 'Mock focus-confidence scoring (real ML model not wired yet).',
    })
  })

  // Offline sync (idempotency-keyed replay).
  router.post('/sync/offline-session', requireAuth, rateLimit('general'), async (req, res) => {
    const parsed = validateBody(schemas.offlineSession, req.body)
    if (!parsed.ok) return invalidPayload(res, parsed.errors)
    const idempotencyKey = parsed.value.idempotencyKey
    const payload = parsed.value.payload ?? {}
    const clientSessionId = parsed.value.clientSessionId || null
    const scopedKey = `${req.user.id}:${idempotencyKey}`

    const existing = await queryOne('SELECT * FROM offline_sync_logs WHERE idempotency_key = $1', [scopedKey])
    if (existing) {
      // Idempotent: repeat of a previously-acked write returns the stored result.
      return res.json({
        status: 'duplicate',
        id: existing.id,
        payload: existing.response_payload ? JSON.parse(existing.response_payload) : null,
      })
    }

    const logId = randomUUID()
    const now = new Date().toISOString()
    await execute("INSERT INTO offline_sync_logs (id, user_id, idempotency_key, client_session_id, status, payload, response_payload, created_at) VALUES ($1, $2, $3, $4, 'accepted', $5, $6, $7)",
      [logId, req.user.id, scopedKey, clientSessionId, JSON.stringify(payload), JSON.stringify({ accepted: true }), now])

    res.status(201).json({ status: 'accepted', id: logId, payload: { accepted: true } })
  })

  // Monk Mode configuration.
  router.get('/monk-mode/config', requireAuth, async (req, res) => {
    const row = await queryOne('SELECT enabled, blocked_domains, focus_session_id, updated_at FROM monk_mode_configs WHERE user_id = $1', [req.user.id])
    res.json({
      config: row
        ? {
            enabled: !!row.enabled,
            blockedDomains: safeJsonArr(row.blocked_domains),
            focusSessionId: row.focus_session_id || null,
            updatedAt: row.updated_at,
          }
        : { enabled: false, blockedDomains: [], focusSessionId: null, updatedAt: null },
    })
  })

  router.put('/monk-mode/config', requireAuth, rateLimit('general'), async (req, res) => {
    const parsed = validateBody(schemas.monkMode, req.body)
    if (!parsed.ok) return invalidPayload(res, parsed.errors)
    const enabled = parsed.value.enabled
    const domains = parsed.value.blockedDomains
      .map((d) => d.trim().toLowerCase())
      .filter((d) => /^[a-z0-9.-]+\.[a-z]{2,}$/.test(d))
      .slice(0, 100)
    const focusSessionId = parsed.value.focusSessionId || null

    const now = new Date().toISOString()
    await execute(`
      INSERT INTO monk_mode_configs (user_id, enabled, blocked_domains, focus_session_id, created_at, updated_at)
      VALUES ($1, $2, $3, $4, $5, $6)
      ON CONFLICT(user_id) DO UPDATE SET enabled = excluded.enabled, blocked_domains = excluded.blocked_domains,
        focus_session_id = excluded.focus_session_id, updated_at = excluded.updated_at
    `, [req.user.id, enabled, JSON.stringify(domains), focusSessionId, now, now])

    writeAudit(req.user.id, 'monk_mode.config', req, { enabled, blockedCount: domains.length })
    res.json({
      config: { enabled, blockedDomains: domains, focusSessionId, updatedAt: now },
    })
  })

  // Enforcement endpoint meant for a future browser extension/desktop helper.
  router.get('/monk-mode/enforce', requireAuth, async (req, res) => {
    const row = await queryOne('SELECT enabled, blocked_domains, focus_session_id FROM monk_mode_configs WHERE user_id = $1 AND enabled = true', [req.user.id])
    if (!row) return res.json({ enforcing: false, blockedDomains: [] })
    const session = row.focus_session_id
      ? await queryOne('SELECT status FROM focus_sessions WHERE id = $1 AND user_id = $2', [row.focus_session_id, req.user.id])
      : null
    const active = !session || session.status === 'running'
    res.json({ enforcing: active, blockedDomains: active ? safeJsonArr(row.blocked_domains) : [] })
  })

  // Self-audit trail: a user can read their own audit events.
  router.get('/audit/trail', requireAuth, rateLimit('general'), async (req, res) => {
    const events = await queryMany('SELECT event_type, ip, meta, created_at FROM audit_events WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100', [req.user.id])
    res.json({ events })
  })

  return router
}
