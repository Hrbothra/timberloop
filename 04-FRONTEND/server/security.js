/**
 * security.js — self-contained hardening for the Timberloop server.
 *
 * Implemented without external npm dependencies so it runs anywhere the app
 * runs (no install step, offline-safe). Provides:
 *   - Rate limiting with a pluggable store (in-memory by default; optional
 *     shared PostgreSQL store configured at startup)
 *   - Security response headers (CSP, HSTS, frame/type/referrer) via securityHeaders
 *   - CSRF double-submit middleware (token cookie + X-CSRF-Token header validation)
 *   - Structured request/response logging (audit trail with request id)
 */

import { randomBytes, randomUUID } from 'node:crypto'
import { MemoryRateLimitStore } from './services/rateLimitStore.js'

/* -------------------------------------------------------------------------- */
/* Structured logging                                                         */
/* -------------------------------------------------------------------------- */

const isProd = process.env.NODE_ENV === 'production'

/** Minimal structured logger writing JSON lines to stdout. */
export function log(level, msg, fields = {}) {
  const line = JSON.stringify({
    ts: new Date().toISOString(),
    level,
    msg,
    ...fields,
  })
  console[level === 'error' ? 'error' : 'log'](line)
}

/** Middleware: assign a request id and time the request for the audit trail. */
export function requestLogger(req, res, next) {
  req.id = randomUUID()
  res.setHeader('X-Request-Id', req.id)
  const start = Date.now()
  res.on('finish', () => {
    log('info', 'request', {
      requestId: req.id,
      method: req.method,
      route: req.originalUrl?.split('?')[0] || req.path,
      status: res.statusCode,
      durationMs: Date.now() - start,
    })
  })
  next()
}

export function authOriginGuard(allowedOrigins) {
  const allowed = new Set(allowedOrigins)
  return (req, res, next) => {
    const origin = req.headers.origin
    const fetchSite = req.headers['sec-fetch-site']
    const requestOrigin = req.headers.host ? `${req.protocol || 'http'}://${req.headers.host}` : null
    if ((origin && !allowed.has(origin) && origin !== requestOrigin) || (!origin && fetchSite === 'cross-site')) {
      return res.status(403).json({ error: 'forbidden', message: 'Request origin is not allowed.' })
    }
    next()
  }
}

/* -------------------------------------------------------------------------- */
/* Rate limiting (pluggable store: memory sliding window or PostgreSQL)       */
/* -------------------------------------------------------------------------- */

export const RATE_LIMIT_BUCKETS = {
  general: { windowMs: 60_000, max: 300 },
  auth: { windowMs: 60_000, max: 10 },
  shop: { windowMs: 60_000, max: 30 },
  ranked: { windowMs: 60_000, max: 20 },
  chat: { windowMs: 60_000, max: 40 },
  webcam: { windowMs: 60_000, max: 60 },
}

// Shared external store (e.g. PostgreSQL). Null = per-bucket memory stores.
let sharedStore = null
const memoryStores = new Map()

function storeFor(bucket) {
  if (sharedStore) return sharedStore
  if (!memoryStores.has(bucket)) memoryStores.set(bucket, new MemoryRateLimitStore())
  return memoryStores.get(bucket)
}

/**
 * Replace the rate-limit store (call with null to return to memory stores).
 * A shared store keeps limits across restarts and between API replicas.
 */
export function setRateLimitStore(store) {
  sharedStore = store || null
  if (!sharedStore) memoryStores.clear()
}

export function getRateLimitStoreKind() {
  return sharedStore ? sharedStore.kind : 'memory'
}

function sendLimitResult(req, res, next, count, bucket) {
  const config = RATE_LIMIT_BUCKETS[bucket] || RATE_LIMIT_BUCKETS.general
  res.setHeader('X-RateLimit-Limit', String(config.max))
  res.setHeader('X-RateLimit-Remaining', String(Math.max(0, config.max - count)))
  if (count > config.max) {
    return res.status(429).json({
      error: 'rate_limited',
      message: 'Too many requests. Please slow down and try again shortly.',
      retryAfterSec: Math.ceil(config.windowMs / 1000),
    })
  }
  next()
}

/**
 * Local memory counter used as the fallback store when the shared store
 * fails. It is separate from the default memory store so a shared-store
 * outage never resets the active limits.
 */
function memoryHit(bucketName, key, windowMs) {
  if (!memoryStores.has(bucketName)) memoryStores.set(bucketName, new MemoryRateLimitStore())
  return memoryStores.get(bucketName).hit(key, windowMs)
}

/**
 * IP/user-based rate limiting. Routes may pass an explicit bucket.
 * External stores may return a promise. If the shared store fails, the
 * request is still counted in local memory and limited. If the local
 * fallback also fails, the request is refused with 503 (fail closed).
 */
export function rateLimit(bucket = 'general') {
  const bucketName = RATE_LIMIT_BUCKETS[bucket] ? bucket : 'general'
  const config = RATE_LIMIT_BUCKETS[bucketName]
  return (req, res, next) => {
    const ip = req.ip || req.socket?.remoteAddress || 'unknown'
    const key = req.user && req.user.id ? `${bucketName}:${req.user.id}` : `${bucketName}:${ip}`
    const fallbackToMemory = (err) => {
      log('warn', 'rate_limit_store_error', { bucket: bucketName, code: err?.code })
      try {
        sendLimitResult(req, res, next, memoryHit(bucketName, key, config.windowMs), bucketName)
      } catch (fallbackErr) {
        log('warn', 'rate_limit_fallback_error', { bucket: bucketName, code: fallbackErr?.code })
        res.status(503).json({
          error: 'rate_limit_unavailable',
          message: 'The service is busy. Please try again shortly.',
        })
      }
    }
    let pending
    try {
      pending = storeFor(bucketName).hit(key, config.windowMs)
    } catch (err) {
      return fallbackToMemory(err)
    }
    if (pending && typeof pending.then === 'function') {
      pending.then(
        (count) => sendLimitResult(req, res, next, count, bucketName),
        fallbackToMemory,
      )
      return
    }
    sendLimitResult(req, res, next, pending, bucketName)
  }
}

/** Allow server code to clear limit state for a key (e.g., after login). */
export function resetRateLimit(bucket, key) {
  const store = sharedStore || memoryStores.get(bucket)
  if (!store) return
  try {
    const pending = store.reset(key)
    if (pending && typeof pending.catch === 'function') {
      pending.catch((err) => log('warn', 'rate_limit_store_error', { bucket, code: err?.code }))
    }
  } catch (err) {
    log('warn', 'rate_limit_store_error', { bucket, code: err?.code })
  }
}

/* -------------------------------------------------------------------------- */
/* Security headers                                                           */
/* -------------------------------------------------------------------------- */

/**
 * Build the Content-Security-Policy for an environment.
 * Production uses strict `style-src 'self'`: the built app loads CSS from
 * files and React inline styles go through CSSOM (not blocked by CSP).
 * Development keeps `'unsafe-inline'` because Vite injects raw <style> tags.
 */
export function buildCsp({ isProd: production = isProd } = {}) {
  return [
    "default-src 'self'",
    "script-src 'self' https://challenges.cloudflare.com",
    production ? "style-src 'self'" : "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    "connect-src 'self' https://challenges.cloudflare.com",
    "worker-src 'self' blob:",
    'frame-src https://open.spotify.com https://challenges.cloudflare.com',
    "media-src 'self' blob:",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ].join('; ')
}

export function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()')
  res.setHeader('Content-Security-Policy', buildCsp({ isProd }))
  if (isProd) {
    res.setHeader('Strict-Transport-Security', 'max-age=63072000; includeSubDomains; preload')
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin')
    res.setHeader('Cross-Origin-Resource-Policy', 'same-origin')
  }
  next()
}

/* -------------------------------------------------------------------------- */
/* CSRF double-submit                                                         */
/* -------------------------------------------------------------------------- */

export const CSRF_COOKIE = 'timberloop-csrf'

function csrfToken() {
  return randomBytes(24).toString('hex')
}

/**
 * Issue (or refresh) the CSRF cookie, echoing the value so the SPA can read it
 * (it is intentionally NOT HttpOnly; the session cookie IS HttpOnly).
 */
export function setCsrfCookie(res, existingToken) {
  const token = existingToken || csrfToken()
  res.cookie(CSRF_COOKIE, token, {
    httpOnly: false,
    sameSite: 'lax',
    secure: isProd,
    path: '/',
    // Express' res.cookie expects maxAge in MILLISECONDS. Passing seconds here
    // made the CSRF cookie expire after ~43 minutes while the session cookie
    // lived 7 days, so every signed-in user eventually hit 403 CSRF failures.
    maxAge: 60 * 60 * 24 * 30 * 1000, // 30 days
  })
  return token
}

/**
 * Validate the CSRF cookie/header pair on mutating requests (POST/PUT/PATCH/DELETE).
 */
export function csrfProtect(req, res, next) {
  const method = String(req.method || 'GET').toUpperCase()
  if (['GET', 'HEAD', 'OPTIONS'].includes(method)) return next()
  // Accept the pre-rename cookie token too, so tabs opened before the rename
  // keep working until their next reload issues the new cookie.
  const headerToken = req.headers['x-csrf-token']
  const validTokens = [req.cookies?.[CSRF_COOKIE], req.cookies?.['focus-forge-csrf']].filter(Boolean)
  if (!headerToken || !validTokens.includes(headerToken)) {
    return res.status(403).json({ error: 'forbidden', message: 'CSRF validation failed.' })
  }
  next()
}

/** Random token helper (opaque, for idempotency keys / nonces). */
export function randomToken() {
  return randomUUID().replace(/-/g, '') + randomUUID().replace(/-/g, '')
}

export const __isProd = isProd

/** Rate limiter monitoring status. */
export function rateLimiterStatus() {
  if (sharedStore) {
    return {
      store: sharedStore.kind,
      totalEntries: null,
      bucketSizes: {},
      windowMs: 60_000,
      maxPerBucket: Object.values(RATE_LIMIT_BUCKETS).map((b) => b.max),
      isOverLimit: false,
    }
  }
  let totalSize = 0
  const bucketSizes = {}
  for (const key of Object.keys(RATE_LIMIT_BUCKETS)) {
    const limiter = memoryStores.get(key)
    const size = limiter ? limiter.getMapSize() : 0
    bucketSizes[key] = size
    totalSize += size
  }
  return {
    store: 'memory',
    totalEntries: totalSize,
    bucketSizes,
    windowMs: 60_000,
    maxPerBucket: Object.values(RATE_LIMIT_BUCKETS).map((b) => b.max),
    isOverLimit: totalSize > 10_000,
  }
}
