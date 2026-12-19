/**
 * Timberloop route audit.
 *
 * For every route this fails on:
 *  - uncaught page errors
 *  - console errors
 *  - failed requests or responses >= 400 from the app origin
 *  - serious/critical axe-core accessibility violations
 *  - horizontal overflow (mobile)
 *  - images without alt text or broken images
 *
 * A separate test also checks every internal link for a dead response.
 *
 * Third-party requests (Google reCAPTCHA) are reported but not failed here:
 * headless Chromium blocks that script via ORB in restricted networks.
 */
import { test, expect, type Page } from '@playwright/test'
import AxeBuilder from '@axe-core/playwright'
import fs from 'node:fs'
import path from 'node:path'

const ROUTES = [
  '/',
  '/login',
  '/home',
  '/about',
  '/privacy',
  '/faqs',
  '/dashboard',
  '/session',
  '/forest',
  '/shop',
  '/statistics',
  '/account',
  '/settings',
  '/ranked',
  '/chat',
  '/goals',
  '/nope',
]

const APP_HOSTS = new Set(['127.0.0.1:5173', 'localhost:5173'])
const isAppUrl = (url: string): boolean => {
  try {
    const u = new URL(url, 'http://127.0.0.1:5173')
    return APP_HOSTS.has(u.host) || u.host === '127.0.0.1:3001'
  } catch {
    return false
  }
}

type Signals = {
  pageErrors: string[]
  consoleErrors: string[]
  failedRequests: string[]
  httpErrors: string[]
  slowRequests: string[]
  externalBlocked: string[]
}

function attachSignals(page: Page): Signals {
  const signals: Signals = {
    pageErrors: [],
    consoleErrors: [],
    failedRequests: [],
    httpErrors: [],
    slowRequests: [],
    externalBlocked: [],
  }
  page.on('pageerror', (err) => signals.pageErrors.push(String(err?.message || err)))
  page.on('console', (msg) => {
    if (msg.type() === 'error') signals.consoleErrors.push(msg.text().slice(0, 400))
  })
  page.on('requestfailed', (req) => {
    const line = `${req.method()} ${req.url()} :: ${req.failure()?.errorText || 'unknown'}`
    if (isAppUrl(req.url())) signals.failedRequests.push(line)
    else signals.externalBlocked.push(line)
  })
  page.on('response', (res) => {
    if (res.status() >= 400 && isAppUrl(res.url())) {
      signals.httpErrors.push(`${res.status()} ${res.request().method()} ${res.url()}`)
    }
  })
  page.on('requestfinished', (req) => {
    try {
      const timing = req.timing()
      if (isAppUrl(req.url()) && timing.responseEnd > 2000) {
        signals.slowRequests.push(`${Math.round(timing.responseEnd)}ms ${req.url()}`)
      }
    } catch {
      /* timing unavailable */
    }
  })
  return signals
}

function roadmapRoute(): string {
  try {
    const meta = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'audit', 'audit-meta.json'), 'utf8'))
    return `/roadmap/${meta.goalId}`
  } catch {
    return ''
  }
}

async function auditRoute(page: Page, route: string) {
  const signals = attachSignals(page)

  const response = await page.goto(route, { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await page.waitForLoadState('networkidle', { timeout: 7_000 }).catch(() => {})
  await page.waitForTimeout(route === '/forest' ? 3000 : 900)

  expect(response?.status() ?? 0, `HTTP status for ${route}`).toBeLessThan(400)

  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  const serious = axe.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')

  const dom = await page.evaluate(() => {
    const doc = document.documentElement
    const imagesMissingAlt = Array.from(document.querySelectorAll('img:not([alt])')).map((i) => i.getAttribute('src') || '(inline)')
    const brokenImages = Array.from(document.querySelectorAll('img')).filter(
      (i) => i.complete && i.naturalWidth === 0,
    ).map((i) => i.getAttribute('src') || '(inline)')
    const emptyLinks = Array.from(document.querySelectorAll('a')).filter(
      (a) => !a.getAttribute('href') || a.getAttribute('href') === '#',
    ).map((a) => (a.textContent || '').trim().slice(0, 40))
    return {
      overflowPx: Math.max(0, doc.scrollWidth - doc.clientWidth),
      imagesMissingAlt,
      brokenImages,
      emptyLinks,
    }
  })

  const problems: string[] = [
    ...signals.pageErrors.map((e) => `pageerror: ${e}`),
    ...signals.consoleErrors.map((e) => `console: ${e}`),
    ...signals.failedRequests.map((e) => `requestfailed: ${e}`),
    ...signals.httpErrors.map((e) => `http: ${e}`),
    ...serious.map((v) => `axe[${v.impact}] ${v.id}: ${v.help} (${v.nodes.length} nodes)`),
    ...dom.imagesMissingAlt.map((s) => `img missing alt: ${s}`),
    ...dom.brokenImages.map((s) => `broken image: ${s}`),
    ...dom.emptyLinks.map((t) => `empty link: ${t}`),
  ]

  if (dom.overflowPx > 1) problems.push(`horizontal overflow: ${dom.overflowPx}px`)

  if (signals.slowRequests.length) {
    console.log(`\n[slow>2s] ${route}\n  ${signals.slowRequests.slice(0, 5).join('\n  ')}`)
  }
  if (signals.externalBlocked.length) {
    console.log(`\n[external blocked — known] ${route}\n  ${[...new Set(signals.externalBlocked)].slice(0, 3).join('\n  ')}`)
  }
  if (serious.length) {
    console.log(`\n[axe serious/critical] ${route}`)
    for (const v of serious) {
      console.log(`  - ${v.id} (${v.impact}) ${v.help} — ${v.nodes.length} node(s), e.g. ${v.nodes[0]?.target?.join(' ')}`)
    }
  }

  expect(problems, `Issues on ${route}:\n${problems.join('\n')}`).toEqual([])
}

for (const route of ROUTES) {
  test(`route ${route}`, async ({ page }) => {
    await auditRoute(page, route)
  })
}

test('route /roadmap/:goalId', async ({ page }) => {
  const route = roadmapRoute()
  test.skip(!route, 'No seeded goal id (audit-meta.json missing)')
  await auditRoute(page, route)
})

test('internal links resolve', async ({ page, request }) => {
  const hrefs = new Set<string>()
  for (const route of ['/login', '/home', '/about', '/faqs', '/dashboard', '/goals']) {
    await page.goto(route, { waitUntil: 'domcontentloaded' })
    const found: string[] = await page.evaluate(() =>
      Array.from(document.querySelectorAll('a[href]'))
        .map((a) => a.getAttribute('href') || '')
        .filter((h) => h.startsWith('/')),
    )
    for (const href of found) hrefs.add(href.split('?')[0].split('#')[0])
  }

  const dead: string[] = []
  for (const href of [...hrefs]) {
    const res = await request.get(href, { maxRedirects: 0, failOnStatusCode: false })
    if (res.status() >= 400) dead.push(`${res.status()} ${href}`)
  }

  console.log(`\n[internal links] checked ${hrefs.size}; dead: ${dead.length}`)
  expect(dead, `Dead internal links:\n${dead.join('\n')}`).toEqual([])
})
