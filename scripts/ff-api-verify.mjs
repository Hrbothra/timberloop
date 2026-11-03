/**
 * ff-api-verify.mjs — end-to-end verification of the Timberloop backend.
 *
 * Exercises the real HTTP API as the browser would: register → me → session
 * start → active recovery → complete → plant tree → stats → logout, checking
 * cookies/CSRF and the new endpoints. Run the backend first, then:
 *   node scripts/ff-api-verify.mjs
 *
 * It also verifies the anti-cheat: an instant "25-minute" claim must be
 * rejected, while a session whose wall-clock elapsed time is genuinely long
 * enough earns the full reward (simulated by backdating started_at in the DB).
 */
import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'

const BASE = process.env.FF_BASE || 'http://localhost:3001'
// Resolve relative to this script so it works from any cwd.
const DB_PATH = process.env.FF_DB_PATH
  || fileURLToPath(new URL('../FOCUS-FORGE-WEB-APP/04-FRONTEND/server/data/focusforge.db', import.meta.url))

const results = []
function check(name, ok, detail = '') {
  results.push({ name, ok, detail })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`)
}

let cookies = {}
const cookieHeader = () => Object.entries(cookies).map(([k, v]) => `${k}=${v}`).join('; ')

function absorb(res) {
  const list = res.headers.getSetCookie ? res.headers.getSetCookie() : []
  for (const raw of list) {
    const [pair] = raw.split(';')
    const i = pair.indexOf('=')
    if (i > 0) cookies[pair.slice(0, i).trim()] = pair.slice(i + 1).trim()
  }
}

async function call(path, { method = 'GET', body, useCsrf = true } = {}) {
  const headers = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  const ch = cookieHeader()
  if (ch) headers.Cookie = ch
  if (useCsrf && method !== 'GET' && cookies['focus-forge-csrf']) {
    headers['x-csrf-token'] = cookies['focus-forge-csrf']
  }
  const res = await fetch(BASE + path, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  })
  absorb(res)
  let data = null
  try {
    data = await res.json()
  } catch {
    /* non-JSON */
  }
  return { status: res.status, data, setCookies: res.headers.getSetCookie ? res.headers.getSetCookie() : [] }
}

const email = `probe_${Date.now()}@example.com`
const password = 'password123'

const health = await call('/api/health')
check('health 200', health.status === 200, `db=${health.data?.db}`)

const reg = await call('/api/auth/register', {
  method: 'POST',
  useCsrf: false,
  body: { email, password, displayName: 'Probe' },
})
check('register 201', reg.status === 201, `user=${reg.data?.user?.email}`)

const csrfCookie = reg.setCookies.find((c) => c.startsWith('focus-forge-csrf='))
const csrfMaxAge = Number(/max-age=(\d+)/i.exec(csrfCookie || '')?.[1] || 0)
check('CSRF cookie lifetime ~30 days', csrfMaxAge >= 60 * 60 * 24 * 29, `max-age=${csrfMaxAge}s`)

const me = await call('/api/user/me')
check('me 200', me.status === 200, `xp=${me.data?.account?.xp}`)

const start = await call('/api/session/start', { method: 'POST', body: { durationMinutes: 25 } })
const sid = start.data?.session?.id
check('session start 201', start.status === 201 && !!sid, `id=${sid}`)

const active = await call('/api/session/active')
check('active session recovery', active.status === 200 && active.data?.session?.id === sid, `remaining=${active.data?.secondsRemaining}`)

// Claim the full timer (server clamps to real wall-clock + grace).
// (1) Instant claim: the server must NOT trust it (wall-clock cap).
const cheated = await call('/api/session/complete', {
  method: 'POST',
  body: { id: sid, activeFocusSeconds: 25 * 60 },
})
check('anti-cheat rejects instant claim', cheated.data?.session?.outcome === 'failed' && (cheated.data?.rewards?.xp || 0) === 0,
  `outcome=${cheated.data?.session?.outcome} xp=${cheated.data?.rewards?.xp}`)

// (2) Honest completion: backdate the session so the wall clock really covers
// the requested 25 minutes, then complete it and expect the full reward.
const start2 = await call('/api/session/start', { method: 'POST', body: { durationMinutes: 25 } })
const sid2 = start2.data?.session?.id
const dbf = new DatabaseSync(DB_PATH)
dbf.prepare(`UPDATE focus_sessions SET started_at = ? WHERE id = ?`).run(
  new Date(Date.now() - 26 * 60 * 1000).toISOString(), sid2)
dbf.close()

const complete = await call('/api/session/complete', {
  method: 'POST',
  body: { id: sid2, activeFocusSeconds: 25 * 60 },
})
check('session complete 200', complete.status === 200, `outcome=${complete.data?.session?.outcome} xp=${complete.data?.rewards?.xp}`)
check('complete credits full XP', (complete.data?.rewards?.xp || 0) === 30, `xp=${complete.data?.rewards?.xp}`)

const plant = await call('/api/forest/tree', {
  method: 'POST',
  body: { speciesId: 'oak', outcome: 'completed', focusMinutes: 25, sessionId: sid2 },
})
check('plant tree 201', plant.status === 201, `tree=${plant.data?.tree?.id?.slice(0, 8)}`)

const trees = await call('/api/forest/trees')
check('forest trees lists planted tree', (trees.data?.trees?.length || 0) >= 1, `count=${trees.data?.trees?.length}`)

const summary = await call('/api/stats/summary')
check('stats summary has totals', summary.status === 200 && summary.data?.totals?.completed >= 1,
  `completed=${summary.data?.totals?.completed} minutes=${summary.data?.totals?.focusMinutes} xpToday=${summary.data?.totals?.xpToday}`)
check('stats summary tracks focus minutes', (summary.data?.totals?.focusMinutes || 0) >= 25, `minutes=${summary.data?.totals?.focusMinutes}`)
check('stats summary has dailyXpCap', typeof summary.data?.totals?.dailyXpCap === 'number', `cap=${summary.data?.totals?.dailyXpCap}`)

const daily = await call('/api/stats/daily?days=30')
check('stats daily returns rows', daily.status === 200 && Array.isArray(daily.data?.daily), `days=${daily.data?.daily?.length}`)

// CSRF must actually be enforced.
const noCsrf = await fetch(`${BASE}/api/session/start`, {
  method: 'POST',
  headers: { 'Content-Type': 'application/json', Cookie: cookieHeader() },
  body: JSON.stringify({ durationMinutes: 5 }),
})
check('CSRF enforced without token', noCsrf.status === 403, `status=${noCsrf.status}`)

const logout = await call('/api/auth/logout', { method: 'POST' })
check('logout 200', logout.status === 200)

const afterLogout = await call('/api/user/me')
check('session revoked after logout', afterLogout.status === 401, `status=${afterLogout.status}`)

const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} checks passed`)
process.exit(failed.length ? 1 : 0)
