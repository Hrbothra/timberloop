/**
 * auditLog.js — append-only audit and focus-integrity event helpers.
 * Both writes are best-effort: a logging failure must never break a request.
 */
import { randomUUID } from 'node:crypto'
import { execute } from '../databaseService.js'
import { log } from '../security.js'

function requestIp(req) {
  return req ? (req.ip || req.socket?.remoteAddress || null) : null
}

/** Append a sensitive-action record to audit_events. */
export function writeAudit(userId, eventType, req, meta = {}) {
  try {
    execute(
      'INSERT INTO audit_events (id, user_id, event_type, ip, meta, created_at) VALUES ($1, $2, $3, $4, $5, $6)',
      [randomUUID(), userId || null, eventType, requestIp(req), JSON.stringify(meta), new Date().toISOString()],
    )
  } catch (err) {
    log('warn', 'audit.write_failed', { message: err?.message })
  }
}

/** Append an anti-cheat / integrity event to integrity_events. */
export function writeIntegrityEvent(userId, sessionId, eventType, detail = {}) {
  try {
    execute(
      'INSERT INTO integrity_events (id, user_id, session_id, event_type, detail, created_at) VALUES ($1, $2, $3, $4, $5, $6)',
      [randomUUID(), userId || null, sessionId || null, eventType, JSON.stringify(detail), new Date().toISOString()],
    )
  } catch (err) {
    log('warn', 'integrity.write_failed', { message: err?.message })
  }
}
