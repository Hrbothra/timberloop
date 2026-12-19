/* global process, console, fetch, AbortSignal, setTimeout */
/**
 * security-smoke.mjs — end-to-end security checks against a throwaway server.
 *
 * Boots server/index.js on a temp SQLite database and exercises the controls
 * the app claims to have: HttpOnly session cookies, CSRF double-submit,
 * authentication/authorization scoping, cross-user idempotency isolation,
 * input validation, security headers, CORS, and per-route rate limits.
 *
 * Run from 04-FRONTEND/server:  npm run test:security:smoke
 * The database lives in the OS temp directory and is deleted afterwards.
 */
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'

const SERVER_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const PORT = Number(process.env.SECURITY_TEST_PORT || 3311)
const BASE = `http://127.0.0.1:${PORT}`
const TMP = mkdtempSync(path.join(tmpdir(), 'timberloop-security-'))
const DB_PATH = path.join(TMP, 'security.db')

const child = spawn(process.execPath, ['index.js'], {
  cwd: SERVER_DIR,
  env: {
    ...process.env,
    NODE_ENV: 'test',
    PORT: String(PORT),
    FF_DB_PATH: DB_PATH,
    FF_EXPOSE_BEARER: 'off',
    FF_CSRF: 'on',
    DB_HOST: 'localhost',
    DB_PORT: '5432',
    DB_NAME: 'timberloop',
    DB_USER: 'postgres',
    DB_PASS: 'postgres',
  },
  stdio: ['ignore', 'pipe', 'pipe'],
})

let serverLog = ''
child.stdout.on('data', (d) => { serverLog += d.toString() })
child.stderr.on('data', (d) => { serverLog += d.toString() })

function stopServer() {
  if (process.platform === 'win32') {
    spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
  } else {
    child.kill('SIGKILL')
  }
}

class HttpClient {
  cookies = new Map()

  async request(route, { method = 'GET', body, csrfToken, headers = {} } = {}) {
    const h = { Accept: 'application/json', ...headers }
    if (body !== undefined) h['Content-Type'] = 'application/json'
    if (this.cookies.size) h.Cookie = [...this.cookies].map(([k, v]) => `${k}=${v}`).join('; ')
    if (!['GET', 'HEAD', 'OPTIONS'].includes(method) && csrfToken !== null) {
      const token = csrfToken ?? this.cookies.get('timberloop-csrf')
      if (token) h['x-csrf-token'] = token
    }
    let res
    try {
      res = await fetch(BASE + route, {
        method,
        headers: h,
        body: body === undefined ? undefined : JSON.stringify(body),
        signal: AbortSignal.timeout(10_000),
      })
    } catch (err) {
      throw new Error(`${method} ${route} failed: ${err.message}`)
    }
    for (const raw of res.headers.getSetCookie?.() || []) {
      const [pair, ...attrs] = raw.split(';')
      const eq = pair.indexOf('=')
      if (eq < 0) continue
      const name = pair.slice(0, eq).trim()
      const value = pair.slice(eq + 1).trim()
      const expired = value === '' || attrs.some((a) => /expires=thu, 01 jan 1970/i.test(a.trim()))
      if (expired) this.cookies.delete(name)
      else this.cookies.set(name, value)
    }
    const text = await res.text()
    let data = null
    try { data = JSON.parse(text) } catch { data = text }
    return { res, data, setCookies: res.headers.getSetCookie?.() || [] }
  }
}

async function waitForHealth() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`${BASE}/api/health`, { signal: AbortSignal.timeout(1500) })
      if (res.ok) return
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 500))
  }
  throw new Error(`Server did not become healthy.\n${serverLog.slice(-3000)}`)
}

const results = []
async function check(name, fn) {
  try {
    await fn()
    results.push({ name, ok: true })
    console.log(`PASS  ${name}`)
  } catch (err) {
    results.push({ name, ok: false, error: err.message })
    console.log(`FAIL  ${name}\n      ${err.message}`)
  }
}

let anon, a, b
let userA, userB
let convA, sessionA, goalA

try {
  await waitForHealth()

  await check('security headers are present', async () => {
    const res = await fetch(`${BASE}/api/health`)
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff')
    assert.equal(res.headers.get('x-frame-options'), 'DENY')
    assert.equal(res.headers.get('referrer-policy'), 'strict-origin-when-cross-origin')
    assert.match(res.headers.get('content-security-policy') || '', /default-src 'self'/)
    assert.match(res.headers.get('permissions-policy') || '', /camera=\(self\)/)
    assert.equal(res.headers.get('x-powered-by'), null)
  })

  await check('CORS rejects unknown origins and allows configured ones', async () => {
    const evil = await fetch(`${BASE}/api/health`, { headers: { Origin: 'https://evil.example' } })
    assert.equal(evil.headers.get('access-control-allow-origin'), null)
    const allowed = await fetch(`${BASE}/api/health`, { headers: { Origin: 'http://localhost:5173' } })
    assert.equal(allowed.headers.get('access-control-allow-origin'), 'http://localhost:5173')
    assert.equal(allowed.headers.get('access-control-allow-credentials'), 'true')
  })

  anon = new HttpClient()
  await check('unauthenticated data routes return 401', async () => {
    assert.equal((await anon.request('/api/user/me')).res.status, 401)
    assert.equal((await anon.request('/api/forest/trees')).res.status, 401)
    assert.equal((await anon.request('/api/chat/conversations')).res.status, 401)
  })

  await check('registration rejects malformed input', async () => {
    const weak = await anon.request('/api/auth/register', {
      method: 'POST',
      body: { email: 'weak@example.test', password: 'short' },
    })
    assert.equal(weak.res.status, 400)
    assert.equal(weak.data.error, 'weak_password')

    const badEmail = await anon.request('/api/auth/register', {
      method: 'POST',
      body: { email: 'not-an-email', password: 'long-enough-password' },
    })
    assert.equal(badEmail.res.status, 400)
    assert.equal(badEmail.data.error, 'invalid_email')
  })

  await check('registration sets HttpOnly session cookie and no bearer token', async () => {
    a = new HttpClient()
    const { res, data, setCookies } = await a.request('/api/auth/register', {
      method: 'POST',
      body: { email: 'security-a@example.test', password: 'correct-horse-battery-staple', username: 'Security A' },
    })
    assert.equal(res.status, 201, JSON.stringify(data))
    assert.equal(data.token, undefined, 'bearer token must not be returned by default')
    userA = data.user
    assert.ok(userA.id)
    assert.equal(userA.password_hash, undefined)

    const sessionCookie = setCookies.find((c) => c.startsWith('ff_session='))
    const csrfCookie = setCookies.find((c) => c.startsWith('timberloop-csrf='))
    assert.ok(sessionCookie, 'session cookie missing')
    assert.match(sessionCookie, /HttpOnly/i)
    assert.match(sessionCookie, /SameSite=Lax/i)
    assert.ok(csrfCookie, 'csrf cookie missing')
    assert.doesNotMatch(csrfCookie, /HttpOnly/i)
  })

  await check('session cookie authenticates the account', async () => {
    const { res, data } = await a.request('/api/user/me')
    assert.equal(res.status, 200)
    assert.equal(data.user.email, 'security-a@example.test')
    assert.equal(data.user.password_hash, undefined)
  })

  await check('mutations require a matching CSRF token', async () => {
    const noToken = await a.request('/api/chat/conversation', {
      method: 'POST',
      body: {},
      csrfToken: null,
    })
    assert.equal(noToken.res.status, 403)

    const wrongToken = await a.request('/api/chat/conversation', {
      method: 'POST',
      body: {},
      csrfToken: 'wrong-token',
    })
    assert.equal(wrongToken.res.status, 403)

    const ok = await a.request('/api/chat/conversation', { method: 'POST', body: { title: 'Private A' } })
    assert.equal(ok.res.status, 201, JSON.stringify(ok.data))
    convA = ok.data.conversation.id
  })

  await check('second account is isolated from the first', async () => {
    b = new HttpClient()
    const { res, data } = await b.request('/api/auth/register', {
      method: 'POST',
      body: { email: 'security-b@example.test', password: 'correct-horse-battery-staple', username: 'Security B' },
    })
    assert.equal(res.status, 201, JSON.stringify(data))
    userB = data.user

    assert.equal((await b.request(`/api/chat/conversation/${convA}`)).res.status, 404)

    const start = await a.request('/api/session/start', { method: 'POST', body: { durationMinutes: 25 } })
    assert.equal(start.res.status, 201, JSON.stringify(start.data))
    sessionA = start.data.session.id
    assert.equal((await b.request(`/api/session/${sessionA}`)).res.status, 404)

    const goal = await a.request('/api/goals', {
      method: 'POST',
      body: { title: 'A private goal', description: 'owner only', category: 'learning', target_date: '2026-12-31', priority: 1 },
    })
    assert.equal(goal.res.status, 201, JSON.stringify(goal.data))
    goalA = goal.data.goal.id

    assert.equal((await b.request(`/api/goals/${goalA}`)).res.status, 404)
    assert.equal((await b.request(`/api/goals/${goalA}`, { method: 'PATCH', body: { title: 'stolen' } })).res.status, 404)
    assert.equal((await b.request(`/api/goals/${goalA}`, { method: 'DELETE' })).res.status, 404)
  })

  await check('offline-sync idempotency keys are scoped per user', async () => {
    const first = await a.request('/api/sync/offline-session', {
      method: 'POST',
      body: { idempotencyKey: 'shared-replay-key', payload: { marker: 'A' } },
    })
    assert.equal(first.res.status, 201, JSON.stringify(first.data))

    const crossUser = await b.request('/api/sync/offline-session', {
      method: 'POST',
      body: { idempotencyKey: 'shared-replay-key', payload: { marker: 'B' } },
    })
    assert.equal(crossUser.res.status, 201, JSON.stringify(crossUser.data))
    assert.notEqual(crossUser.data.id, first.data.id)
    assert.equal(crossUser.data.status, 'accepted')

    const replay = await b.request('/api/sync/offline-session', {
      method: 'POST',
      body: { idempotencyKey: 'shared-replay-key', payload: { marker: 'B' } },
    })
    assert.equal(replay.res.status, 200)
    assert.equal(replay.data.status, 'duplicate')
    assert.equal(replay.data.id, crossUser.data.id)
  })

  await check('shop idempotency keys are scoped per user', async () => {
    const db = new DatabaseSync(DB_PATH)
    db.prepare('UPDATE accounts SET xp = 500 WHERE user_id = ?').run(userA.id)
    db.prepare('UPDATE accounts SET xp = 500 WHERE user_id = ?').run(userB.id)
    db.close()

    const inventory = await a.request('/api/shop/inventory')
    assert.equal(inventory.res.status, 200)
    const item = inventory.data.inventory.find((i) => i.cost > 0 && i.cost <= 100)
    assert.ok(item, 'no affordable paid species in catalog')

    const buyA = await a.request('/api/shop/buy', {
      method: 'POST',
      body: { itemId: item.id, idempotencyKey: 'shared-buy-key' },
    })
    assert.equal(buyA.res.status, 200, JSON.stringify(buyA.data))
    assert.equal(buyA.data.purchase.user_id, userA.id)

    const buyB = await b.request('/api/shop/buy', {
      method: 'POST',
      body: { itemId: item.id, idempotencyKey: 'shared-buy-key' },
    })
    assert.equal(buyB.res.status, 200, JSON.stringify(buyB.data))
    assert.equal(buyB.data.purchase.user_id, userB.id)
    assert.notEqual(buyB.data.purchase.id, buyA.data.purchase.id)
  })

  await check('session failure rejects non-string ids safely', async () => {
    const { res, data } = await a.request('/api/session/fail', {
      method: 'POST',
      body: { id: { $ne: null }, reason: 'safety-check' },
    })
    assert.equal(res.status, 400, JSON.stringify(data))
    assert.equal(data.error, 'invalid_session_id')
  })

  await check('session completion is idempotent and ignores client rewards', async () => {
    const first = await a.request('/api/session/complete', {
      method: 'POST',
      body: { id: sessionA, activeFocusSeconds: 5, xp: 9999, cosmetics: 9999 },
    })
    assert.equal(first.res.status, 200, JSON.stringify(first.data))
    assert.equal(first.data.session.status, 'completed')
    assert.ok(first.data.rewards.xp <= 30, `reward exceeded contract: ${first.data.rewards.xp}`)

    const again = await a.request('/api/session/complete', {
      method: 'POST',
      body: { id: sessionA, activeFocusSeconds: 5, xp: 9999, cosmetics: 9999 },
    })
    assert.equal(again.res.status, 200, JSON.stringify(again.data))
    assert.equal(again.data.rewards.xp, first.data.rewards.xp)
    assert.equal(again.data.rewards.cosmeticCurrency, first.data.rewards.cosmeticCurrency)
  })

  await check('SQL injection payloads in query strings are inert', async () => {
    const leaderboard = await a.request(
      '/api/ranked/leaderboard?orderBy=' + encodeURIComponent('rating DESC; DROP TABLE users; --'),
    )
    assert.equal(leaderboard.res.status, 200, JSON.stringify(leaderboard.data))
    assert.equal(leaderboard.data.orderBy, 'xp')

    // The goals list whitelists status values, so the payload is a 400 rather
    // than being interpolated into SQL.
    const goals = await a.request('/api/goals?status=' + encodeURIComponent("' OR 1=1 --"))
    assert.equal(goals.res.status, 400, JSON.stringify(goals.data))
    assert.equal(goals.data.error, 'validation')
  })

  await check('malformed JSON returns a generic 400', async () => {
    const malformed = await fetch(`${BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: '{"email":',
    })
    assert.equal(malformed.status, 400)
    const text = await malformed.text()
    assert.doesNotMatch(text, /stack|at Object\./i)
  })

  await check('oversized request bodies are rejected', async () => {
    const huge = await a.request('/api/chat/message', {
      method: 'POST',
      body: { conversationId: convA, content: 'x'.repeat(150_000) },
    })
    assert.equal(huge.res.status, 413, JSON.stringify(huge.data).slice(0, 200))
  })

  await check('oversized chat messages are rejected', async () => {
    const { res, data } = await a.request('/api/chat/message', {
      method: 'POST',
      body: { conversationId: convA, content: 'x'.repeat(4001) },
    })
    assert.equal(res.status, 400)
    assert.equal(data.error, 'message_too_long')
  })

  await check('logout revokes the session', async () => {
    const before = await a.request('/api/auth/logout', { method: 'POST' })
    assert.equal(before.res.status, 200, JSON.stringify(before.data))
    assert.equal((await a.request('/api/user/me')).res.status, 401)
  })

  await check('chat requests are rate limited', async () => {
    let saw429 = false
    for (let i = 0; i < 45 && !saw429; i++) {
      const { res } = await b.request('/api/chat/message', {
        method: 'POST',
        body: { conversationId: 'missing', content: '' },
      })
      if (res.status === 429) saw429 = true
    }
    assert.ok(saw429, 'chat endpoint never returned 429')
  })

  await check('shop requests are rate limited', async () => {
    let saw429 = false
    for (let i = 0; i < 40 && !saw429; i++) {
      const { res } = await b.request('/api/shop/buy', {
        method: 'POST',
        body: { itemId: 'does-not-exist' },
      })
      if (res.status === 429) saw429 = true
    }
    assert.ok(saw429, 'shop endpoint never returned 429')
  })

  await check('authentication endpoints are rate limited', async () => {
    let saw429 = false
    for (let i = 0; i < 14 && !saw429; i++) {
      const { res } = await anon.request('/api/auth/login', {
        method: 'POST',
        body: { email: 'bruteforce@example.test', password: 'wrong-password' },
      })
      if (res.status === 429) saw429 = true
    }
    assert.ok(saw429, 'auth endpoint never returned 429')
  })
} finally {
  stopServer()
  try { rmSync(TMP, { recursive: true, force: true }) } catch { /* best effort */ }
}

const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} security checks passed`)
if (failed.length) {
  console.error('\nFailed checks:')
  for (const f of failed) console.error(`- ${f.name}: ${f.error}`)
  const errorLines = serverLog.split('\n').filter((l) => /unhandled|uncaught|error|warn/i.test(l))
  console.error(`\nServer error lines:\n${errorLines.slice(-20).join('\n') || '(none)'}`)
  console.error(`\nServer log tail:\n${serverLog.slice(-4000)}`)
  process.exitCode = 1
}
