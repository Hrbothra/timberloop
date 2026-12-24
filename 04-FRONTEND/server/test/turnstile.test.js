import { describe, expect, it } from 'vitest'
import { verifyTurnstileToken } from '../services/turnstile.js'

const baseEnv = {
  NODE_ENV: 'production',
  TURNSTILE_SECRET: 'secret-value',
  TURNSTILE_HOSTNAMES: 'app.timberloop.test,www.timberloop.test',
}

describe('Cloudflare Turnstile siteverify', () => {
  it('skips cleanly in dev when unconfigured', async () => {
    const res = await verifyTurnstileToken({
      token: '',
      expectedAction: 'login',
      env: { NODE_ENV: 'development' },
    })
    expect(res).toEqual({ ok: true, skipped: true, reason: 'unconfigured' })
  })

  it('fails closed in production when enforced and secret is missing', async () => {
    const res = await verifyTurnstileToken({
      token: 'abc',
      expectedAction: 'login',
      env: { NODE_ENV: 'production', TURNSTILE_ENFORCE: 'true' },
    })
    expect(res.ok).toBe(false)
    expect(res.reason).toBe('missing_secret')
  })

  it('accepts valid success + action + hostname response', async () => {
    const res = await verifyTurnstileToken({
      token: 'valid-token',
      expectedAction: 'signup',
      clientIp: '203.0.113.10',
      env: baseEnv,
      fetchImpl: async () => ({
        ok: true,
        json: async () => ({ success: true, action: 'signup', hostname: 'app.timberloop.test' }),
      }),
    })
    expect(res.ok).toBe(true)
    expect(res.hostname).toBe('app.timberloop.test')
  })

  it('rejects action mismatch, hostname mismatch, oversized token, and network error', async () => {
    const actionFail = await verifyTurnstileToken({
      token: 't',
      expectedAction: 'login',
      env: baseEnv,
      fetchImpl: async () => ({ ok: true, json: async () => ({ success: true, action: 'signup', hostname: 'app.timberloop.test' }) }),
    })
    expect(actionFail.ok).toBe(false)

    const hostFail = await verifyTurnstileToken({
      token: 't',
      expectedAction: 'login',
      env: baseEnv,
      fetchImpl: async () => ({ ok: true, json: async () => ({ success: true, action: 'login', hostname: 'evil.example' }) }),
    })
    expect(hostFail.ok).toBe(false)

    const tooLong = await verifyTurnstileToken({
      token: 'x'.repeat(2049),
      expectedAction: 'login',
      env: baseEnv,
    })
    expect(tooLong.ok).toBe(false)

    const netFail = await verifyTurnstileToken({
      token: 't',
      expectedAction: 'login',
      env: baseEnv,
      fetchImpl: async () => { throw new Error('network down') },
    })
    expect(netFail.ok).toBe(false)
  })
})
