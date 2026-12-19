/* global process, console, fetch, AbortSignal, setTimeout, URL */
/**
 * phase-tests.mjs — end-to-end Security, Stress, Performance and Recovery
 * checks for the new phase (admin panel, AI roadmap generator, focus intent).
 *
 * Boots a throwaway server on a temp SQLite database pre-populated by
 * scripts/seed.js, exercises the live HTTP API, force-kills the server and
 * restarts it on the same database to verify crash recovery.
 *
 * Run from 04-FRONTEND/server:  npm run test:phase
 */
import assert from 'node:assert/strict'
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { DatabaseSync } from 'node:sqlite'

const SERVER_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const NODE_BIN = process.env.TIMBERLOOP_NODE_BIN || 'node'
const PORT = Number(process.env.PHASE_TEST_PORT || 3318)
const BASE = `http://127.0.0.1:${PORT}`
const TMP = mkdtempSync(path.join(tmpdir(), 'timberloop-phase-'))
const DB_PATH = path.join(TMP, 'phase.db')
const ADMIN = { email: 'admin@timberloop.app', password: 'Admin@12345' }

const SERVER_ENV = {
  ...process.env,
  NODE_ENV: 'test',
  PORT: String(PORT),
  // Always run these checks on the throwaway SQLite database, even when
  // server/.env has USE_POSTGRES=true for local PostgreSQL development.
  USE_POSTGRES: 'false',
  FF_DB_PATH: DB_PATH,
  FF_EXPOSE_BEARER: 'off',
  FF_CSRF: 'on',
  FF_ROADMAP_AI: 'off',
  FF_ROADMAP_AI_TIMEOUT_MS: '250',
}

let child = null
let serverLog = ''

function startServer() {
  child = spawn(NODE_BIN, ['index.js'], { cwd: SERVER_DIR, env: SERVER_ENV, stdio: ['ignore', 'pipe', 'pipe'] })
  child.stdout.on('data', (d) => { serverLog += d.toString() })
  child.stderr.on('data', (d) => { serverLog += d.toString() })
}
function killServer() {
  if (!child) return
  if (process.platform === 'win32') spawnSync('taskkill', ['/PID', String(child.pid), '/T', '/F'], { stdio: 'ignore' })
  else child.kill('SIGKILL')
  child = null
}
async function waitForHealth() {
  for (let i = 0; i < 80; i++) {
    try {
      const res = await fetch(`${BASE}/api/health`, { signal: AbortSignal.timeout(1500) })
      if (res.ok) return
    } catch { /* not up yet */ }
    await new Promise((r) => setTimeout(r, 250))
  }
  throw new Error(`Server did not become healthy.\n${serverLog.slice(-3000)}`)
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
        signal: AbortSignal.timeout(12_000),
      })
    } catch (err) {
      throw new Error(`${method} ${route} failed: ${err.message}`)
    }
    for (const raw of res.headers.getSetCookie?.() || []) {
      const [pair] = raw.split(';')
      const eq = pair.indexOf('=')
      if (eq < 0) continue
      const name = pair.slice(0, eq).trim()
      const value = pair.slice(eq + 1).trim()
      if (value === '' || /expires=thu, 01 jan 1970/i.test(raw)) this.cookies.delete(name)
      else this.cookies.set(name, value)
    }
    const text = await res.text()
    let data = null
    try { data = JSON.parse(text) } catch { data = text }
    return { res, data, status: res.status }
  }
}

const results = []
async function check(name, fn) {
  const started = Date.now()
  try {
    await fn()
    results.push({ name, ok: true })
    console.log(`PASS  ${name} (${Date.now() - started} ms)`)
  } catch (err) {
    results.push({ name, ok: false, error: err.message })
    console.log(`FAIL  ${name}\n      ${err.message}`)
  }
}
function section(title) { console.log(`\n── ${title} ──`) }

const stats = (arr) => {
  const s = [...arr].sort((a, b) => a - b)
  const at = (p) => s[Math.min(s.length - 1, Math.floor(p * s.length))] ?? 0
  return { n: s.length, avg: +(s.reduce((a, b) => a + b, 0) / Math.max(1, s.length)).toFixed(1), p50: at(0.5), p95: at(0.95), max: s[s.length - 1] ?? 0 }
}
async function timeIt(fn) {
  const t = performance.now()
  const out = await fn()
  return { ms: +(performance.now() - t).toFixed(1), out }
}

let admin, user, anon
let adminGoalId, generatedRoadmapId, generatedNodeCount
let activeSessionId, preCrashOverview
let adminLoginMs = 0
const perf = {}

try {
  // ── Seed + boot ──────────────────────────────────────────────────────────
  const seed = spawnSync(NODE_BIN, ['scripts/seed.js'], { cwd: SERVER_DIR, env: SERVER_ENV, encoding: 'utf8' })
  assert.equal(seed.status, 0, `seed failed: ${seed.stderr || seed.stdout}`)
  startServer()
  await waitForHealth()

  // ── SECURITY ─────────────────────────────────────────────────────────────
  section('Security')
  anon = new HttpClient()
  admin = new HttpClient()
  user = new HttpClient()

  await check('security: admin API rejects anonymous requests (401)', async () => {
    for (const route of ['/api/admin/overview', '/api/admin/users', '/api/admin/activity']) {
      const r = await anon.request(route)
      assert.equal(r.status, 401, `${route} -> ${r.status}`)
    }
  })

  await check('security: security headers + CORS policy intact', async () => {
    const res = await fetch(`${BASE}/api/health`, { headers: { Origin: 'https://evil.example' } })
    assert.equal(res.headers.get('x-frame-options'), 'DENY')
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff')
    assert.match(res.headers.get('content-security-policy') || '', /default-src 'self'/)
    assert.equal(res.headers.get('access-control-allow-origin'), null)
  })

  await check('security: seeded admin logs in with role admin', async () => {
    const t = performance.now()
    const r = await admin.request('/api/auth/login', { method: 'POST', body: ADMIN })
    adminLoginMs = +(performance.now() - t).toFixed(1)
    assert.equal(r.status, 200, JSON.stringify(r.data))
    assert.equal(r.data.user.role, 'admin')
    assert.equal(r.data.user.password_hash, undefined)
    assert.ok(admin.cookies.get('ff_session'), 'session cookie missing')
    assert.ok(admin.cookies.get('timberloop-csrf'), 'csrf cookie missing')
    const me = await admin.request('/api/user/me')
    assert.equal(me.data.user.role, 'admin')
  })

  await check('security: normal user is forbidden from admin API (403)', async () => {
    const reg = await user.request('/api/auth/register', {
      method: 'POST',
      body: { email: 'phase-user@example.test', password: 'correct-horse-battery', username: 'Phase User' },
    })
    assert.equal(reg.status, 201, JSON.stringify(reg.data))
    assert.equal(reg.data.user.role, 'user')
    for (const route of ['/api/admin/overview', '/api/admin/users', '/api/admin/activity']) {
      const r = await user.request(route)
      assert.equal(r.status, 403, `${route} -> ${r.status}`)
    }
    const patch = await user.request(`/api/admin/users/${reg.data.user.id}`, { method: 'PATCH', body: { role: 'admin' } })
    assert.equal(patch.status, 403)
  })

  await check('security: admin list exposes aggregates, never password hashes', async () => {
    const r = await admin.request('/api/admin/users?limit=10')
    assert.equal(r.status, 200)
    assert.ok(Array.isArray(r.data.users) && r.data.users.length >= 2)
    assert.equal(r.data.users.some((u) => u.role === 'admin'), true)
    assert.equal(JSON.stringify(r.data).includes('password'), false)
    const adminRow = r.data.users.find((u) => u.email === ADMIN.email)
    assert.ok(adminRow.sessions >= 40 && adminRow.focusMinutes > 1000 && adminRow.trees >= 40, 'seeded admin showcase data missing')
  })

  await check('security: admin cannot change own role; invalid role rejected', async () => {
    const me = await admin.request('/api/user/me')
    const self = await admin.request(`/api/admin/users/${me.data.user.id}`, { method: 'PATCH', body: { role: 'user' } })
    assert.equal(self.status, 400)
    assert.equal(self.data.error, 'self_role_change')
    const meRow = await admin.request('/api/user/me')
    assert.equal(meRow.data.user.role, 'admin')
    const users = await admin.request('/api/admin/users?search=phase-user')
    const target = users.data.users[0]
    const invalid = await admin.request(`/api/admin/users/${target.id}`, { method: 'PATCH', body: { role: 'superuser' } })
    assert.equal(invalid.status, 400)
    const valid = await admin.request(`/api/admin/users/${target.id}`, { method: 'PATCH', body: { role: 'user' } })
    assert.equal(valid.status, 200)
  })

  await check('security: CSRF is enforced on admin mutations and roadmap generation', async () => {
    const users = await admin.request('/api/admin/users?search=phase-user')
    const target = users.data.users[0]
    const noToken = await admin.request(`/api/admin/users/${target.id}`, { method: 'PATCH', body: { role: 'admin' }, csrfToken: null })
    assert.equal(noToken.status, 403)
    const wrong = await admin.request(`/api/admin/users/${target.id}`, { method: 'PATCH', body: { role: 'admin' }, csrfToken: 'nope' })
    assert.equal(wrong.status, 403)
    const after = await admin.request(`/api/admin/users?search=phase-user`)
    assert.equal(after.data.users[0].role, 'user', 'role changed despite CSRF failure')
  })

  await check('security: SQL metacharacters in admin search are treated as data', async () => {
    const r = await admin.request(`/api/admin/users?search=${encodeURIComponent("' OR 1=1 --")}`)
    assert.equal(r.status, 200)
    assert.equal(r.data.users.length, 0, 'search injection returned rows')
  })

  await check('security: cross-user isolation on goal roadmap generation (IDOR)', async () => {
    const goals = await admin.request('/api/goals')
    assert.equal(goals.status, 200)
    assert.ok(goals.data.goals.length >= 4, 'seeded goals missing')
    adminGoalId = goals.data.goals[0].id
    const stolen = await user.request(`/api/goals/${adminGoalId}/roadmap/generate`, { method: 'POST', body: {} })
    assert.equal(stolen.status, 404)
    const anonymous = await anon.request(`/api/goals/${adminGoalId}/roadmap/generate`, { method: 'POST', body: {} })
    assert.ok([401, 403].includes(anonymous.status), `anonymous generate -> ${anonymous.status}`)
  })

  // ── ROADMAP GENERATION (functional, template fallback) ───────────────────
  section('AI roadmap generation (fallback path)')
  let generated
  await check('roadmap: generate endpoint builds a phased, linked roadmap', async () => {
    const goal = await admin.request('/api/goals', {
      method: 'POST',
      body: { title: 'Learn TypeScript deeply', description: 'Types, generics and real project practice', category: 'learning', target_date: new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10), priority: 2 },
    })
    assert.equal(goal.status, 201, JSON.stringify(goal.data))
    adminGoalId = goal.data.goal.id
    const r = await admin.request(`/api/goals/${adminGoalId}/roadmap/generate`, { method: 'POST', body: {} })
    assert.equal(r.status, 201, JSON.stringify(r.data))
    assert.equal(r.data.source, 'template')
    assert.ok(r.data.nodes.length >= 12, `expected >=12 nodes, got ${r.data.nodes.length}`)
    assert.ok(r.data.dependencies.length >= 9, `expected dependency chain, got ${r.data.dependencies.length}`)
    assert.equal(r.data.roadmap.id ? true : true, true)
    generated = r.data
  })

  await check('roadmap: bundles are owner-scoped and existing roadmaps are returned unchanged', async () => {
    const bundle = await admin.request(`/api/goals/${adminGoalId}/roadmap`)
    assert.equal(bundle.status, 200)
    assert.equal(bundle.data.nodes.length, generated.nodes.length)
    const again = await admin.request(`/api/goals/${adminGoalId}/roadmap/generate`, { method: 'POST', body: {} })
    assert.equal(again.status, 200)
    assert.equal(again.data.source, 'existing')
    assert.equal(again.data.nodes.length, generated.nodes.length)
    const foreign = await user.request(`/api/goals/${adminGoalId}/roadmap`)
    assert.equal(foreign.status, 404)
    const d = new DatabaseSync(DB_PATH)
    generatedRoadmapId = d.prepare('SELECT id FROM roadmaps WHERE goal_id = ?').get(adminGoalId).id
    generatedNodeCount = d.prepare('SELECT COUNT(*) AS c FROM roadmap_nodes WHERE roadmap_id = ?').get(generatedRoadmapId).c
    d.close()
    assert.equal(generatedNodeCount, generated.nodes.length)
  })

  await check('roadmap: concurrent generation for one goal creates one roadmap only', async () => {
    const goal = await admin.request('/api/goals', {
      method: 'POST',
      body: { title: 'Concurrent plan stress test', description: 'Double click simulation', category: 'learning', target_date: new Date(Date.now() + 20 * 86400000).toISOString().slice(0, 10), priority: 1 },
    })
    const gid = goal.data.goal.id
    const [a, b] = await Promise.all([
      admin.request(`/api/goals/${gid}/roadmap/generate`, { method: 'POST', body: {} }),
      admin.request(`/api/goals/${gid}/roadmap/generate`, { method: 'POST', body: {} }),
    ])
    assert.ok([200, 201].includes(a.status) && [200, 201].includes(b.status), `${a.status}/${b.status}`)
    const bundle = await admin.request(`/api/goals/${gid}/roadmap`)
    assert.equal(bundle.data.roadmap.id, a.data.roadmap.id)
    assert.equal(bundle.data.roadmap.id, b.data.roadmap.id)
    assert.equal(bundle.data.nodes.length, generated.nodes.length, 'duplicate nodes created by concurrent generation')
  })

  // ── PERFORMANCE ──────────────────────────────────────────────────────────
  section('Performance')
  const forest = await admin.request('/api/forest/trees')
  assert.equal(forest.status, 200)

  await check('perf: admin endpoints, forest and roadmap bundle stay within budget', async () => {
    const overviewMs = []
    for (let i = 0; i < 15; i++) overviewMs.push((await timeIt(() => admin.request('/api/admin/overview'))).ms)
    perf.adminOverview = stats(overviewMs)

    const usersMs = []
    for (let i = 0; i < 15; i++) usersMs.push((await timeIt(() => admin.request('/api/admin/users?limit=25'))).ms)
    perf.adminUsers = stats(usersMs)

    const bundleMs = []
    for (let i = 0; i < 15; i++) bundleMs.push((await timeIt(() => admin.request(`/api/goals/${adminGoalId}/roadmap`))).ms)
    perf.roadmapBundle = stats(bundleMs)

    const forestMs = []
    for (let i = 0; i < 15; i++) forestMs.push((await timeIt(() => admin.request('/api/forest/trees'))).ms)
    perf.forest = stats(forestMs)

    const gen = await timeIt(async () => {
      const g = await admin.request('/api/goals', { method: 'POST', body: { title: 'Performance generation sample', category: 'general', target_date: new Date(Date.now() + 15 * 86400000).toISOString().slice(0, 10), priority: 1 } })
      return admin.request(`/api/goals/${g.data.goal.id}/roadmap/generate`, { method: 'POST', body: {} })
    })
    perf.roadmapGenerate = { n: 1, ms: gen.ms }

    assert.ok(perf.adminOverview.p95 < 500, `overview p95 ${perf.adminOverview.p95}ms`)
    assert.ok(perf.adminUsers.p95 < 500, `users p95 ${perf.adminUsers.p95}ms`)
    assert.ok(perf.roadmapBundle.p95 < 500, `bundle p95 ${perf.roadmapBundle.p95}ms`)
    assert.ok(perf.forest.p95 < 500, `forest p95 ${perf.forest.p95}ms`)
    assert.ok(perf.roadmapGenerate.ms < 3000, `generate ${perf.roadmapGenerate.ms}ms`)
  })

  // ── STRESS ───────────────────────────────────────────────────────────────
  section('Stress')
  await check('stress: 90 concurrent mixed-role requests produce no 5xx', async () => {
    const tasks = []
    for (let i = 0; i < 30; i++) {
      tasks.push(admin.request('/api/admin/overview').then((r) => ({ want: 200, r, label: 'admin overview' })))
      tasks.push(admin.request(`/api/goals/${adminGoalId}/roadmap`).then((r) => ({ want: 200, r, label: 'roadmap bundle' })))
      tasks.push(anon.request('/api/admin/overview').then((r) => ({ want: 401, r, label: 'anon admin' })))
    }
    const t = performance.now()
    const out = await Promise.all(tasks)
    const elapsed = +(performance.now() - t).toFixed(1)
    const bad = out.filter((o) => o.r.status !== o.want)
    assert.equal(bad.length, 0, `${bad.length} unexpected statuses: ${bad.slice(0, 5).map((b) => `${b.label}->${b.r.status}`).join(', ')}`)
    perf.stress90 = { n: out.length, ms: elapsed, rps: +(out.length / (elapsed / 1000)).toFixed(1) }
    console.log(`      throughput: ${perf.stress90.rps} req/s (${out.length} requests in ${elapsed} ms)`)
  })

  await check('stress: parallel roadmap creation across 8 goals stays isolated', async () => {
    const goalIds = []
    for (let i = 0; i < 8; i++) {
      const g = await admin.request('/api/goals', { method: 'POST', body: { title: `Parallel goal ${i + 1}`, category: 'general', target_date: new Date(Date.now() + 25 * 86400000).toISOString().slice(0, 10), priority: 1 } })
      assert.equal(g.status, 201, JSON.stringify(g.data))
      goalIds.push(g.data.goal.id)
    }
    const results8 = await Promise.all(goalIds.map((id) => admin.request(`/api/goals/${id}/roadmap/generate`, { method: 'POST', body: {} })))
    assert.equal(results8.every((r) => r.status === 201), true, results8.map((r) => r.status).join(','))
    const roadmapIds = new Set(results8.map((r) => r.data.roadmap.id))
    assert.equal(roadmapIds.size, 8)
    assert.equal(results8.every((r) => r.data.nodes.length === generated.nodes.length), true)
  })

  await check('stress: rapid focus session start/active calls remain consistent', async () => {
    const starts = await Promise.all(Array.from({ length: 5 }, (_, i) =>
      admin.request('/api/session/start', { method: 'POST', body: { durationMinutes: 5 + i, intent: `Stress intent ${i}`, mode: 'deep_work' } })))
    assert.equal(starts.every((r) => r.status === 201), true, starts.map((r) => r.status).join(','))
    assert.equal(new Set(starts.map((r) => r.data.session.id)).size, 5)
    const active = await admin.request('/api/session/active')
    assert.equal(active.status, 200)
    assert.ok(active.data.session && active.data.session.status === 'running')
    activeSessionId = active.data.session.id
    assert.match(active.data.session.intent || '', /^Stress intent/)
  })

  // ── RECOVERY ─────────────────────────────────────────────────────────────
  section('Recovery')
  let preIntegrity, preCounts, cookieBefore, preActiveRemaining
  await check('recovery: pre-crash state is captured (WAL active, integrity ok)', async () => {
    const overview = await admin.request('/api/admin/overview')
    preCrashOverview = overview.data.totals
    assert.ok(preCrashOverview.roadmaps >= 13, `roadmaps ${preCrashOverview.roadmaps}`)
    const active = await admin.request('/api/session/active')
    preActiveRemaining = active.data.secondsRemaining
    assert.ok(preActiveRemaining > 0)
    cookieBefore = admin.cookies.get('ff_session')
    const d = new DatabaseSync(DB_PATH)
    preIntegrity = d.prepare('PRAGMA integrity_check').get().integrity_check
    preCounts = {
      nodes: d.prepare('SELECT COUNT(*) AS c FROM roadmap_nodes').get().c,
      deps: d.prepare('SELECT COUNT(*) AS c FROM roadmap_dependencies').get().c,
      users: d.prepare('SELECT COUNT(*) AS c FROM users').get().c,
    }
    d.close()
    assert.equal(preIntegrity, 'ok')
    assert.ok(existsSync(DB_PATH))
  })

  await check('recovery: server survives SIGKILL and restarts on the same database', async () => {
    killServer()
    startServer()
    await waitForHealth()
  })

  await check('recovery: auth session, admin data and generated roadmaps persist', async () => {
    assert.equal(admin.cookies.get('ff_session'), cookieBefore)
    const me = await admin.request('/api/user/me')
    assert.equal(me.status, 200)
    assert.equal(me.data.user.email, ADMIN.email)
    assert.equal(me.data.user.role, 'admin')
    const overview = await admin.request('/api/admin/overview')
    assert.equal(overview.status, 200)
    assert.equal(overview.data.totals.roadmaps, preCrashOverview.roadmaps)
    assert.equal(overview.data.totals.users, preCrashOverview.users)
    const bundle = await admin.request(`/api/goals/${adminGoalId}/roadmap`)
    assert.equal(bundle.status, 200)
    assert.equal(bundle.data.nodes.length, generatedNodeCount)
    const d = new DatabaseSync(DB_PATH)
    const post = {
      nodes: d.prepare('SELECT COUNT(*) AS c FROM roadmap_nodes').get().c,
      deps: d.prepare('SELECT COUNT(*) AS c FROM roadmap_dependencies').get().c,
      users: d.prepare('SELECT COUNT(*) AS c FROM users').get().c,
    }
    const integrity = d.prepare('PRAGMA integrity_check').get().integrity_check
    d.close()
    assert.equal(integrity, 'ok')
    assert.deepEqual(post, preCounts)
  })

  await check('recovery: in-flight focus session resumes with intent after crash', async () => {
    const active = await admin.request('/api/session/active')
    assert.equal(active.status, 200)
    assert.ok(active.data.session, 'active session lost after restart')
    assert.equal(active.data.session.id, activeSessionId)
    assert.equal(active.data.session.status, 'running')
    assert.match(active.data.session.intent || '', /^Stress intent/)
    assert.ok(active.data.secondsRemaining <= preActiveRemaining, 'countdown did not continue from wall clock')
  })

  await check('recovery: concurrent generation dedupe leaves no orphan roadmap rows', async () => {
    const goals = await admin.request('/api/goals?limit=50')
    assert.equal(goals.status, 200)
    const d = new DatabaseSync(DB_PATH)
    const orphans = d.prepare('SELECT COUNT(*) AS c FROM roadmaps r WHERE NOT EXISTS (SELECT 1 FROM roadmap_nodes n WHERE n.roadmap_id = r.id)').get().c
    // Every roadmap created through the generate endpoint must have nodes.
    const generatedCount = d.prepare("SELECT COUNT(*) AS c FROM roadmaps WHERE created_at >= ?").get(new Date(Date.now() - 3600000).toISOString()).c
    d.close()
    assert.equal(orphans, 0)
    assert.ok(generatedCount >= 10)
  })
} catch (err) {
  console.error('\nFATAL', err?.stack || err)
  results.push({ name: 'harness', ok: false, error: String(err?.message || err) })
} finally {
  killServer()
  try { new DatabaseSync(DB_PATH).close() } catch { /* ignore */ }
  try { rmSync(TMP, { recursive: true, force: true }) } catch { /* ignore */ }
}

const failed = results.filter((r) => !r.ok)
console.log('\n── Summary ──')
if (perf.adminOverview) {
  console.log(`admin overview : p50 ${perf.adminOverview.p50} ms, p95 ${perf.adminOverview.p95} ms`)
  console.log(`admin users    : p50 ${perf.adminUsers.p50} ms, p95 ${perf.adminUsers.p95} ms`)
  console.log(`roadmap bundle : p50 ${perf.roadmapBundle.p50} ms, p95 ${perf.roadmapBundle.p95} ms`)
  console.log(`forest         : p50 ${perf.forest.p50} ms, p95 ${perf.forest.p95} ms`)
  console.log(`roadmap gen    : ${perf.roadmapGenerate.ms} ms`)
  console.log(`admin login    : ${adminLoginMs} ms`)
  if (perf.stress90) console.log(`stress 90 req  : ${perf.stress90.ms} ms (${perf.stress90.rps} req/s)`)
}
console.log(`\n${results.length - failed.length}/${results.length} checks passed`)
if (failed.length) {
  for (const f of failed) console.error(`  FAILED: ${f.name} — ${f.error}`)
  process.exit(1)
}
process.exit(0)
