import pg from 'pg'
import { afterEach, describe, expect, it } from 'vitest'
import { MemoryRateLimitStore, PostgresRateLimitStore } from '../services/rateLimitStore.js'
import { execute, queryOne } from '../databaseService.js'
import { rateLimit, rateLimiterStatus, resetRateLimit, setRateLimitStore } from '../security.js'

async function pgAvailable() {
  const url =
    process.env.RETRIEVAL_PG_URL ||
    (process.env.DB_HOST
      ? `postgres://${encodeURIComponent(process.env.DB_USER || 'postgres')}:${encodeURIComponent(process.env.DB_PASS || process.env.DB_PASSWORD || '')}@${process.env.DB_HOST}:${process.env.DB_PORT || 5432}/${process.env.DB_NAME || 'timberloop'}`
      : null)
  if (!url) return false
  const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 2000 })
  try {
    await client.connect()
    await client.end()
    return true
  } catch {
    try { await client.end() } catch { /* already closed */ }
    return false
  }
}

function mockResponse() {
  return {
    headers: {},
    statusCode: 200,
    body: null,
    setHeader(name, value) { this.headers[name] = value },
    status(code) { this.statusCode = code; return this },
    json(body) { this.body = body; return this },
  }
}

afterEach(() => {
  setRateLimitStore(null)
})

describe('memory rate-limit store', () => {
  it('counts hits inside a sliding window and expires old hits', () => {
    const store = new MemoryRateLimitStore()
    expect(store.hit('k', 1000, 1000)).toBe(1)
    expect(store.hit('k', 1000, 1500)).toBe(2)
    expect(store.hit('k', 1000, 2500)).toBe(1)
    expect(store.getMapSize()).toBe(1)
  })

  it('resets a single key', () => {
    const store = new MemoryRateLimitStore()
    store.hit('k', 1000, 1000)
    store.hit('k', 1000, 1100)
    store.reset('k')
    expect(store.hit('k', 1000, 1200)).toBe(1)
  })
})

describe('rateLimit middleware with an external store', () => {
  it('returns 429 once a shared store reports more than the bucket maximum', async () => {
    setRateLimitStore({
      kind: 'fake',
      hit: async () => 41,
      reset: async () => {},
    })
    const middleware = rateLimit('chat')
    const res = mockResponse()
    let nextCalled = false
    middleware({ ip: '10.0.0.1', headers: {} }, res, () => { nextCalled = true })
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(nextCalled).toBe(false)
    expect(res.statusCode).toBe(429)
    expect(res.body.error).toBe('rate_limited')
    expect(res.headers['X-RateLimit-Limit']).toBe('40')
    expect(rateLimiterStatus().store).toBe('fake')
  })

  it('allows the request through and logs when the store fails (fail open)', async () => {
    setRateLimitStore({
      kind: 'broken',
      hit: async () => { throw new Error('store down') },
      reset: async () => {},
    })
    const middleware = rateLimit('general')
    const res = mockResponse()
    let nextCalled = false
    middleware({ ip: '10.0.0.2', headers: {} }, res, () => { nextCalled = true })
    await new Promise((resolve) => setTimeout(resolve, 0))
    expect(nextCalled).toBe(true)
    expect(res.statusCode).toBe(200)
  })

  it('calls reset on the shared store without throwing', () => {
    let resetKey = null
    setRateLimitStore({
      kind: 'fake',
      hit: async () => 1,
      reset: async (key) => { resetKey = key },
    })
    resetRateLimit('auth', 'auth:127.0.0.1')
    expect(resetKey).toBe('auth:127.0.0.1')
  })
})

describe.runIf(await pgAvailable())('PostgreSQL rate-limit store', () => {
  it('increments shared counters in the migration table and resets them', async () => {
    const store = new PostgresRateLimitStore({ queryOne, execute })
    const key = `test:${Date.now()}:${Math.random().toString(36).slice(2)}`
    const now = 1_700_000_000_000
    try {
      expect(await store.hit(key, 60_000, now)).toBe(1)
      expect(await store.hit(key, 60_000, now + 5)).toBe(2)
      expect(await store.hit(key, 60_000, now + 10)).toBe(3)
      // Next fixed window starts a fresh count.
      expect(await store.hit(key, 60_000, now + 60_000)).toBe(1)
      await store.reset(key)
      expect(await store.hit(key, 60_000, now + 61_000)).toBe(1)
    } finally {
      await execute('DELETE FROM rate_limit_counters WHERE bucket_key = $1', [key])
    }
  })
})
