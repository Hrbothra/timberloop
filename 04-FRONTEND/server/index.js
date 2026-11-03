// Load environment variables from .env file
import { config } from 'dotenv';
config();

// Import the PostgreSQL database service
import { query, queryOne, queryMany, execute, withTransaction, clampInt, DB_PATH, IS_POSTGRES } from './databaseService.js'

import express from 'express'
import cors from 'cors'
import bodyParser from 'body-parser'
import cookie from 'cookie'
import bcrypt from 'bcryptjs'
import { randomUUID, createHash, randomInt } from 'node:crypto'

import { migrate } from './migrate.js'
import { retrieveKnowledge, retrieverAvailable, getRetrieverMetrics } from './retriever.js'
import { SPECIES } from '../State/species.js'
import { goalRoutes } from './routes/goals.js'
import { roadmapRoutes } from './routes/roadmaps.js'

import {
  requestLogger,
  securityHeaders,
  rateLimit,
  resetRateLimit,
  csrfProtect,
  setCsrfCookie,
  CSRF_COOKIE,
  log,
} from './security.js'

// Validate required environment variables
function validateEnv() {
  const required = [
    'PORT',
    'DB_HOST',
    'DB_PORT',
    'DB_NAME',
    'DB_USER',
    'DB_PASS',
    'JWT_SECRET',
  ]

  const missing = required.filter(key => !process.env[key])

  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}. ` +
      'Please check your .env file or environment configuration.'
    )
  }

  // Validate JWT secret is strong enough in production
  if (process.env.NODE_ENV === 'production' &&
      process.env.JWT_SECRET.length < 32) {
    throw new Error(
      'JWT_SECRET must be at least 32 characters in production environment'
    )
  }
}

// Validate environment on startup
validateEnv()

const PORT = Number(process.env.PORT || 3001)
// Default to the Vite dev origins so same-machine development works without
// any extra configuration (the previous default, :5199, was never served).
const CORS_ORIGINS = (process.env.FF_CORS || 'http://localhost:5173,http://127.0.0.1:5173').split(',').map((s) => s.trim())
const IS_PROD = process.env.NODE_ENV === 'production'

// Reward-farming guardrails.
const DAILY_XP_CAP = 300        // max XP a single account can earn per UTC day
const RANKED_MATCH_COOLDOWN_S = 30   // min seconds between match recordings
const RANKED_MATCH_DAILY_CAP = 20    // max matches recorded per day

// CSRF is enforced on mutating requests; disable via env for dev automation.
const CSRF_ENABLED = process.env.FF_CSRF !== 'off'

// ── Reward contract (matches State/domain.js rewardEligibilityFor) ────────
const FULL_XP = 30
const PARTIAL_XP = 15
const FULL_COSMETICS = 10
const MIN_PARTIAL_SECONDS = 8 * 60 // 8 minutes
// A session that reached the end of its timer but lost a couple of ticks to
// browser throttling still counts as full (matches State/domain.js).
const FULL_RATIO_TOLERANCE = 0.98

// ── Species catalog (source of truth: State/species.js) ───────────────────
const SPECIES_BY_ID = new Map(SPECIES.map((s) => [s.id, s]))
const SHOP_CATALOG = SPECIES.map((s) => ({
  id: s.id,
  name: s.name,
  speciesId: s.id,
  cost: s.unlockCost,
  currency: 'xp',
  rarity: s.rarity,
  description: s.blurb,
  alreadyOwned: s.unlockCost === 0,
}))

// ── Token hashing (token is only ever compared; hash at rest) ─────────────
const hashFor = (token) => createHash('sha256').update(token).digest('hex')
const tokenTTLMs = 1000 * 60 * 60 * 24 * 7 // 7 days

// ── Real-model integration (OpenAI-compatible /v1 chat completions) ───────
// Provider boundary: NEMOTRON_* vars take precedence; OMNIROUTE_* remains a
// supported alias so existing deployments keep working. All generation goes
// through completeChat() below — the single seam for model calls.
const PROVIDER_NAME = 'nemotron' // informational only; any OpenAI-compatible server works
const OMNIROUTE_KEY = process.env.NEMOTRON_API_KEY || process.env.OMNIROUTE_API_KEY || ''
const OMNIROUTE_BASE = (process.env.NEMOTRON_BASE_URL || process.env.OMNIROUTE_BASE_URL || '').replace(/\/+$/, '')
const OMNIROUTE_MODEL = process.env.NEMOTRON_MODEL || process.env.OMNIROUTE_MODEL || 'auto'
const modelConfigured = Boolean(OMNIROUTE_KEY && OMNIROUTE_BASE)

const COACH_SYSTEM = [
  'You are the Timberloop coaching assistant — a warm, practical productivity mentor.',
  'Help the user focus, plan, avoid procrastination and stay consistent.',
  'Answer from the knowledge context provided when it is relevant; otherwise use your own judgement.',
  'Keep answers concise (aim for 2–6 short sentences unless the user asks for detail).',
  'Never invent citations, links, or products. If you draw on the context, you may mention the topic name.',
  'Format with plain text and occasional short bullet lists. No markdown headers or emoji.',
].join('\n')

/**
 * Call the OpenAI-compatible chat-completions endpoint with a built message
 * list. Returns the assistant text, or null on any failure (so callers fall
 * back to the local retriever honestly).
 */
async function completeChat(messages) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), 30000)
  try {
    const res = await fetch(`${OMNIROUTE_BASE}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${OMNIROUTE_KEY}`,
      },
      body: JSON.stringify({
        model: OMNIROUTE_MODEL,
        messages,
        temperature: 0.7,
        max_tokens: 500,
        stream: false,
      }),
      signal: controller.signal,
    })
    if (!res.ok) {
      console.error(`[chat] model HTTP ${res.status}: ${(await res.text()).slice(0, 300)}`)
      return null
    }
    const data = await res.json()
    const text = data?.choices?.[0]?.message?.content
    return typeof text === 'string' && text.trim() ? text.trim() : null
  } catch (err) {
    console.error('[chat] model request failed:', err?.message || err)
    return null
  } finally {
    clearTimeout(timer)
  }
}

// ── Helpers ────────────────────────────────────────────────────────────────
function publicUser(user) {
  return user
    ? { id: user.id, email: user.email, username: user.username, createdAt: user.created_at }
    : null
}

function publicAccount(account) {
  return account
    ? {
        id: account.id,
        userId: account.user_id,
        email: account.email,
        username: account.username,
        xp: account.xp,
        cosmeticCurrency: account.cosmetic_currency,
        wither: account.wither,
        createdAt: account.created_at,
      }
    : null
}

function publicTree(row) {
  return row
    ? {
        id: row.id,
        sessionId: row.session_id,
        speciesId: row.species_id,
        stage: row.stage,
        position: [row.position_x, row.position_y, row.position_z],
        rotationY: row.rotation_y,
        scale: row.scale,
        seed: row.seed,
        alive: !!row.alive,
        focusMinutes: row.focus_minutes,
        plantedAt: row.planted_at,
      }
    : null
}

// ── App + global security middleware ─────────────────────────────────────
const app = express()
app.set('trust proxy', 1)
app.disable('x-powered-by')
app.use(cors({ origin: CORS_ORIGINS, credentials: true }))
app.use(requestLogger)
app.use(securityHeaders)
app.use((req, res, next) => {
  // Parse cookies into req.cookies (used by CSRF + auth).
  req.cookies = cookie.parse(req.headers.cookie || '')
  next()
})
app.use(rateLimit('general'))

// Per-route rate limiting for disproportionately expensive operations
app.post('/api/forest', rateLimit('shop'), validateShopPayload, async (req, res, next) => next())
app.post('/api/ranked', rateLimit('ranked'), async (req, res, next) => next())
app.post('/api/chat', rateLimit('chat'), async (req, res, next) => next())
app.post('/api/shop', rateLimit('shop'), validateShopPayload, async (req, res, next) => next())

// Per-route / per-method body size control: the 30mb webcam carrier applies
// ONLY to its own route; everything else stays small (DoS mitigation).
const jsonBig = bodyParser.json({ limit: '30mb' })
const jsonSmall = bodyParser.json({ limit: '100kb' })

// ── Request body content validation ────────────────────────────────────────
const VALID_OUTCOMES = new Set(['completed', 'failed', 'partial'])

function validateShopPayload(req, res, next) {
  const { itemId, itemName, cost, currency } = req.body
  if (!itemId || typeof itemId !== 'string' || itemId.length > 64) return res.status(400).json({ error: 'invalid_payload', message: 'Missing or invalid itemId' })
  if (!itemName || typeof itemName !== 'string' || itemName.length > 100) return res.status(400).json({ error: 'invalid_payload', message: 'Missing or invalid itemName' })
  if (cost !== undefined && (typeof cost !== 'number' || !Number.isFinite(cost) || cost < 0)) return res.status(400).json({ error: 'invalid_payload', message: 'Invalid cost' })
  if (currency !== undefined && (typeof currency !== 'string' || currency.length > 16)) return res.status(400).json({ error: 'invalid_payload', message: 'Invalid currency' })
  next()
}
function validateSessionCompletion(req, res, next) {
  const { id, outcome, xp, cosmetics, activeSeconds } = req.body
  if (!id || typeof id !== 'string' || id.length > 64) return res.status(400).json({ error: 'invalid_payload', message: 'Missing or invalid session id' })
  if (outcome !== undefined && !VALID_OUTCOMES.has(outcome)) return res.status(400).json({ error: 'invalid_payload', message: 'Invalid outcome' })
  if (xp !== undefined && (typeof xp !== 'number' || !Number.isFinite(xp) || xp < 0)) return res.status(400).json({ error: 'invalid_payload', message: 'Invalid xp' })
  if (cosmetics !== undefined && (typeof cosmetics !== 'number' || !Number.isFinite(cosmetics) || cosmetics < 0)) return res.status(400).json({ error: 'invalid_payload', message: 'Invalid cosmetics' })
  if (activeSeconds !== undefined && (typeof activeSeconds !== 'number' || !Number.isFinite(activeSeconds) || activeSeconds < 0)) return res.status(400).json({ error: 'invalid_payload', message: 'Invalid activeSeconds' })
  next()
}
const urlencoded = bodyParser.urlencoded({ extended: true, limit: '100kb' })

// Global small-json parser (overridden by jsonBig on the webcam route below).
app.use(jsonSmall)
app.use(urlencoded)

// Global CSRF enforcement on mutating requests, except the first-time auth
// routes where no CSRF cookie exists yet.
app.use((req, res, next) => {
  const path = req.path || (req.url || '').split('?')[0]
  const isAuthBoot = path === '/api/auth/register' || path === '/api/auth/login' || path === '/api/health'
  if (isAuthBoot) return next()
  if (!CSRF_ENABLED) return next()
  return csrfProtect(req, res, next)
})

const cookieName = 'ff_session'

// Read the bearer token either from the Authorization header (legacy/dev/test)
// or from the HttpOnly ff_session cookie set at login. The cookie is the
// production path — the frontend never sees or manages a token.
function resolveToken(req) {
  const header = req.headers.authorization || ''
  if (header.startsWith('Bearer ')) return header.slice(7).trim()
  const cookies = (req.headers.cookie || '').split(';')
  for (const c of cookies) {
    const [k, ...rest] = c.trim().split('=')
    if (k === cookieName) return rest.join('=').trim()
  }
  return null
}

// Auth middleware — resolves the session token (cookie or Bearer) to a user row.
async function requireAuth(req, res, next) {
  const token = resolveToken(req)
  if (!token) return res.status(401).json({ error: 'missing_token', message: 'Authentication required.' })

  const session = await queryOne(`
    SELECT s.* FROM sessions s
    WHERE s.token_hash = $1 AND s.revoked_at IS NULL AND s.expires_at > NOW()
  `, [hashFor(token)])

  if (!session) return res.status(401).json({ error: 'invalid_token', message: 'Session invalid or expired.' })

  const user = await queryOne(`SELECT * FROM users WHERE id = $1`, [session.user_id])
  if (!user) return res.status(401).json({ error: 'invalid_token', message: 'Session invalid or expired.' })

  req.user = user
  req.token = token
  next()
}

/**
 * Wrap an async route handler so rejections reach Express' error middleware
 * instead of escaping as unhandled rejections (Express 4 does not catch
 * async handler failures by itself).
 */
function wrap(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next)
}

// Set the HttpOnly session cookie; opts out of JSON so express doesn't fight us.
// In production (behind TLS) the Secure flag is set; in dev it stays off so
// localhost works without a certificate.
function setSessionCookie(res, token, expiresAt, existingCsrf) {
  const maxAge = Math.max(0, new Date(expiresAt).getTime() - Date.now())
  res.cookie(cookieName, token, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    expires: new Date(expiresAt),
    maxAge,
    secure: IS_PROD,
  })
  setCsrfCookie(res, existingCsrf)
}

// Account record for a user (balances live on accounts).
async function getAccount(userId) {
  return await queryOne(`SELECT * FROM accounts WHERE user_id = $1`, [userId])
}

await migrate()
console.log(`[server] schema up to date; db=${DB_PATH}`)
console.log(`[server] python retriever ${retrieverAvailable() ? 'AVAILABLE' : 'UNAVAILABLE (chat will return availability message)'}`)

// ── Health ────────────────────────────────────────────────────────────────
app.get('/api/health', async (_req, res) => {
  let dbStatus = 'up'
  try {
    await query(`SELECT 1 AS ok`)
  } catch {
    dbStatus = 'down'
  }
  res.json({
    status: 'ok',
    service: 'focus-forge-server',
    version: '0.1.0',
    db: dbStatus,
    retriever: retrieverAvailable() ? 'up' : 'down',
    retrieverBackend: getRetrieverMetrics().backend,
    knowledgeVectors: getRetrieverMetrics().indexedVectors,
    modelProvider: modelConfigured ? PROVIDER_NAME : 'local-only',
    uptimeSec: Math.round(process.uptime()),
    timestamp: new Date().toISOString(),
  })
})

app.post('/api/auth/register', wrap(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase()
  const username = String(req.body.username || '').trim() || email.split('@')[0] || 'user'
  const password = String(req.body.password || '')

  if (!email || !email.includes('@')) return res.status(400).json({ error: 'invalid_email', message: 'A valid email is required.' })
  if (password.length < 8) return res.status(400).json({ error: 'weak_password', message: 'Password must be at least 8 characters.' })

  const existing = await queryOne(`SELECT id FROM users WHERE email = $1`, [email])
  if (existing) return res.status(409).json({ error: 'email_taken', message: 'An account with that email already exists.' })

  const userId = randomUUID().replace(/-/g, '') + randomUUID().replace(/-/g, '')
  const accountId = randomUUID().replace(/-/g, '') + randomUUID().replace(/-/g, '')
  const passwordHash = await bcrypt.hash(password, 12)
  const now = new Date().toISOString()
  const token = randomUUID().replace(/-/g, '') + randomUUID().replace(/-/g, '')
  const tokenHash = hashFor(token)
  const expiresAt = new Date(Date.now() + tokenTTLMs).toISOString()

  try {
    await withTransaction(async (client) => {
      await client.query(`INSERT INTO users (id, email, password_hash, username, created_at, updated_at) VALUES ($1, $2, $3, $4, $5, $6)`,
        [userId, email, passwordHash, username, now, now])
      await client.query(`INSERT INTO accounts (id, user_id, email, username, xp, cosmetic_currency, wither, created_at, updated_at) VALUES ($1, $2, $3, $4, 0, 0, 0, $5, $6)`,
        [accountId, userId, email, username, now, now])
      await client.query(`INSERT INTO sessions (id, user_id, token_hash, created_at, expires_at) VALUES ($1, $2, $3, $4, $5)`,
        [randomUUID(), userId, tokenHash, now, expiresAt])
    })
  } catch (err) {
    console.error('[auth/register] failed:', err)
    return res.status(500).json({ error: 'server_error', message: 'Could not create account.' })
  }

  const user = publicUser(await queryOne(`SELECT * FROM users WHERE id = $1`, [userId]))
  const account = publicAccount(await getAccount(userId))
  setSessionCookie(res, token, expiresAt, req.cookies && req.cookies[CSRF_COOKIE])
  log('info', 'auth.register', { userId })
  writeAudit(userId, 'register', req)
  // Token is still returned for dev/testing; the production SPA relies on the
  // HttpOnly cookie. Set FF_EXPOSE_BEARER=off to hide it.
  res.status(201).json(process.env.FF_EXPOSE_BEARER !== 'off' ? { token, user, account } : { user, account })
}))

app.post('/api/auth/login', rateLimit('auth'), wrap(async (req, res) => {
  const email = String(req.body.email || '').trim().toLowerCase()
  const password = String(req.body.password || '')
  const ip = req.ip || req.socket.remoteAddress || 'unknown'

  // ── Account lockout (brute-force protection) ──────────────────────────
  const attempts = await authAttemptCount(email)
  if (attempts >= 10) {
    return res.status(429).json({ error: 'locked', message: 'Too many failed attempts. Try again in 15 minutes.' })
  }

  const user = await queryOne(`SELECT * FROM users WHERE email = $1`, [email])
  if (!user) {
    await recordAuthAttempt(email, ip, false)
    return res.status(401).json({ error: 'invalid_credentials', message: 'Incorrect email or password.' })
  }

  const ok = await bcrypt.compare(password, user.password_hash)
  if (!ok) {
    await recordAuthAttempt(email, ip, false)
    return res.status(401).json({ error: 'invalid_credentials', message: 'Incorrect email or password.' })
  }

  // Success: clear the failure counter for this account.
  await execute(`DELETE FROM auth_attempts WHERE email = $1`, [email])
  resetRateLimit('auth', `auth:${ip}`)

  const token = randomUUID().replace(/-/g, '') + randomUUID().replace(/-/g, '')
  const now = new Date().toISOString()
  const expiresAt = new Date(Date.now() + tokenTTLMs).toISOString()
  await execute(`INSERT INTO sessions (id, user_id, token_hash, created_at, expires_at) VALUES ($1, $2, $3, $4, $5)`,
    [randomUUID(), user.id, hashFor(token), now, expiresAt])

  setSessionCookie(res, token, expiresAt, req.cookies && req.cookies[CSRF_COOKIE])
  writeAudit(user.id, 'login', req)
  log('info', 'auth.login', { userId: user.id })
  res.json(process.env.FF_EXPOSE_BEARER !== 'off'
    ? { token, user: publicUser(user), account: publicAccount(await getAccount(user.id)), expiresAt }
    : { user: publicUser(user), account: publicAccount(await getAccount(user.id)), expiresAt })
}))

app.post('/api/auth/logout', requireAuth, rateLimit('auth'), wrap(async (req, res) => {
  await execute(`UPDATE sessions SET revoked_at = $1 WHERE token_hash = $2 AND revoked_at IS NULL`,
    [new Date().toISOString(), hashFor(req.token)])
  res.clearCookie(cookieName, { httpOnly: true, sameSite: 'lax', path: '/', secure: IS_PROD })
  res.clearCookie(CSRF_COOKIE, { sameSite: 'lax', path: '/', secure: IS_PROD })
  res.json({ success: true })
}))

// ── Auth helper: lockout bookkeeping ────────────────────────────────────
async function authAttemptCount(email) {
  const cutoff = new Date(Date.now() - 15 * 60 * 1000).toISOString()
  const row = await queryOne(`SELECT COUNT(*) AS c FROM auth_attempts WHERE email = $1 AND success = 0 AND created_at > $2`, [email, cutoff])
  return row ? Number(row.c) : 0
}
async function recordAuthAttempt(email, ip, success) {
  await execute(`INSERT INTO auth_attempts (id, email, ip, success, created_at) VALUES ($1, $2, $3, $4, $5)`,
    [randomUUID(), email, ip, success ? 1 : 0, new Date().toISOString()])
}

// ── Audit helper: append a sensitive-action record ──────────────────────
function writeAudit(userId, eventType, req, meta = {}) {
  try {
    execute(`INSERT INTO audit_events (id, user_id, event_type, ip, meta, created_at) VALUES ($1, $2, $3, $4, $5, $6)`,
      [randomUUID(), userId || null, eventType, req ? (req.ip || req.socket?.remoteAddress || null) : null, JSON.stringify(meta), new Date().toISOString()])
  } catch (err) {
    log('warn', 'audit.write_failed', { message: err?.message })
  }
}

// ── Integrity/anti-cheat event helper ──────────────────────────────────
function writeIntegrityEvent(userId, sessionId, eventType, detail = {}) {
  try {
    execute(`INSERT INTO integrity_events (id, user_id, session_id, event_type, detail, created_at) VALUES ($1, $2, $3, $4, $5, $6)`,
      [randomUUID(), userId || null, sessionId || null, eventType, JSON.stringify(detail), new Date().toISOString()])
  } catch (err) {
    log('warn', 'integrity.write_failed', { message: err?.message })
  }
}

// ── Daily XP earned for an account (UTC day) ───────────────────────────
async function dailyXpEarned(userId) {
  // Return cached daily XP from accounts table (O(1) instead of O(n) per call)
  const account = await queryOne("SELECT daily_xp FROM accounts WHERE user_id = $1", [userId]);
  return account ? account.daily_xp : 0
}
app.get('/api/user/me', requireAuth, async (req, res) => {
  res.json({ user: publicUser(req.user), account: publicAccount(await getAccount(req.user.id)) })
})

// ── Sessions ─────────────────────────────────────────────────────────────
// ── Session recovery + single-session reads (frontend contract) ──────────
// GET /api/session/active — the SessionPage reattaches its timer after a
// refresh. MUST be registered before the '/api/session/:id' route.
app.get('/api/session/active', requireAuth, async (req, res) => {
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

app.get('/api/session/:id', requireAuth, async (req, res) => {
  const id = typeof req.params.id === 'string' ? req.params.id.trim() : ''
  if (!id || id.length > 64) return res.status(400).json({ error: 'invalid_session_id', message: 'A valid session id is required.' })
  const s = await queryOne(`SELECT * FROM focus_sessions WHERE id = $1 AND user_id = $2`, [id, req.user.id])
  if (!s) return res.status(404).json({ error: 'not_found', message: 'Session not found.' })
  res.json({ session: serializeSession(s) })
})

app.post('/api/session/start', requireAuth, async (req, res) => {
  const requestedSeconds = clampInt(req.body.durationMinutes, 1, 120) * 60
  const now = new Date().toISOString()
  const sessionId = randomUUID()
  await execute(`
    INSERT INTO focus_sessions (id, user_id, started_at, last_active_at, requested_focus_seconds, status)
    VALUES ($1, $2, $3, $3, $4, 'running')
  `, [sessionId, req.user.id, now, requestedSeconds])
  const session = await queryOne(`SELECT * FROM focus_sessions WHERE id = $1`, [sessionId])
  res.status(201).json({ session: serializeSession(session) })
})

app.post('/api/session/complete', requireAuth, rateLimit('general'), validateSessionCompletion, wrap(async (req, res) => {
  // Validate before binding: `undefined`/objects as an id used to throw a raw
  // SQLite binding error (which, in an async route, crashed the process).
  const sessionId = typeof req.body.id === 'string' ? req.body.id.trim() : ''
  if (!sessionId || sessionId.length > 64) {
    return res.status(400).json({ error: 'invalid_session_id', message: 'A valid session id is required.' })
  }
  if (IS_POSTGRES) {
    const result = await withTransaction(async (client) => {
      const locked = await client.query('SELECT * FROM focus_sessions WHERE id = $1 AND user_id = $2 FOR UPDATE', [sessionId, req.user.id])
      const session = locked.rows[0]
      if (!session) return { kind: 'not_found' }
      if (session.status === 'completed') {
        return { kind: 'completed', session, rewards: { xp: session.xp_awarded, cosmeticCurrency: session.cosmetic_awarded } }
      }
      if (!['running', 'paused'].includes(session.status)) return { kind: 'invalid_state' }

      const clientActive = clampInt(req.body.activeFocusSeconds ?? 0, 0, Infinity)
      const elapsedMs = Date.now() - new Date(session.started_at).getTime()
      const wallClockCap = Math.max(0, Math.floor(elapsedMs / 1000))
      const activeSeconds = Math.min(clientActive, wallClockCap + 5)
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

      if (clientActive > wallClockCap + 5) {
        await client.query(
          'INSERT INTO integrity_events (id, user_id, session_id, event_type, detail, created_at) VALUES ($1, $2, $3, $4, $5, $6)',
          [randomUUID(), req.user.id, session.id, 'implausible_active_seconds', JSON.stringify({ claimed: clientActive, wallClockCap: wallClockCap + 5 }), now],
        )
      }

      const accountResult = await client.query('SELECT daily_xp FROM accounts WHERE user_id = $1 FOR UPDATE', [req.user.id])
      if (!accountResult.rows[0]) throw new Error('Account not found for session completion')
      const dailyXp = Number(accountResult.rows[0].daily_xp) || 0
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
        session: updatedSession.rows[0],
        rewards: { xp, cosmeticCurrency: cosmetics },
      }
    })

    if (result.kind === 'not_found') return res.status(404).json({ error: 'not_found', message: 'Session not found.' })
    if (result.kind === 'invalid_state') return res.status(409).json({ error: 'invalid_session_state', message: 'Only a running or paused session can be completed.' })
    return res.json({ session: serializeSession(result.session), rewards: result.rewards })
  }

  const s = await queryOne(`SELECT * FROM focus_sessions WHERE id = $1 AND user_id = $2`, [sessionId, req.user.id])
  if (!s) return res.status(404).json({ error: 'not_found', message: 'Session not found.' })
  if (s.status === 'completed') return res.json({ session: serializeSession(s), rewards: { xp: s.xp_awarded, cosmeticCurrency: s.cosmetic_awarded } })

  // ── Anti-cheat: refuse implausible client-claimed active seconds ──────
  const clientActive = clampInt(req.body.activeFocusSeconds ?? 0, 0, Infinity)
  const elapsedMs = Date.now() - new Date(s.started_at).getTime()
  const wallClockCap = Math.max(0, Math.floor(elapsedMs / 1000))
  // Trust the smaller of {client-claimed, wall-clock elapsed + small grace}.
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
  // Reward contract mirror of State/domain.js rewardEligibilityFor(): a
  // session that reached the timer's end but lost a couple of ticks to
  // browser throttling still counts as full (ratio >= 0.98, not 1.0).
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

  // ── Award to the account balance, capped by a daily XP ceiling ──────
  const dailyXp = await dailyXpEarned(req.user.id)
  if (xp > 0 && dailyXp + xp > DAILY_XP_CAP) {
    const allowed = Math.max(0, DAILY_XP_CAP - dailyXp)
    writeIntegrityEvent(req.user.id, s.id, 'daily_xp_cap_hit', { earned: dailyXp, requested: xp, allowed })
    xp = allowed
  }
  if (xp > 0 || cosmetics > 0) {
    await execute(`UPDATE accounts SET xp = xp + $1, cosmetic_currency = cosmetic_currency + $2, daily_xp = daily_xp + $3, updated_at = $4 WHERE user_id = $5`,
      [xp, cosmetics, xp, now, req.user.id])
    await writeAudit(req.user.id, 'session.complete', req, { sessionId: s.id, xp, cosmetics })
  }

  const final = await queryOne(`SELECT * FROM focus_sessions WHERE id = $1`, [s.id])
  res.json({ session: serializeSession(final), rewards: { xp, cosmeticCurrency: cosmetics } })
}))

app.post('/api/session/fail', requireAuth, async (req, res) => {
  const s = await queryOne(`SELECT * FROM focus_sessions WHERE id = $1 AND user_id = $2`, [req.body.id, req.user.id])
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

  const final = await queryOne(`SELECT * FROM focus_sessions WHERE id = $1`, [s.id])
  res.json({ session: serializeSession(final), rewards: { xp: 0, cosmeticCurrency: 0 } })
})

function serializeSession(s) {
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
        rewardEligible: !!s.reward_eligible,
        xpAwarded: s.xp_awarded,
        cosmeticAwarded: s.cosmetic_awarded,
      }
    : null
}

// ── Forest ────────────────────────────────────────────────────────────────
app.get('/api/forest/trees', requireAuth, async (req, res) => {
  const rows = await queryMany(`SELECT * FROM trees WHERE user_id = $1 ORDER BY planted_at ASC`, [req.user.id])
  const account = await getAccount(req.user.id)
  res.json({ trees: rows.map(publicTree), wither: account ? account.wither : 0 })
})

app.post('/api/forest/tree', requireAuth, async (req, res) => {
  const { speciesId = 'oak', outcome = 'completed', focusMinutes = 0, sessionId = null } = req.body
  let species = SPECIES_BY_ID.get(speciesId)
  if (!species) {
    // Let the client plant already-owned species; fall back to oak for safety.
    species = SPECIES_BY_ID.get('oak')
  }

  // Life-stage by outcome, mirroring domain.js stageForOutcome.
  const startStage = outcome === 'completed' ? 'small' : outcome === 'partial' ? 'bush' : 'sapling'
  const alive = outcome !== 'failed'

  // Stable pseudo-random placement on the plot (Software Pick: 6x6 inner area).
  const countRow = await queryOne(`SELECT COUNT(*) AS c FROM trees WHERE user_id = $1`, [req.user.id])
  const count = countRow ? Number(countRow.c) : 0
  const x = (count % 6) - 2.5 + Math.random() * 0.2 - 0.1
  const z = Math.floor(count / 6) % 6 - 2.5 + Math.random() * 0.2 - 0.1
  const seed = randomInt(1, 1_000_001)
  const rotationY = Math.random() * Math.PI * 2 - Math.PI
  const scale = 0.9 + Math.random() * 0.18
  const now = new Date().toISOString()
  const treeId = randomUUID()
  // sessionId may be an unknown/synthetic id — guard the FK by defaulting to null.
  const safeSessionRow = sessionId
    ? await queryOne(`SELECT id FROM focus_sessions WHERE id = $1 AND user_id = $2`, [sessionId, req.user.id])
    : null
  const safeSessionId = safeSessionRow ? sessionId : null

  // Trees sit on the ground plane: position_y is the literal 0, position_x/z
  // carry the x/z plot coordinates (the old literal ordering swapped the z
  // coordinate into position_y, which sank synced trees below the 3D floor).
  await execute(`
    INSERT INTO trees (id, session_id, user_id, species_id, stage, position_x, position_y, position_z,
      rotation_y, scale, seed, alive, focus_minutes, planted_at, created_at, updated_at)
    VALUES ($1, $2, $3, $4, $5, $6, 0, $7, $8, $9, $10, $11, $12, $13, $14, $15)
  `, [treeId, safeSessionId, req.user.id, species.id, startStage, x, z, rotationY, scale, seed, alive ? true : false, focusMinutes, now, now, now])

  const tree = publicTree(await queryOne(`SELECT * FROM trees WHERE id = $1`, [treeId]))
  res.status(201).json({ tree })
})

// ── Shop ──────────────────────────────────────────────────────────────────
app.get('/api/shop/inventory', requireAuth, async (req, res) => {
  const account = await getAccount(req.user.id)
  const ownedRows = await queryMany(`SELECT item_id FROM shop_purchases WHERE user_id = $1`, [req.user.id])
  const owned = new Set(ownedRows.map((r) => r.item_id))

  const inventory = SHOP_CATALOG.map((item) => ({
    ...item,
    // Starter species (cost 0) is always owned.
    unlocked: item.cost === 0 ? true : owned.has(item.id),
  }))

  res.json({
    inventory,
    ownedSpecies: [...new Set([...owned])].filter((id) => id !== undefined),
    balances: account
      ? { xp: account.xp, cosmeticCurrency: account.cosmetic_currency, wither: account.wither }
      : { xp: 0, cosmeticCurrency: 0, wither: 0 },
  })
})

app.post('/api/shop/buy', requireAuth, async (req, res) => {
  const itemId = String(req.body.itemId || '').trim()
  const item = SHOP_CATALOG.find((i) => i.id === itemId)
  if (!item) return res.status(404).json({ error: 'unknown_item', message: 'Unknown species.' })

  if (item.cost === 0) {
    return res.status(409).json({ error: 'already_owned', message: 'That species is the free starter.' })
  }

  const owned = await queryOne(`SELECT * FROM shop_purchases WHERE user_id = $1 AND item_id = $2`, [req.user.id, itemId])
  if (owned) {
    // Idempotent "you already own this": return the existing purchase with
    // current balances instead of a hard error, so retries are safe.
    return res.json({
      purchase: owned, alreadyOwned: true, balances: await balancesOf(req.user.id) })
  }

  const account = await getAccount(req.user.id)
  if (!account || account.xp < item.cost) {
    return res.status(400).json({ error: 'insufficient_funds', message: 'Not enough XP to unlock this species.' })
  }

  const idempotencyKey = req.body.idempotencyKey || `${req.user.id}:${itemId}`
  const existing = await queryOne(`SELECT id FROM shop_purchases WHERE idempotency_key = $1`, [idempotencyKey])
  if (existing) {
    const p = await queryOne(`SELECT * FROM shop_purchases WHERE id = $1`, [existing.id])
    return res.json({
      purchase: p, balances: await balancesOf(req.user.id) })
  }

  const now = new Date().toISOString()
  let purchaseId
  try {
    await withTransaction(async (client) => {
      await client.query(`UPDATE accounts SET xp = xp - $1, updated_at = $2 WHERE user_id = $3`,
        [item.cost, now, req.user.id])
      purchaseId = randomUUID()
      await client.query(`
        INSERT INTO shop_purchases (id, user_id, item_id, item_name, cost, currency, idempotency_key, created_at)
        VALUES ($1, $2, $3, $4, $5, 'xp', $6, $7)
      `, [purchaseId, req.user.id, itemId, item.name, item.cost, idempotencyKey, now])
    })
  } catch (err) {
    console.error('[shop/buy] failed:', err)
    return res.status(500).json({ error: 'server_error', message: 'Purchase failed.' })
  }

  const purchase = await queryOne(`SELECT * FROM shop_purchases WHERE id = $1`, [purchaseId])
  res.json({
    purchase, balances: await balancesOf(req.user.id) })
})

async function balancesOf(userId) {
  const a = await getAccount(userId)
  return { xp: a ? a.xp : 0, cosmeticCurrency: a ? a.cosmetic_currency : 0, wither: a ? a.wither : 0 }
}

// ── Ranked ────────────────────────────────────────────────────────────────
app.get('/api/ranked/leaderboard', requireAuth, rateLimit('general'), async (req, res) => {
  const limit = clampInt(req.query.limit, 1, 100)
  const offset = clampInt(req.query.offset, 0, 100000)
  const by = req.query.orderBy === 'rating' ? 'rating' : 'xp'

  const totalRow = await queryOne(`SELECT COUNT(*) AS c FROM accounts`)
  const total = totalRow ? Number(totalRow.c) : 0
  const orderCol = by === 'rating'
    ? 'COALESCE(r.rating, 1000)'
    : 'a.xp'
  const rows = await queryMany(`
    SELECT a.user_id AS userId, u.username AS username, a.xp,
           COALESCE(r.rating, 1000) AS rating,
           COALESCE(r.wins, 0) AS wins, COALESCE(r.losses, 0) AS losses, COALESCE(r.draws, 0) AS draws
    FROM accounts a
    JOIN users u ON u.id = a.user_id
    LEFT JOIN ratings r ON r.user_id = a.user_id
    ORDER BY ${orderCol} DESC, a.updated_at ASC
    LIMIT $1 OFFSET $2
  `, [limit, offset])
  const myRatingRow = await queryOne(`SELECT r.rating FROM ratings r WHERE r.user_id = $1`, [req.user.id])
  res.json({
    leaderboard: rows,
    myRating: myRatingRow ? myRatingRow.rating : 1000,
    totalPlayers: total,
    orderBy: by,
    page: { limit, offset },
  })
})

app.post('/api/ranked/match', requireAuth, rateLimit('ranked'), async (req, res) => {
  const outcome = String(req.body.outcome || '').toLowerCase()
  const opponentId = req.body.opponentId || null

  // ── Anti-cheat: cooldown + daily match cap ─────────────────────────
  const now = new Date().toISOString()
  const last = await queryOne(`SELECT created_at FROM ranked_matches WHERE user_id = $1 ORDER BY created_at DESC LIMIT 1`, [req.user.id])
  if (last) {
    const elapsed = Date.now() - new Date(last.created_at).getTime()
    if (elapsed < RANKED_MATCH_COOLDOWN_S * 1000) {
      return res.status(429).json({
        error: 'cooldown',
        message: `Please wait ${RANKED_MATCH_COOLDOWN_S}s between ranked matches.`,
        retryAfterSec: Math.max(1, Math.ceil((RANKED_MATCH_COOLDOWN_S * 1000 - elapsed) / 1000)),
      })
    }
  }
  const startOfUtcDay = new Date(Date.UTC(new Date().getUTCFullYear(), new Date().getUTCMonth(), new Date().getUTCDate()))
  const todayMatchesRow = await queryOne(`SELECT COUNT(*) AS c FROM ranked_matches WHERE user_id = $1 AND created_at >= $2`, [req.user.id, startOfUtcDay.toISOString()])
  const todayMatches = todayMatchesRow ? Number(todayMatchesRow.c) : 0
  if (todayMatches >= RANKED_MATCH_DAILY_CAP) {
    return res.status(429).json({ error: 'daily_cap', message: 'Daily ranked match limit reached.' })
  }

  const outcomeStr = ['win', 'loss', 'draw'].includes(outcome) ? outcome : 'draw'
  if (outcomeStr !== outcome) {
    writeIntegrityEvent(req.user.id, null, 'invalid_outcome', { submitted: outcome })
  }

  // ── Update ELO rating (K-factor 24) ────────────────────────────────
  await ensureRating(req.user.id)
  const myRating = await getRating(req.user.id)
  const oppRating = opponentId ? await getRating(opponentId) : 1000
  const expected = 1 / (1 + Math.pow(10, (oppRating - myRating) / 400))
  const score = outcomeStr === 'win' ? 1 : outcomeStr === 'draw' ? 0.5 : 0
  const newRating = Math.round(myRating + 24 * (score - expected))

  // XP delta (settles against real, persisted rating, not raw spam).
  const xpDelta = outcomeStr === 'win' ? 15 : outcomeStr === 'draw' ? 10 : 5

  let matchId
  try {
    await withTransaction(async (client) => {
      await client.query(`UPDATE accounts SET xp = xp + $1, updated_at = $2 WHERE user_id = $3`,
        [xpDelta, now, req.user.id])
      await client.query(`UPDATE ratings SET rating = $1, wins = wins + $2, losses = losses + $3, draws = draws + $4, updated_at = $5 WHERE user_id = $6`,
        [newRating, outcomeStr === 'win' ? 1 : 0, outcomeStr === 'loss' ? 1 : 0, outcomeStr === 'draw' ? 1 : 0, now, req.user.id])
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

  const match = await queryOne(`SELECT * FROM ranked_matches WHERE id = $1`, [matchId])
  writeAudit(req.user.id, 'ranked.match', req, { matchId, outcome: outcomeStr, newRating })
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
    balances: await balancesOf(req.user.id),
  })
})

// ── ELO rating helpers ────────────────────────────────────────────────────
async function getRating(userId) {
  const row = await queryOne(`SELECT rating FROM ratings WHERE user_id = $1`, [userId])
  return row ? Number(row.rating) : 1000
}
async function ensureRating(userId) {
  await execute(`INSERT INTO ratings (user_id, rating) VALUES ($1, 1000) ON CONFLICT (user_id) DO NOTHING`, [userId])
}

// ── Chat ──────────────────────────────────────────────────────────────────
app.post('/api/chat/conversation', requireAuth, async (req, res) => {
  const title = String(req.body.title || 'New conversation').trim().slice(0, 200)
  const now = new Date().toISOString()
  const convId = randomUUID()
  await execute(`
    INSERT INTO chat_conversations (id, user_id, title, created_at, updated_at) VALUES ($1, $2, $3, $4, $5)
  `, [convId, req.user.id, title || 'New conversation', now, now])
  const conv = await queryOne(`SELECT * FROM chat_conversations WHERE id = $1`, [convId])
  res.status(201).json({ conversation: publicConversation(conv) })
})

app.get('/api/chat/conversations', requireAuth, async (req, res) => {
  const rows = await queryMany(`SELECT * FROM chat_conversations WHERE user_id = $1 ORDER BY updated_at DESC`, [req.user.id])
  res.json({
    conversations: rows.map(publicConversation) })
})

app.get('/api/chat/conversation/:id', requireAuth, async (req, res) => {
  const conv = await queryOne(`SELECT * FROM chat_conversations WHERE id = $1 AND user_id = $2`, [req.params.id, req.user.id])
  if (!conv) return res.status(404).json({ error: 'not_found', message: 'Conversation not found.' })
  const messages = await queryMany(`SELECT * FROM chat_messages WHERE conversation_id = $1 ORDER BY created_at ASC`, [conv.id])
  res.json({ conversation: publicConversation(conv), messages: messages.map(publicMessage) })
})

app.post('/api/chat/message', requireAuth, wrap(async (req, res) => {
  const convId = String(req.body.conversationId || '').trim()
  const content = String(req.body.content || '').trim()
  if (!convId) return res.status(400).json({ error: 'missing_conversation', message: 'conversationId is required.' })
  if (!content) return res.status(400).json({ error: 'empty_message', message: 'Message content is required.' })

  const conv = await queryOne(`SELECT * FROM chat_conversations WHERE id = $1 AND user_id = $2`, [convId, req.user.id])
  if (!conv) return res.status(404).json({ error: 'not_found', message: 'Conversation not found.' })

  const now = new Date().toISOString()

  // Persist the user message.
  const userMsgId = randomUUID()
  await execute(`
    INSERT INTO chat_messages (id, conversation_id, user_id, role, content, created_at) VALUES ($1, $2, $3, 'user', $4, $5)
  `, [userMsgId, convId, req.user.id, content, now])
  const userMessage = await queryOne(`SELECT * FROM chat_messages WHERE id = $1`, [userMsgId])
  await execute(`UPDATE chat_conversations SET updated_at = $1 WHERE id = $2`, [now, convId])

  // Retrieve knowledge via the local Python retriever (grounding context).
  const hits = await retrieveKnowledge(content)
  const retrieverActive = hits.length > 0

  let reply
  let replyModel

  if (modelConfigured) {
    // Real generative model. Build a message list from the system prompt, the
    // retrieved KB context (when present), the recent conversation history, and
    // the latest user message.
    const recentHistory = await queryMany(`SELECT role, content FROM chat_messages WHERE conversation_id = $1 ORDER BY created_at ASC LIMIT 12`, [convId])

    const messages = [{ role: 'system', content: COACH_SYSTEM }]
    if (retrieverActive) {
      const ctx = hits
        .slice(0, 3)
        .map((h) => `[${h.title}]\n${h.content}${h.evidence_level ? `\nEvidence: ${h.evidence_level}` : ''}`)
        .join('\n\n')
      messages.push({ role: 'system', content: `Knowledge context (focus-coaching guide):\n${ctx}` })
    }
    for (const m of recentHistory) {
      if (m.role === 'user' || m.role === 'assistant') messages.push({ role: m.role, content: m.content })
    }
    // Ensure the latest turn is present (the persisted history already includes it).
    const modelReply = await completeChat(messages)
    if (modelReply) {
      reply = modelReply
      replyModel = OMNIROUTE_MODEL
    } else {
      reply = 'I can’t reach the coach model right now. I’ve saved your message — try again in a moment.'
      replyModel = 'model-unavailable'
    }
  } else if (!retrieverActive) {
    reply = 'I’m sorry — the AI service isn’t available right now. I store your messages and you can check back in a moment, or ask me again when retrieval is back online.'
    replyModel = 'local-retriever'
  } else {
    // Ground the answer in the best-matching knowledge entry. The KB is
    // focus-coaching content (domains like learning, wellbeing, productivity),
    // not a species catalog — so answer from the entry's real fields.
    const best = hits[0]
    const evidence = best.evidence_level ? `\nEvidence: ${best.evidence_level}.` : ''
    const caution = best.cautions ? `\nCautions: ${best.cautions}` : ''
    const related = hits.slice(1, 3)
      .map((h) => h.title)
      .filter(Boolean)
    reply = [
      `${best.title || 'Here’s what I found'}:`,
      best.content || '',
      evidence,
      caution,
      related.length > 0 ? `Related: ${related.join('; ')}.` : '',
    ].filter(Boolean).join('\n')
    replyModel = 'local-retriever'
  }

  const aiMsgId = randomUUID()
  await execute(`
    INSERT INTO chat_messages (id, conversation_id, user_id, role, content, model, created_at)
    VALUES ($1, $2, $3, 'assistant', $4, $5, $6)
  `, [aiMsgId, convId, req.user.id, reply, replyModel, now])
  const assistantMessage = await queryOne(`SELECT * FROM chat_messages WHERE id = $1`, [aiMsgId])

  res.status(201).json({
    userMessage: publicMessage(userMessage),
    assistantMessage: publicMessage(assistantMessage),
    retrieverActive,
    sources: retrieverActive ? hits : [],
  })
}))


function publicConversation(c) {
  return c
    ? { id: c.id, userId: c.user_id, title: c.title, createdAt: c.created_at, updatedAt: c.updated_at }
    : null
}
function publicMessage(m) {
  return m
    ? {
        id: m.id,
        conversationId: m.conversation_id,
        role: m.role,
        content: m.content,
        model: m.model,
        createdAt: m.created_at,
      }
    : null
}

// ── Webcam ────────────────────────────────────────────────────────────────
// The 30mb parser is applied ONLY here (frames), never globally.
app.post('/api/webcam/verify', requireAuth, rateLimit('webcam'), jsonBig, (req, res) => {
  let frame = null
  const b64 = req.body.frame
  if (typeof b64 === 'string' && b64.length > 0) {
    // Accept either pure base64 or a data:image URL; strip the header.
    frame = b64.includes(',') ? b64.split(',')[1] : b64
  }

  // Hardening: reject empty/oversized/clearly-invalid frames up front instead
  // of trusting arbitrary base64 silently.
  const DECODED = frame ? ((frame.length * 3) / 4) | 0 : 0
  if (!frame || DECODED < 500) {
    return res.status(400).json({ error: 'invalid_frame', message: 'No usable frame provided.' })
  }
  if (frame.length > 30 * 1024 * 1024) {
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

// ── Stats summary (feeds report charts + client analytics) ─────────────
app.get('/api/stats/summary', requireAuth, rateLimit('general'), async (req, res) => {
  const acc = await getAccount(req.user.id)
  const sessions = await queryOne(`SELECT COUNT(*) AS c, COALESCE(SUM(xp_awarded),0) AS xp, COALESCE(SUM(cosmetic_awarded),0) AS cosmetics FROM focus_sessions WHERE user_id = $1`, [req.user.id])
  const completedRow = await queryOne(`SELECT COUNT(*) AS c FROM focus_sessions WHERE user_id = $1 AND outcome = 'completed'`, [req.user.id])
  const completed = completedRow ? completedRow.c : 0
  const treesRow = await queryOne(`SELECT COUNT(*) AS c FROM trees WHERE user_id = $1`, [req.user.id])
  const trees = treesRow ? treesRow.c : 0
  const treesAliveRow = await queryOne(`SELECT COUNT(*) AS c FROM trees WHERE user_id = $1 AND alive = true`, [req.user.id])
  const treesAlive = treesAliveRow ? treesAliveRow.c : 0
  const purchasesRow = await queryOne(`SELECT COUNT(*) AS c FROM shop_purchases WHERE user_id = $1`, [req.user.id])
  const purchases = purchasesRow ? purchasesRow.c : 0
  const rating = { rating: await getRating(req.user.id) }

  // 30-day streak windows (UTC dates from completed sessions).
  const streakQuery = await queryMany(`SELECT DATE(ended_at) AS d FROM focus_sessions WHERE user_id = $1 AND outcome = 'completed' AND ended_at IS NOT NULL GROUP BY DATE(ended_at)`, [req.user.id])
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
    rating: rating.rating,
    timezone: req.query.timezone || 'UTC',
  })
})

// ── Offline sync (idempotency-keyed replay) ─────────────────────────────
app.post('/api/sync/offline-session', requireAuth, rateLimit('general'), async (req, res) => {
  const idempotencyKey = String(req.body.idempotencyKey || '').trim()
  const payload = req.body.payload
  if (!idempotencyKey) return res.status(400).json({ error: 'missing_key', message: 'idempotencyKey is required.' })

  const existing = await queryOne(`SELECT * FROM offline_sync_logs WHERE idempotency_key = $1`, [idempotencyKey])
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
  await execute(`INSERT INTO offline_sync_logs (id, user_id, idempotency_key, client_session_id, status, payload, response_payload, created_at) VALUES ($1, $2, $3, $4, 'accepted', $5, $6, $7)`,
    [logId, req.user.id, idempotencyKey, String(req.body.clientSessionId || '' || null), JSON.stringify(payload || {}), JSON.stringify({ accepted: true }), now])

  // Future: process the queued payload (e.g., replay a completed focus session).
  res.status(201).json({ status: 'accepted', id: logId, payload: { accepted: true } })
})

// ── Monk Mode configuration ──────────────────────────────────────────────
app.get('/api/monk-mode/config', requireAuth, async (req, res) => {
  const row = await queryOne(`SELECT enabled, blocked_domains, focus_session_id, updated_at FROM monk_mode_configs WHERE user_id = $1`, [req.user.id])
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

app.put('/api/monk-mode/config', requireAuth, rateLimit('general'), async (req, res) => {
  const enabled = !!req.body.enabled
  let blockedDomains = req.body.blockedDomains
  if (!Array.isArray(blockedDomains)) blockedDomains = []
  const domains = blockedDomains
    .map((d) => String(d).trim().toLowerCase())
    .filter((d) => /^[a-z0-9.-]+\.[a-z]{2,}$/.test(d))
    .slice(0, 100)
  const focusSessionId = String(req.body.focusSessionId || '').trim() || null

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

// Strict enforcement endpoint meant for a future browser extension/desktop
// companion: returns the current blocked-domains for an active focus session.
app.get('/api/monk-mode/enforce', requireAuth, async (req, res) => {
  const row = await queryOne(`SELECT enabled, blocked_domains, focus_session_id FROM monk_mode_configs WHERE user_id = $1 AND enabled = true`, [req.user.id])
  if (!row) return res.json({
    enforcing: false, blockedDomains: [] })
  const session = row.focus_session_id
    ? await queryOne(`SELECT status FROM focus_sessions WHERE id = $1 AND user_id = $2`, [row.focus_session_id, req.user.id])
    : null
  const active = !session || session.status === 'running'
  res.json({
    enforcing: active, blockedDomains: active ? safeJsonArr(row.blocked_domains) : [] })
})

// ── Per-day stats history (frontend contract: payload.daily) ─────────────
app.get('/api/stats/daily', requireAuth, rateLimit('general'), async (req, res) => {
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

// ── Species catalog (server-authoritative) ───────────────────────────────
app.get('/api/shop/catalog', requireAuth, rateLimit('general'), (_req, res) => {
  const versioned = { version: 1, species: SPECIES.map((s) => ({
    id: s.id, name: s.name, rarity: s.rarity, unlockCost: s.unlockCost, blurb: s.blurb,
  })) }
  res.json(versioned)
})

// ── Admin: audit + integrity trail (self-audit; user can read their own) ─
app.get('/api/audit/trail', requireAuth, rateLimit('general'), async (req, res) => {
  const events = await queryMany(`SELECT event_type, ip, meta, created_at FROM audit_events WHERE user_id = $1 ORDER BY created_at DESC LIMIT 100`, [req.user.id])
  res.json({
    events })
})

// ── Shared helper: parse JSON text column safely ────────────────────────
function safeJsonArr(text) {
  try {
    const v = JSON.parse(text || '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}

// ── Goals + Roadmaps domain routes ───────────────────────────────────────
app.use('/api/goals', goalRoutes(requireAuth, rateLimit))
app.use('/api/roadmaps', roadmapRoutes(requireAuth, rateLimit))

// ── 404 + error handler ───────────────────────────────────────────────────
app.use((_req, res) => res.status(404).json({ error: 'not_found', message: 'Route not found.' }))
app.use((err, _req, res, _next) => {
  log('error', 'unhandled_error', { message: err?.message, stack: IS_PROD ? undefined : err?.stack })
  res.status(err.status || 500).json({ error: 'server_error', message: 'Unexpected server error.' })
})

/**
 * Mock focus-confidence scoring for /api/webcam/verify.
 *
 * A real ML model is not wired (documented in REPORT.md). This derives a
 * plausible, deterministic score from frame size so the endpoint returns its
 * documented contract { focusConfidence, isFocused } instead of a 500 — the
 * frontend PresenceCam consumes both fields. Replace with a real model
 * behind the same contract.
 */
function computeFocusConfidence(frameBase64) {
  if (typeof frameBase64 !== 'string' || frameBase64.length === 0) return 0
  const decodedBytes = (frameBase64.length * 3) / 4
  // Larger sampled frames → slightly higher confidence, capped below the
  // focused threshold most of the time; bounded to [0.5, 0.95].
  const sizeSignal = Math.min(1, decodedBytes / (200 * 1024))
  return Math.round((0.5 + sizeSignal * 0.45) * 100) / 100
}

// ── Process containment ───────────────────────────────────────────────────
// An unhandled rejection must never take the whole API down (Express 4 does
// not catch throws/rejections from async route handlers, and the default
// `unhandledRejection` behavior in modern Node is to crash the process).
process.on('unhandledRejection', (reason) => {
  log('error', 'unhandled_rejection', { message: reason?.message || String(reason) })
})
process.on('uncaughtException', (err) => {
  log('error', 'uncaught_exception', { message: err?.message })
})

app.listen(PORT, () => {
  console.log(`[server] Timberloop backend listening on http://localhost:${PORT}`)
  console.log(`[server] CORS allowed origins: ${CORS_ORIGINS.join(', ')}`)
  console.log(`[server] Health: GET http://localhost:${PORT}/api/health`)
})
