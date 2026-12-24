import { describe, expect, it } from 'vitest'
import { authOriginGuard, buildCsp, rateLimit, requestLogger, securityHeaders, setRateLimitStore } from '../security.js'

function response() {
  return {
    headers: {},
    statusCode: 200,
    setHeader(name, value) { this.headers[name] = value },
    status(code) { this.statusCode = code; return this },
    json(body) { this.body = body; return this },
    on() {},
  }
}

describe('auth origin guard', () => {
  const guard = authOriginGuard(['https://app.example.test'])

  it('allows configured and same-origin browser requests', () => {
    for (const req of [
      { headers: { origin: 'https://app.example.test', host: 'api.example.test' } },
      { headers: { origin: 'https://api.example.test', host: 'api.example.test' }, protocol: 'https' },
      { headers: {}, protocol: 'https' },
    ]) {
      let continued = false
      guard(req, response(), () => { continued = true })
      expect(continued).toBe(true)
    }
  })

  it('rejects untrusted and cross-site auth requests', () => {
    for (const req of [
      { headers: { origin: 'https://attacker.example.test' } },
      { headers: { 'sec-fetch-site': 'cross-site' } },
    ]) {
      const res = response()
      guard(req, res, () => {})
      expect(res.statusCode).toBe(403)
    }
  })
})

it('uses strict style-src in production and allows inline styles only in development', () => {
  const prod = buildCsp({ isProd: true })
  expect(prod).toContain("style-src 'self';")
  expect(prod).not.toContain('unsafe-inline')
  expect(prod).toContain("script-src 'self'")
  expect(buildCsp({ isProd: false })).toContain("style-src 'self' 'unsafe-inline'")
})

it('sends the built CSP header on responses', () => {
  const res = response()
  securityHeaders({}, res, () => {})
  expect(res.headers['Content-Security-Policy']).toBe(buildCsp({ isProd: false }))
  expect(res.headers['X-Content-Type-Options']).toBe('nosniff')
})

it('generates a request ID instead of reflecting a caller-supplied value', () => {
  const req = { headers: { 'x-request-id': 'spoofed' }, originalUrl: '/api/health', method: 'GET' }
  const res = response()
  requestLogger(req, res, () => {})
  expect(req.id).not.toBe('spoofed')
  expect(res.headers['X-Request-Id']).toBe(req.id)
})

describe('rate limiter store fallback', () => {
  it('counts and limits in local memory when the shared store fails', () => {
    const req = { ip: '198.51.100.77', headers: {} }
    setRateLimitStore({
      kind: 'failing',
      hit() { throw new Error('shared store offline') },
      reset() {},
    })
    try {
      const first = response()
      let continued = false
      rateLimit('auth')(req, first, () => { continued = true })
      expect(continued).toBe(true)
      expect(first.headers['X-RateLimit-Limit']).toBe('10')
      expect(first.headers['X-RateLimit-Remaining']).toBe('9')

      for (let i = 0; i < 9; i++) {
        let nextCalled = false
        rateLimit('auth')(req, response(), () => { nextCalled = true })
        expect(nextCalled).toBe(true)
      }
      const blocked = response()
      let blockedNext = false
      rateLimit('auth')(req, blocked, () => { blockedNext = true })
      expect(blockedNext).toBe(false)
      expect(blocked.statusCode).toBe(429)
      expect(blocked.body.error).toBe('rate_limited')
    } finally {
      setRateLimitStore(null)
    }
  })
})
