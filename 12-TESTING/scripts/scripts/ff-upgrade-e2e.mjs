/**
 * ff-upgrade-e2e.mjs — browser verification of the backend-wiring upgrade.
 *
 * Covers: register (backend), reactive nav (Shop/Stats/Settings/Forest links),
 * starting a server-backed session, surviving a page refresh, abandoning, and
 * a working sign-out back to /login. Run from 04-FRONTEND:
 *   node ../../scripts/ff-upgrade-e2e.mjs
 */
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const BASE = 'http://127.0.0.1:5173'
const SHOT_DIR = 'audit-shots'
mkdirSync(SHOT_DIR, { recursive: true })

const results = []
const check = (name, ok, detail = '') => {
  results.push({ name, ok })
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  — ${detail}` : ''}`)
}

const consoleErrors = []
const pageErrors = []

const browser = await chromium.launch({ headless: true })
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const page = await ctx.newPage()
page.on('console', (m) => { if (m.type() === 'error') consoleErrors.push(m.text().slice(0, 240)) })
page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 240)))
page.on('dialog', (d) => d.accept()) // sign-out uses window.confirm

const stamp = Date.now().toString(36)
const email = `e2e_${stamp}@example.com`
const password = 'password123'

// ── 1. Register through the UI (backend-backed) ──────────────────────────
await page.goto(`${BASE}/login`, { waitUntil: 'load' })
await page.waitForTimeout(800)
await page.locator('button:has-text("Create an account")').first().click().catch(() => {})
await page.waitForTimeout(400)
await page.fill('input[placeholder="How should we know you?"]', `E2E${stamp}`)
await page.fill('input[placeholder="you@example.com"]', email)
await page.fill('input[type="password"]', password)
await page.click('button[type="submit"]')
await page.waitForTimeout(4000)
check('register → leaves /login', !page.url().includes('/login'), `url=${page.url()}`)
await page.screenshot({ path: `${SHOT_DIR}/e2e-01-dashboard.png` }).catch(() => {})

// ── 2. Navbar exposes the previously-orphaned destinations ───────────────
for (const label of ['Forest', 'Shop', 'Stats', 'Settings']) {
  const found = await page.locator('nav a', { hasText: new RegExp(`^${label}$`) }).count()
  check(`nav link "${label}" present`, found > 0)
}

// ── 3. Start a server-backed focus session ───────────────────────────────
await page.goto(`${BASE}/session`, { waitUntil: 'load' })
await page.waitForTimeout(900)
await page.locator('button', { hasText: /^5m$/ }).first().click().catch(() => {})
await page.waitForTimeout(300)
await page.locator('button', { hasText: /^Start/ }).first().click()
await page.waitForTimeout(2500)
const timerText = (await page.textContent('body')) || ''
check('session running shows a countdown', /0[0-4]:\d{2}/.test(timerText), timerText.match(/\d{2}:\d{2}/)?.[0] || 'no timer')
check('floating mini timer appears', (await page.locator('a[href="/session"]').count()) > 0)
await page.screenshot({ path: `${SHOT_DIR}/e2e-02-session-running.png` }).catch(() => {})

// ── 4. Reload mid-session — the timer must survive ───────────────────────
await page.reload({ waitUntil: 'load' })
await page.waitForTimeout(3000)
const afterReload = (await page.textContent('body')) || ''
const stillRunning = /Focusing|Paused/.test(afterReload) && /\d{2}:\d{2}/.test(afterReload)
check('session survives a page refresh', stillRunning, stillRunning ? 'countdown restored' : 'lost to setup screen')
await page.screenshot({ path: `${SHOT_DIR}/e2e-03-after-reload.png` }).catch(() => {})

// ── 5. Abandon, then sign out from Account ───────────────────────────────
await page.locator('button', { hasText: /^Abandon$/ }).first().click().catch(() => {})
await page.waitForTimeout(1500)
await page.goto(`${BASE}/account`, { waitUntil: 'load' })
await page.waitForTimeout(1200)
await page.locator('button', { hasText: /Sign out/ }).first().click()
await page.waitForTimeout(2500)
check('sign out returns to /login', page.url().includes('/login'), `url=${page.url()}`)
await page.screenshot({ path: `${SHOT_DIR}/e2e-04-after-signout.png` }).catch(() => {})

// A protected route must now bounce back to /login (reactive guard).
await page.goto(`${BASE}/dashboard`, { waitUntil: 'load' })
await page.waitForTimeout(1500)
check('protected route blocked after sign out', page.url().includes('/login'), `url=${page.url()}`)

// ── 6. Errors ────────────────────────────────────────────────────────────
const realErrors = [...new Set(pageErrors)]
check('no uncaught JS page errors', realErrors.length === 0, realErrors[0] || '')
const noisy = [...new Set(consoleErrors)].filter((t) => !/401|Unauthorized|favicon|Download the React DevTools/i.test(t))
check('no unexpected console errors', noisy.length === 0, noisy[0] || '')

console.log(`\n${results.filter((r) => r.ok).length}/${results.length} checks passed`)
await browser.close()
process.exit(results.some((r) => !r.ok) ? 1 : 0)
