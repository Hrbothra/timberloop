/**
 * security.js — self-contained hardening for the Timberloop server.
 *
 * Implemented without external npm dependencies so it runs anywhere the app
 * runs (no install step, offline-safe). Provides:
 *   - In-memory sliding-window rate limiter
 *   - Security response headers (CSP, HSTS, frame/type/referrer) via securityHeaders
 *   - CSRF double-submit middleware (token cookie + X-CSRF-Token header validation)
 *   - Structured request/response logging (audit trail with request id)
 */

import { randomBytes, randomUUID } from 'node:crypto'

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
/* Rate limiting (in-memory sliding window)                                   */
/* -------------------------------------------------------------------------- */

class WindowLimiter {
  constructor(windowMs = 60_000, max = 120) {
    this.windowMs = windowMs
    this.max = max
    this.hits = new Map() // key -> number[timestamps]
  }

  /** Get current Map size for monitoring. */
  getMapSize() {
    return this.hits.size
  }

  /** Get approximate memory usage (entries * avg timestamps per key). */
  getMemoryUsage() {
    let total = 0
    for (const timestamps of this.hits.values()) {
      total += timestamps.length
    }
    return total
  }

  hit(key) {
    const now = Date.now()
    const cutoff = now - this.windowMs
    const seen = (this.hits.get(key) || []).filter((t) => t > cutoff)
    seen.push(now)
    this.hits.set(key, seen)
    if (this.hits.size > 10_000) {
      for (const [k, v] of this.hits) {
        if (!v.some((t) => t > cutoff)) this.hits.delete(k)
      }
    }
    return seen.length
  }

  reset(key) {
    this.hits.delete(key)
  }
}

const buckets = {
  general: new WindowLimiter(60_000, 300),
  auth: new WindowLimiter(60_000, 10),
  shop: new WindowLimiter(60_000, 30),
  ranked: new WindowLimiter(60_000, 20),
  chat: new WindowLimiter(60_000, 40),
  webcam: new WindowLimiter(60_000, 60),
}

/**
 * IP/user-based rate limiting. Routes may pass an explicit bucket.
 */
export function rateLimit(bucket = 'general') {
  const limiter = buckets[bucket] || buckets.general
  return (req, res, next) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown'
    const key = req.user && req.user.id ? `${bucket}:${req.user.id}` : `${bucket}:${ip}`
    const count = limiter.hit(key)
    res.setHeader('X-RateLimit-Limit', String(limiter.max))
    res.setHeader('X-RateLimit-Remaining', String(Math.max(0, limiter.max - count)))
    if (count > limiter.max) {
      return res.status(429).json({
        error: 'rate_limited',
        message: 'Too many requests. Please slow down and try again shortly.',
        retryAfterSec: Math.ceil(limiter.windowMs / 1000),
      })
    }
    next()
  }
}

/** Allow server code to clear limit state for a key (e.g., after login). */
export function resetRateLimit(bucket, key) {
  const limiter = buckets[bucket]
  if (limiter) limiter.reset(key)
}

/* -------------------------------------------------------------------------- */
/* Security headers                                                           */
/* -------------------------------------------------------------------------- */

const BASE_CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "frame-src https://open.spotify.com",
  "media-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ')

export function securityHeaders(req, res, next) {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()')
  res.setHeader('Content-Security-Policy', BASE_CSP)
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
  let totalSize = 0
  const bucketSizes = {}
  for (const [key, limiter] of Object.entries(buckets)) {
    bucketSizes[key] = limiter.getMapSize()
    totalSize += limiter.getMapSize()
  }
  return {
    totalEntries: totalSize,
    bucketSizes,
    windowMs: 60_000,
    maxPerBucket: Object.values(buckets).map((b) => b.max),
    isOverLimit: totalSize > 10_000
  }
}
