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
    // Always run these checks on the throwaway SQLite database, even when
    // server/.env has USE_POSTGRES=true for local PostgreSQL development.
    USE_POSTGRES: 'false',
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
    const item = inventory.data.inventory.find((i) => i.cost > 0 && i.cost <= 500)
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

  await check('forest tree planting requires species ownership', async () => {
    const inventory = await a.request('/api/shop/inventory')
    assert.equal(inventory.res.status, 200)
    const unowned = inventory.data.inventory.find((i) => i.cost > 0 && !i.unlocked)
    assert.ok(unowned, 'no unowned paid species in catalog')

    const blocked = await a.request('/api/forest/tree', {
      method: 'POST',
      body: { speciesId: unowned.id, outcome: 'completed', focusMinutes: 25 },
    })
    assert.equal(blocked.res.status, 403, JSON.stringify(blocked.data))
    assert.equal(blocked.data.error, 'species_not_owned')

    const oak = await a.request('/api/forest/tree', {
      method: 'POST',
      body: { speciesId: 'oak', outcome: 'completed', focusMinutes: 25 },
    })
    assert.equal(oak.res.status, 201, JSON.stringify(oak.data))
    assert.equal(oak.data.tree.speciesId, 'oak')
  })

  await check('one tree per session and the server decides the tree stage', async () => {
    const start = await a.request('/api/session/start', { method: 'POST', body: { durationMinutes: 25 } })
    assert.equal(start.res.status, 201, JSON.stringify(start.data))
    const sessionId = start.data.session.id
    const complete = await a.request('/api/session/complete', {
      method: 'POST',
      body: { id: sessionId, activeFocusSeconds: 5 },
    })
    assert.equal(complete.res.status, 200, JSON.stringify(complete.data))

    // The server recorded outcome 'completed'; the client claims 'failed'.
    const first = await a.request('/api/forest/tree', {
      method: 'POST',
      body: { speciesId: 'oak', outcome: 'failed', focusMinutes: 25, sessionId },
    })
    assert.equal(first.res.status, 201, JSON.stringify(first.data))
    assert.equal(first.data.tree.alive, true, 'client outcome must not override the completed session')
    assert.equal(first.data.tree.stage, 'small')

    const retry = await a.request('/api/forest/tree', {
      method: 'POST',
      body: { speciesId: 'oak', outcome: 'completed', focusMinutes: 25, sessionId },
    })
    assert.equal(retry.res.status, 200, JSON.stringify(retry.data))
    assert.equal(retry.data.alreadyPlanted, true)
    assert.equal(retry.data.tree.id, first.data.tree.id)
  })

  await check('self-reported ranked results earn no XP or rating', async () => {
    const before = await a.request('/api/user/me')
    const boardBefore = await a.request('/api/ranked/leaderboard')
    assert.equal(boardBefore.res.status, 200)

    const result = await a.request('/api/ranked/match', {
      method: 'POST',
      body: { outcome: 'win' },
    })
    assert.equal(result.res.status, 201, JSON.stringify(result.data))
    assert.equal(result.data.verified, false)
    assert.equal(result.data.match.xpDelta, 0)
    assert.equal(result.data.rating.old, result.data.rating.new)

    const after = await a.request('/api/user/me')
    assert.equal(after.data.account.xp, before.data.account.xp)
    const boardAfter = await a.request('/api/ranked/leaderboard')
    assert.equal(boardAfter.data.myRating, boardBefore.data.myRating)
  })

  await check('cosmetic titles spend cosmetic currency and can be equipped', async () => {
    const db = new DatabaseSync(DB_PATH)
    db.prepare('UPDATE accounts SET cosmetic_currency = 100 WHERE user_id = ?').run(userA.id)
    db.prepare('UPDATE accounts SET cosmetic_currency = 0 WHERE user_id = ?').run(userB.id)
    db.close()

    const inventory = await a.request('/api/shop/inventory')
    assert.equal(inventory.res.status, 200)
    const catalog = inventory.data.cosmetics?.catalog
    assert.ok(Array.isArray(catalog) && catalog.length >= 1, 'cosmetics catalog missing')
    const cheap = catalog.find((item) => item.cost <= 100)
    assert.ok(cheap, 'no affordable cosmetic item')

    const buy = await a.request('/api/shop/cosmetics/buy', { method: 'POST', body: { itemId: cheap.id } })
    assert.equal(buy.res.status, 201, JSON.stringify(buy.data))
    assert.equal(buy.data.balances.cosmeticCurrency, 100 - cheap.cost)

    const repeat = await a.request('/api/shop/cosmetics/buy', { method: 'POST', body: { itemId: cheap.id } })
    assert.equal(repeat.res.status, 200, JSON.stringify(repeat.data))
    assert.equal(repeat.data.alreadyOwned, true)
    assert.equal(repeat.data.balances.cosmeticCurrency, 100 - cheap.cost)

    const equip = await a.request('/api/shop/cosmetics/equip', { method: 'POST', body: { itemId: cheap.id } })
    assert.equal(equip.res.status, 200, JSON.stringify(equip.data))
    assert.equal(equip.data.equipped, cheap.id)
    const me = await a.request('/api/user/me')
    assert.equal(me.data.account.equippedCosmetic, cheap.id)

    const notOwned = await b.request('/api/shop/cosmetics/equip', { method: 'POST', body: { itemId: cheap.id } })
    assert.equal(notOwned.res.status, 403, JSON.stringify(notOwned.data))
    assert.equal(notOwned.data.error, 'item_not_owned')

    const broke = await b.request('/api/shop/cosmetics/buy', { method: 'POST', body: { itemId: cheap.id } })
    assert.equal(broke.res.status, 400, JSON.stringify(broke.data))
    assert.equal(broke.data.error, 'insufficient_funds')
  })

  await check('verified duel needs a real focus session and pays rating + XP once', async () => {
    const created = await a.request('/api/ranked/duels', { method: 'POST', body: { durationMinutes: 5 } })
    assert.equal(created.res.status, 201, JSON.stringify(created.data))
    const duel = created.data.duel
    assert.equal(duel.status, 'open')

    const joined = await b.request(`/api/ranked/duels/${duel.id}/join`, { method: 'POST', body: {} })
    assert.equal(joined.res.status, 200, JSON.stringify(joined.data))
    assert.equal(joined.data.duel.status, 'active')

    // No completed focus session yet -> the server refuses the claim.
    const tooEarly = await a.request(`/api/ranked/duels/${duel.id}/complete`, { method: 'POST', body: {} })
    assert.equal(tooEarly.res.status, 409, JSON.stringify(tooEarly.data))
    assert.equal(tooEarly.data.error, 'session_not_eligible')

    // Seed a completed 5-minute session inside the duel window (server-side proof).
    const active = joined.data.duel
    const startedAt = new Date(new Date(active.startedAt).getTime() + 1000).toISOString()
    const endedAt = new Date(new Date(active.endsAt).getTime() - 500).toISOString()
    const db = new DatabaseSync(DB_PATH)
    db.prepare(`INSERT INTO focus_sessions
      (id, user_id, mode, status, outcome, started_at, ended_at, active_focus_seconds, requested_focus_seconds, reward_eligible, xp_awarded, cosmetic_awarded, created_at, updated_at, last_active_at)
      VALUES (?, ?, 'pomodoro', 'completed', 'completed', ?, ?, 300, 300, 1, 30, 10, ?, ?, ?)`)
      .run('duel-proof-session-a', userA.id, startedAt, endedAt, startedAt, endedAt, endedAt)
    db.close()

    const before = await a.request('/api/user/me')
    const result = await a.request(`/api/ranked/duels/${duel.id}/complete`, { method: 'POST', body: {} })
    assert.equal(result.res.status, 200, JSON.stringify(result.data))
    assert.equal(result.data.verified, true)
    assert.equal(result.data.outcome, 'win')
    assert.equal(result.data.xpDelta, 15)
    assert.ok(result.data.rating.new > result.data.rating.old, 'winner rating must rise')
    const after = await a.request('/api/user/me')
    assert.equal(after.data.account.xp, before.data.account.xp + 15)

    const board = await a.request('/api/ranked/leaderboard')
    assert.equal(board.data.myRating, result.data.rating.new)
    const loserRow = board.data.leaderboard.find((row) => row.userId === userB.id)
    assert.ok(loserRow && loserRow.rating < 1000, 'loser rating must fall')

    // Repeating the submit must not pay twice.
    const again = await a.request(`/api/ranked/duels/${duel.id}/complete`, { method: 'POST', body: {} })
    assert.equal(again.res.status, 200, JSON.stringify(again.data))
    assert.equal(again.data.alreadySettled, true)
    const afterAgain = await a.request('/api/user/me')
    assert.equal(afterAgain.data.account.xp, after.data.account.xp)

    // Forfeit path: the abandoning player loses rating and the opponent wins.
    const duel2 = (await a.request('/api/ranked/duels', { method: 'POST', body: { durationMinutes: 5 } })).data.duel
    await b.request(`/api/ranked/duels/${duel2.id}/join`, { method: 'POST', body: {} })
    const forfeit = await b.request(`/api/ranked/duels/${duel2.id}/abandon`, { method: 'POST', body: {} })
    assert.equal(forfeit.res.status, 200, JSON.stringify(forfeit.data))
    assert.equal(forfeit.data.outcome, 'loss')
    assert.ok(forfeit.data.rating.new < forfeit.data.rating.old, 'forfeit must lower rating')
  })

  await check('account export returns only the caller data', async () => {
    const exportA = await a.request('/api/account/export')
    assert.equal(exportA.res.status, 200, JSON.stringify(exportA.data).slice(0, 200))
    assert.equal(exportA.data.format, 'timberloop-export-v1')
    assert.equal(exportA.data.user.email, 'security-a@example.test')
    assert.ok(Array.isArray(exportA.data.focusSessions))
    assert.ok(Array.isArray(exportA.data.rankedMatches))

    const exportB = await b.request('/api/account/export')
    assert.equal(exportB.res.status, 200, JSON.stringify(exportB.data).slice(0, 200))
    assert.equal(exportB.data.user.email, 'security-b@example.test')
    assert.ok(!JSON.stringify(exportB.data).includes('security-a@example.test'), 'export leaked another user')
  })

  await check('account deletion needs confirmation and revokes the session', async () => {
    const c = new HttpClient()
    const reg = await c.request('/api/auth/register', {
      method: 'POST',
      body: { email: 'security-c@example.test', password: 'correct-horse-battery-staple', username: 'Security C' },
    })
    assert.equal(reg.res.status, 201, JSON.stringify(reg.data))
    const userId = reg.data.user.id

    const noConfirm = await c.request('/api/account', { method: 'DELETE', body: {} })
    assert.equal(noConfirm.res.status, 400, JSON.stringify(noConfirm.data))
    assert.equal(noConfirm.data.error, 'confirmation_required')

    const deleted = await c.request('/api/account', { method: 'DELETE', body: { confirm: 'DELETE' } })
    assert.equal(deleted.res.status, 200, JSON.stringify(deleted.data))
    assert.equal(deleted.data.deleted, true)
    assert.equal((await c.request('/api/user/me')).res.status, 401)

    const db = new DatabaseSync(DB_PATH)
    assert.equal(db.prepare('SELECT COUNT(*) AS c FROM users WHERE id = ?').get(userId).c, 0)
    assert.equal(db.prepare('SELECT COUNT(*) AS c FROM accounts WHERE user_id = ?').get(userId).c, 0)
    db.close()
  })

  await check('admin system monitoring is admin-only', async () => {
    const res = await a.request('/api/admin/system')
    assert.equal(res.res.status, 403, JSON.stringify(res.data))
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

  await check('chat replies stream over server-sent events', async () => {
    const headers = {
      Accept: 'text/event-stream',
      'Content-Type': 'application/json',
      Cookie: [...a.cookies].map(([k, v]) => `${k}=${v}`).join('; '),
      'x-csrf-token': a.cookies.get('timberloop-csrf'),
    }
    const res = await fetch(`${BASE}/api/chat/message/stream`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ conversationId: convA, content: 'Give me one short focus tip.' }),
      signal: AbortSignal.timeout(30_000),
    })
    assert.equal(res.status, 200)
    assert.match(res.headers.get('content-type') || '', /text\/event-stream/)
    const text = await res.text()
    assert.match(text, /event: delta/)
    const doneBlock = text.split('\n\n').find((block) => block.includes('event: done'))
    assert.ok(doneBlock, 'stream did not send a done event')
    const dataLine = doneBlock.split('\n').find((line) => line.startsWith('data:'))
    const done = JSON.parse(dataLine.slice(5).trim())
    assert.equal(done.userMessage.role, 'user')
    assert.equal(done.assistantMessage.role, 'assistant')
    assert.ok(done.assistantMessage.content.length > 0, 'assistant reply is empty')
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
