/**
 * scheduler.js — background maintenance worker for the Timberloop server.
 *
 * Self-contained (no external cron). Runs a handful of periodic, idempotent
 * jobs on an interval. Safe to run alongside the request handlers:
 *   - Expire stale "running" focus sessions that were never completed (recovery).
 *   - Reap expired auth sessions that are past their TTL.
 *   - Prune old auth (brute-force) attempt records past 15-min retention.
 *   - Prune old integrity/audit noise (keep last N days).
 *   - Log a periodic uptime/health beat for observability.
 */

import { db, DB_PATH } from './db.js'

const MINUTE = 60_000
const DAY = 24 * 60 * MINUTE

export function startScheduler(opts = {}) {
  const {
    intervalMs = opts.intervalMs ?? 5 * MINUTE,
    sessionTimeoutMs = 4 * 60 * MINUTE, // a "running" session older than this is stale
    authRetentionMs = 15 * MINUTE,
    auditRetentionDays = 30,
    integrityRetentionDays = 30,
  } = opts

  const run = () => {
    const started = Date.now()
    try {
      runJobs({ sessionTimeoutMs, authRetentionMs, auditRetentionDays, integrityRetentionDays })
    } catch (err) {
      // never let a maintenance failure take the server down
      console.error(`[scheduler] job run failed: ${err?.message || err}`)
    }
    console.log(`[scheduler] jobs done in ${Date.now() - started}ms`)
  }

  // First run shortly after boot, then on the interval.
  const timer = setTimeout(() => {
    run()
    setInterval(run, intervalMs)
  }, 15_000)

  // Allow graceful teardown in tests (exported handle).
  return {
    stop() {
      clearTimeout(timer)
    },
    runNow: run,
  }
}

function runJobs({ sessionTimeoutMs, authRetentionMs, auditRetentionDays, integrityRetentionDays }) {
  const now = new Date()

  // 1) Recover stale "running" focus sessions -> mark failed with a reason.
  const staleBefore = new Date(now.getTime() - sessionTimeoutMs).toISOString()
  const stale = db.prepare(`
    SELECT id FROM focus_sessions
    WHERE status = 'running' AND started_at < ?
  `).all(staleBefore)
  if (stale.length) {
    const mark = db.prepare(`
      UPDATE focus_sessions
      SET status = 'failed', outcome = 'failed', failure_reason = 'auto-failed (stale)',
          ended_at = ?, updated_at = ?
      WHERE id = ? AND status = 'running'
    `)
    const ts = now.toISOString()
    for (const s of stale) mark.run(ts, ts, s.id)
    console.log(`[scheduler] auto-failed ${stale.length} stale session(s)`)
  }

  // 2) Reap expired auth sessions.
  const expiredBefore = now.toISOString()
  const reaped = db.prepare(`SELECT COUNT(*) AS c FROM sessions WHERE expires_at < ?`).get(expiredBefore).c
  db.prepare(`DELETE FROM sessions WHERE expires_at < ?`).run(expiredBefore)
  if (reaped) console.log(`[scheduler] reaped ${reaped} expired session(s)`)

  // 3) Prune expired brute-force attempt records.
  const authCutoff = new Date(now.getTime() - authRetentionMs).toISOString()
  db.prepare(`DELETE FROM auth_attempts WHERE created_at < ?`).run(authCutoff)

  // 4) Prune old audit + integrity events (retention).
  const auditCutoff = new Date(now.getTime() - auditRetentionDays * DAY).toISOString()
  const integrityCutoff = new Date(now.getTime() - integrityRetentionDays * DAY).toISOString()
  db.prepare(`DELETE FROM audit_events WHERE created_at < ?`).run(auditCutoff)
  db.prepare(`DELETE FROM integrity_events WHERE created_at < ?`).run(integrityCutoff)

  // 5) Health/metadata beat.
  const counts = {
    users: db.prepare(`SELECT COUNT(*) AS c FROM users`).get().c,
    runningSessions: db.prepare(`SELECT COUNT(*) AS c FROM focus_sessions WHERE status = 'running'`).get().c,
  }
  console.log(`[scheduler] beat: users=${counts.users} runningSessions=${counts.runningSessions} db=${DB_PATH}`)
}