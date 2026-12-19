import { describe, expect, it } from 'vitest'
import { authOriginGuard, requestLogger } from '../security.js'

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

it('generates a request ID instead of reflecting a caller-supplied value', () => {
  const req = { headers: { 'x-request-id': 'spoofed' }, originalUrl: '/api/health', method: 'GET' }
  const res = response()
  requestLogger(req, res, () => {})
  expect(req.id).not.toBe('spoofed')
  expect(res.headers['X-Request-Id']).toBe(req.id)
})
