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

  // Skip link: keyboard users can jump past the navigation.
  const skipLink = await page.evaluate(() => {
    const link = document.querySelector('a.skip-link')
    return {
      found: !!link,
      href: link?.getAttribute('href') || '',
      target: !!document.querySelector('#main-content'),
    }
  })
  ok('skip-to-content link targets the main landmark', skipLink.found && skipLink.href === '#main-content' && skipLink.target)

  // UI-02: milestone icons render as SVG paths, not raw path text.
  const milestones = await page.evaluate(() => {
    const section = document.querySelector('section[aria-label="Milestones"]')
    if (!section) return { found: false, icons: 0, raw: false }
    const icons = [...section.querySelectorAll('svg path')].filter((p) => (p.getAttribute('d') || '').length > 5).length
    return { found: true, icons, raw: /[MLC]\s?-?\d+(?:[.\s,-]+\d+){2,}/.test(section.innerText) }
  })
  ok('dashboard milestone icons render as SVG (UI-02)', milestones.found && milestones.icons >= 6 && !milestones.raw)

  // UI-01: dashboard fits a 768px viewport with the primary action visible.
  await page.setViewportSize({ width: 768, height: 1024 })
  await page.reload({ waitUntil: 'networkidle', timeout: 30000 }).catch(() => {})
  const dash768 = await page.evaluate(() => ({
    overflow: document.documentElement.scrollWidth - window.innerWidth,
    action: [...document.querySelectorAll('a')].some((a) => /view forest/i.test(a.textContent || '')),
  }))
  ok('dashboard fits 768px with the action row visible (UI-01)', dash768.overflow <= 1 && dash768.action)

  // UI-03: account heatmap fits a 320px viewport without page overflow.
  await page.setViewportSize({ width: 320, height: 800 })
  await page.goto(BASE + '/account', { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {})
  const account320 = await page.evaluate(() => {
    const svg = document.querySelector('svg[aria-label^="Activity heatmap"]')
    if (!svg) return { found: false, fits: false, overflow: 0 }
    const rect = svg.getBoundingClientRect()
    return {
      found: true,
      fits: rect.width > 0 && rect.right <= window.innerWidth + 1,
      overflow: document.documentElement.scrollWidth - window.innerWidth,
    }
  })
  ok('account heatmap fits 320px without overflow (UI-03)', account320.found && account320.fits && account320.overflow <= 1)
  await page.setViewportSize({ width: 1280, height: 800 })

  // Session lifecycle through the same-origin API (UI timer takes 15 min;
  // this exercises the full stack incl. HttpOnly cookie + reward math).
  const sid = await page.evaluate(async () => {
    const csrf = document.cookie.split('; ')
      .find((cookie) => cookie.startsWith('timberloop-csrf='))
      ?.split('=')[1]
    const headers = { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf || '' }
    const r = await fetch('/api/session/start', {
      method: 'POST',
      headers,
      body: JSON.stringify({ durationMinutes: 15 }),
    })
    const d = await r.json()
    if (!r.ok) return null
    const c = await fetch('/api/session/complete', {
      method: 'POST',
      headers,
      body: JSON.stringify({ id: d.session.id, activeFocusSeconds: 900 }),
    })
    const cd = await c.json()
    return cd.session ? `${cd.session.outcome}:${cd.rewards?.xp}` : null
  })
  ok('session start+complete via same-origin API (outcome:xp = ' + sid + ')', !!sid && sid.startsWith('completed:'))

  // Create a goal with one roadmap step so the coach has real context to use.
  const coachGoalId = await page.evaluate(async () => {
    const csrf = document.cookie.split('; ')
      .find((cookie) => cookie.startsWith('timberloop-csrf='))
      ?.split('=')[1]
    const headers = { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf || '' }
    const g = await fetch('/api/goals', {
      method: 'POST',
      headers,
      body: JSON.stringify({ title: 'QA Coach Goal', description: 'Check coach context', priority: 2 }),
    })
    if (!g.ok) return null
    const gd = await g.json()
    const r = await fetch(`/api/goals/${gd.goal.id}/roadmap`, { method: 'POST', headers, body: '{}' })
    if (!r.ok) return null
    const rd = await r.json()
    const n = await fetch(`/api/roadmaps/${rd.roadmap.id}/nodes`, {
      method: 'POST',
      headers,
      body: JSON.stringify({ title: 'QA first step' }),
    })
    return n.ok ? gd.goal.id : null
  })
  ok('goal and roadmap step created for coach context', !!coachGoalId)

  // Grounded coach reply through the real chat UI
  await page.goto(BASE + '/chat', { waitUntil: 'networkidle', timeout: 30000 }).catch(() => {})
  let contextBar = ''
  try {
    await page.waitForSelector('[aria-label="Goals the coach can see"]', { timeout: 15000 })
    contextBar = await page.locator('[aria-label="Goals the coach can see"]').innerText()
  } catch {}
  ok('chat page shows goal context for the coach', contextBar.includes('QA Coach Goal') && contextBar.includes('QA first step'))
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
