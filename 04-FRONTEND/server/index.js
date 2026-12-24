// Load server/.env before database modules inspect process.env.
import 'dotenv/config'

// Import the PostgreSQL/SQLite database service.
import { query, queryOne, execute, withTransaction, DB_PATH, IS_POSTGRES, close as closeDatabase } from './databaseService.js'

import express from 'express'
import cors from 'cors'
import bodyParser from 'body-parser'
import cookie from 'cookie'
import bcrypt from 'bcryptjs'
import { randomUUID, createHash } from 'node:crypto'

import { migrate } from './migrate.js'
import { migratePostgres } from './postgresMigrate.js'
import { retrieverAvailable, getRetrieverMetrics, closeRetriever } from './retriever.js'
import { createEmailService } from './services/emailService.js'
import { createAuthToken, hashAuthToken, isAuthToken } from './services/authTokens.js'
import { publicUser, publicAccount, getAccount } from './services/accountView.js'
import { writeAudit } from './services/auditLog.js'
import { modelConfigured, PROVIDER_NAME } from './services/modelProvider.js'
import { recordRequest, recordError } from './services/monitoring.js'
import { createAuthRouter } from './routes/auth.js'
import { goalRoutes } from './routes/goals.js'
import { roadmapRoutes } from './routes/roadmaps.js'
import { adminRoutes } from './routes/admin.js'
import { sessionRoutes } from './routes/sessions.js'
import { forestRoutes } from './routes/forest.js'
import { shopRoutes } from './routes/shop.js'
import { rankedRoutes } from './routes/ranked.js'
import { coachRoutes, chatRoutes } from './routes/chat.js'
import { statsRoutes } from './routes/stats.js'
import { accountRoutes } from './routes/account.js'
import { miscRoutes } from './routes/misc.js'
import { loadConfig } from './config.js'
import { buildHealthReport, publicHealthReport } from './health.js'
import { PostgresRateLimitStore } from './services/rateLimitStore.js'

import {
  requestLogger,
  securityHeaders,
  rateLimit,
  resetRateLimit,
  csrfProtect,
  authOriginGuard,
  setCsrfCookie,
  CSRF_COOKIE,
  log,
  setRateLimitStore,
  getRateLimitStoreKind,
} from './security.js'

const MAX_PASSWORD_LENGTH = 128
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const DUMMY_PASSWORD_HASH = await bcrypt.hash('timberloop-timing-equalizer', 12)
const emailService = createEmailService()

// Validate and resolve startup configuration (see config.js).
const CONFIG = loadConfig(process.env)
const PORT = CONFIG.port
const IS_PROD = CONFIG.isProd
const APP_BASE_URL = CONFIG.appBaseUrl
const appBaseUrl = new URL(APP_BASE_URL)
const CORS_ORIGINS = CONFIG.corsOrigins

// CSRF is enforced on mutating requests; disable via env for dev automation.
const CSRF_ENABLED = CONFIG.csrfEnabled

// ── Token hashing (token is only ever compared; hash at rest) ─────────────
const hashFor = (token) => createHash('sha256').update(token).digest('hex')
const tokenTTLMs = 1000 * 60 * 60 * 24 * 7 // 7 days
const authTokenTtlMs = 1000 * 60 * 60

// ── App + global security middleware ─────────────────────────────────────
const app = express()
app.set('trust proxy', 1)
app.disable('x-powered-by')
app.use(cors({ origin: CORS_ORIGINS, credentials: true }))
app.use(requestLogger)
app.use((req, res, next) => {
  res.on('finish', () => recordRequest(res.statusCode))
  next()
})
app.use(securityHeaders)
app.use((req, res, next) => {
  // Parse cookies into req.cookies (used by CSRF + auth).
  req.cookies = cookie.parse(req.headers.cookie || '')
  next()
})
app.use(rateLimit('general'))

// Per-route / per-method body size control: the webcam carrier applies
// ONLY to its own route; everything else stays small (DoS mitigation).
const jsonBig = bodyParser.json({ limit: '2mb' })
const jsonSmall = bodyParser.json({ limit: '100kb' })
const urlencoded = bodyParser.urlencoded({ extended: true, limit: '100kb' })

// Global small-json parser (overridden by jsonBig on the webcam route).
app.use(jsonSmall)
app.use(urlencoded)

// Global CSRF enforcement on mutating requests, except the first-time auth
// routes where no CSRF cookie exists yet.
app.use((req, res, next) => {
  const path = req.path || (req.url || '').split('?')[0]
  const isAuthBoot = [
    '/api/auth/register',
    '/api/auth/login',
    '/api/auth/verify-email',
    '/api/auth/resend-verification',
    '/api/auth/forgot-password',
    '/api/auth/reset-password',
    '/api/health',
  ].includes(path)
  if (isAuthBoot) return next()
  if (!CSRF_ENABLED) return next()
  return csrfProtect(req, res, next)
})

const cookieName = 'ff_session'

// Read the bearer token either from the Authorization header (legacy/dev/test)
// or from the HttpOnly ff_session cookie set at login.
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

  const user = await queryOne('SELECT * FROM users WHERE id = $1', [session.user_id])
  if (!user) return res.status(401).json({ error: 'invalid_token', message: 'Session invalid or expired.' })

  req.user = user
  req.token = token
  next()
}

// Keep the Express route factory signature explicit (routes receive next()).
function wrap(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next)
}

// Set the HttpOnly session cookie; in production (behind TLS) Secure is set.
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

if (IS_POSTGRES) await migratePostgres()
else migrate()
if (CONFIG.rateLimitStore === 'postgres') {
  setRateLimitStore(new PostgresRateLimitStore({ queryOne, execute }))
}
console.log(`[server] schema up to date; db=${DB_PATH}`)
console.log(`[server] rate-limit store: ${getRateLimitStoreKind()}`)
console.log(`[server] coaching knowledge retrieval ${retrieverAvailable() ? 'AVAILABLE' : 'UNAVAILABLE'}`)

// ── Health ────────────────────────────────────────────────────────────────
app.get('/api/health', async (req, res) => {
  // Bootstrap the CSRF cookie here too: a session restored from its HttpOnly
  // cookie (or one from before a cookie rename) may not have a CSRF cookie yet.
  setCsrfCookie(res, req.cookies && req.cookies[CSRF_COOKIE])
  const retrieverMetrics = getRetrieverMetrics()
  const report = await buildHealthReport({
    checkDb: () => query('SELECT 1 AS ok'),
    retrieverAvailable: retrieverAvailable(),
    retrieverBackend: retrieverMetrics.backend,
    knowledgeVectors: retrieverMetrics.indexedVectors,
    modelProvider: modelConfigured ? PROVIDER_NAME : 'ollama-local',
  })
  // Production health stays minimal: status only. Internal details (database
  // type, vector count, model provider, uptime) remain in development.
  const payload = publicHealthReport(report, { isProd: IS_PROD })
  res.status(report.status === 'ok' ? 200 : 503).json(payload)
})

// ── Auth helper: lockout bookkeeping ────────────────────────────────────
async function authAttemptCount(email) {
  const cutoff = new Date(Date.now() - 15 * 60 * 1000).toISOString()
  const row = await queryOne('SELECT COUNT(*) AS c FROM auth_attempts WHERE email = $1 AND success = 0 AND created_at > $2', [email, cutoff])
  return row ? Number(row.c) : 0
}
async function recordAuthAttempt(email, ip, success) {
  await execute('INSERT INTO auth_attempts (id, email, ip, success, created_at) VALUES ($1, $2, $3, $4, $5)',
    [randomUUID(), email, ip, success ? 1 : 0, new Date().toISOString()])
}

const verificationAck = 'If the address can be used, we will send an email with next steps.'
const guardAuthOrigin = authOriginGuard(CORS_ORIGINS)
app.use('/api/auth', createAuthRouter({
  guardOrigin: guardAuthOrigin,
  limit: rateLimit,
  wrap,
  requireAuth,
  emailService,
  verificationAck,
  emailPattern: EMAIL_PATTERN,
  maxPasswordLength: MAX_PASSWORD_LENGTH,
  dummyPasswordHash: DUMMY_PASSWORD_HASH,
  bcrypt,
  randomUUID,
  queryOne,
  execute,
  withTransaction,
  createAuthToken,
  hashAuthToken,
  isAuthToken,
  hashSessionToken: hashFor,
  tokenTtlMs: tokenTTLMs,
  authTokenTtlMs,
  isProduction: IS_PROD,
  publicUser,
  publicAccount,
  getAccount,
  setSessionCookie,
  csrfCookie: CSRF_COOKIE,
  resetRateLimit,
  authAttemptCount,
  recordAuthAttempt,
  writeAudit,
  log,
  makeEmailLink(kind, token) {
    const url = new URL('/auth/email-action', appBaseUrl)
    url.searchParams.set('kind', kind)
    url.searchParams.set('token', token)
    return url.toString()
  },
}))

// ── Domain routes ─────────────────────────────────────────────────────────
app.use('/api', accountRoutes(requireAuth, rateLimit))
app.use('/api/session', sessionRoutes(requireAuth, rateLimit))
app.use('/api/forest', forestRoutes(requireAuth))
app.use('/api/shop', shopRoutes(requireAuth, rateLimit))
app.use('/api/ranked', rankedRoutes(requireAuth, rateLimit))
app.use('/api/coach', coachRoutes(requireAuth))
app.use('/api/chat', chatRoutes(requireAuth, rateLimit))
app.use('/api/stats', statsRoutes(requireAuth, rateLimit))
app.use('/api', miscRoutes(requireAuth, rateLimit, jsonBig))
app.use('/api/goals', goalRoutes(requireAuth, rateLimit))
app.use('/api/roadmaps', roadmapRoutes(requireAuth, rateLimit))
app.use('/api/admin', adminRoutes(requireAuth, rateLimit))

// ── 404 + error handler ───────────────────────────────────────────────────
app.use((_req, res) => res.status(404).json({ error: 'not_found', message: 'Route not found.' }))
app.use((err, _req, res, _next) => {
  recordError()
  log('error', 'unhandled_error', { message: err?.message, stack: IS_PROD ? undefined : err?.stack })
  res.status(err.status || 500).json({ error: 'server_error', message: 'Unexpected server error.' })
})

// ── Process containment ───────────────────────────────────────────────────
// An unhandled rejection must never take the whole API down.
process.on('unhandledRejection', (reason) => {
  log('error', 'unhandled_rejection', { code: reason?.code })
  if (IS_PROD) void shutdown('unhandledRejection')
})
process.on('uncaughtException', (err) => {
  log('error', 'uncaught_exception', { code: err?.code })
  void shutdown('uncaughtException')
})

const httpServer = app.listen(PORT, () => {
  console.log(`[server] Timberloop backend listening on http://localhost:${PORT}`)
  console.log(`[server] CORS allowed origins: ${CORS_ORIGINS.join(', ')}`)
  console.log(`[server] Health: GET http://localhost:${PORT}/api/health`)
})

let shutdownStarted = false
async function shutdown(signal) {
  if (shutdownStarted) return
  shutdownStarted = true
  log('info', 'server_shutdown_started', { signal })
  const forceExit = setTimeout(() => process.exit(1), 10_000)
  forceExit.unref()
  httpServer.close(async (err) => {
    if (err) log('error', 'server_shutdown_http_error', { code: err.code })
    try {
      await Promise.allSettled([closeDatabase(), closeRetriever()])
      emailService?.close()
    } finally {
      clearTimeout(forceExit)
      process.exit(err ? 1 : 0)
    }
  })
}

process.once('SIGTERM', () => void shutdown('SIGTERM'))
process.once('SIGINT', () => void shutdown('SIGINT'))
