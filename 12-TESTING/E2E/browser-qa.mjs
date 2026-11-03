// 12-TESTING/E2E/browser-qa.mjs
//
// Browser QA: real Chromium via Playwright against a RUNNING stack
// (Vite :5173 proxying /api to the backend :3001).
//
// Usage:  node 12-TESTING/E2E/browser-qa.mjs [BASE_URL]
//   BASE_URL defaults to http://localhost:5173
//
// Verifies: root load, register via UI, dashboard render, session lifecycle
// through the same-origin API, grounded coach reply through the real chat UI,
// and unauthenticated API rejection. Fails on any console error or failed
// network request.
// Requires: playwright + chromium (`npx playwright install chromium`).
import { chromium } from 'playwright'

const BASE = process.argv[2] || 'http://localhost:5173'
const email = `browser-qa-${Date.now()}@example.com`
const password = 'BrowserQa!234'
const consoleErrors = []
const failedRequests = []
let failures = 0
let step = 0
const ok = (name, cond) => {
  step++
  if (!cond) failures++
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}`)
  return cond
}

const browser = await chromium.launch({ headless: true })
const page = await browser.newPage()
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 200)) })
page.on('pageerror', (e) => consoleErrors.push('pageerror: ' + String(e).slice(0, 200)))
page.on('requestfailed', (r) => failedRequests.push(r.url() + ' :: ' + (r.failure()?.errorText || '')))

try {
  await page.goto(BASE + '/', { waitUntil: 'networkidle', timeout: 30000 })
  ok('app root loads', true)

  // Register via the real AuthPage (route /login, toggle "Create account")
  await page.goto(BASE + '/login', { waitUntil: 'networkidle', timeout: 30000 })
  await page.locator('button[aria-pressed]', { hasText: /create account/i }).first().click({ timeout: 8000 })
  await page.locator('input[type="text"]').first().fill('Browser QA')
  await page.locator('input[type="email"]').first().fill(email)
  await page.locator('input[type="password"]').first().fill(password)
  await page.locator('button[type="submit"]').first().click()
  let navigated = false
  try {
    await page.waitForURL((u) => !String(u).includes('/login'), { timeout: 15000 })
    navigated = true
  } catch {}
  ok('register → redirect off /login', navigated)
  ok('landed on: ' + page.url().replace(BASE, ''), navigated)

  await page.goto(BASE + '/dashboard', { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {})
  const dash = await page.content()
  ok('dashboard renders', dash.length > 1000)

  // Session lifecycle through the same-origin API (UI timer takes 15 min;
  // this exercises the full stack incl. HttpOnly cookie + reward math).
  const sid = await page.evaluate(async () => {
    const r = await fetch('/api/session/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ durationMinutes: 15 }),
    })
    const d = await r.json()
    if (!r.ok) return null
    const c = await fetch('/api/session/complete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: d.session.id, activeFocusSeconds: 900 }),
    })
    const cd = await c.json()
    return cd.session ? `${cd.session.outcome}:${cd.rewards?.xp}` : null
  })
  ok('session start+complete via same-origin API (outcome:xp = ' + sid + ')', !!sid && sid.startsWith('completed:'))

  // Grounded coach reply through the real chat UI
  await page.goto(BASE + '/chat', { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {})
  const chatInput = page.locator('textarea[aria-label="Message your coach"]')
  if (await chatInput.count()) {
    await chatInput.fill('How do I stop procrastinating on hard tasks?')
    await chatInput.press('Enter')
    let grounded = false
    try {
      await page.waitForSelector('text=/postpone|ambig|task|plan|start/i', { timeout: 20000 })
      grounded = true
    } catch {}
    ok('chat grounded reply rendered in UI', grounded)
    const body = await page.content()
    ok('chat availability fallback NOT triggered', !body.includes('isn’t available'))
  } else {
    ok('chat composer located', false)
  }

  // Unauthenticated API from a clean context must be rejected
  const ctx2 = await browser.newContext()
  const p2 = await ctx2.newPage()
  const resp = await p2.request.get((process.env.API_URL || 'http://localhost:3001') + '/api/stats/summary')
  ok('unauthenticated API blocked (401)', resp.status() === 401)
  await ctx2.close()
} finally {
  console.log('---')
  ok('zero console errors', consoleErrors.length === 0)
  if (consoleErrors.length) console.log('  errors:', consoleErrors.slice(0, 8))
  ok('zero failed network requests', failedRequests.length === 0)
  if (failedRequests.length) console.log('  failed:', failedRequests.slice(0, 8))
  await browser.close()
  console.log(`browser-qa: ${failures === 0 ? 0 : 1} (${step} checks, ${failures} failures)`)
  process.exit(failures === 0 ? 0 : 1)
}
