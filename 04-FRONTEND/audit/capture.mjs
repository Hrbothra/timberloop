/**
 * Baseline capture harness.
 *
 * Visits every route at desktop (1440px) and mobile (390px), saves full-page
 * screenshots, and records console errors/warnings, page errors, failed
 * requests, HTTP >= 400 responses, and slow (>2s) requests per route.
 *
 * Auth: login/register require a reCAPTCHA token, so a local audit session is
 * seeded directly into the dev SQLite database (see seed-auth.mjs) and its
 * ff_session cookie is injected into the browser context.
 *
 * Usage (from 04-FRONTEND): node audit/capture.mjs
 */
import { chromium } from 'playwright'
import fs from 'node:fs/promises'
import path from 'node:path'
import { seed } from './seed-auth.mjs'

const BASE = process.env.AUDIT_BASE || 'http://127.0.0.1:5173'
const APP_ROOT = process.cwd()
const OUT_DIR = path.join(APP_ROOT, 'audit', 'baseline')
const AUTH_FILE = path.join(APP_ROOT, 'audit', 'auth-state.json')

const BASE_ROUTES = [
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

const VIEWPORTS = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
]

const slug = (route) => (route === '/' ? 'root' : route.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, ''))
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

async function main() {
  await fs.mkdir(OUT_DIR, { recursive: true })
  const browser = await chromium.launch({ headless: true })

  // ── Auth + data setup (seeded — the login form requires reCAPTCHA) ────
  const seeded = seed()
  const goalId = seeded.goalId
  const setupContext = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  await setupContext.addCookies([
    {
      name: 'ff_session',
      value: seeded.token,
      domain: '127.0.0.1',
      path: '/',
      httpOnly: true,
      sameSite: 'Lax',
      expires: Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60,
    },
  ])
  // Confirm the seeded session resolves to the audit account.
  const me = await setupContext.request.get(`${BASE}/api/user/me`)
  if (!me.ok()) throw new Error(`Seeded session rejected (${me.status()}): ${(await me.text()).slice(0, 200)}`)
  await setupContext.storageState({ path: AUTH_FILE })
  await setupContext.close()

  const routes = [...BASE_ROUTES]
  if (goalId) routes.splice(routes.indexOf('/goals') + 1, 0, `/roadmap/${goalId}`)

  const report = {
    base: BASE,
    generatedAt: new Date().toISOString(),
    account: seeded.email,
    goalId,
    routes: [],
  }

  for (const vp of VIEWPORTS) {
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      storageState: AUTH_FILE,
      deviceScaleFactor: 1,
    })
    // The app gates protected routes on the persisted identity (ff-user-v2),
    // not on the session cookie alone. Inject the same signed-in shape the
    // store writes at login so protected pages render.
    await context.addInitScript(
      ({ email }) => {
        const persisted = {
          state: {
            isAuthenticated: true,
            email,
            displayName: 'Audit User',
            avatarInitial: 'A',
            joinedAt: '2026-01-01T00:00:00.000Z',
          },
          version: 0,
        }
        try {
          window.localStorage.setItem('ff-user-v2', JSON.stringify(persisted))
        } catch {
          /* storage unavailable */
        }
      },
      { email: seeded.email },
    )
    const page = await context.newPage()

    let consoleEvents = []
    let pageErrors = []
    let failedRequests = []
    let httpErrors = []
    let slowRequests = []

    page.on('console', (msg) => {
      if (msg.type() === 'error' || msg.type() === 'warning') {
        consoleEvents.push({ type: msg.type(), text: msg.text().slice(0, 500) })
      }
    })
    page.on('pageerror', (err) => {
      pageErrors.push({
        message: String(err?.message || err).slice(0, 800),
        stack: String(err?.stack || '').slice(0, 1200),
      })
    })
    page.on('requestfailed', (req) => {
      failedRequests.push({
        url: req.url(),
        method: req.method(),
        failure: req.failure()?.errorText || 'unknown',
        resourceType: req.resourceType(),
      })
    })
    page.on('response', (res) => {
      if (res.status() >= 400) {
        httpErrors.push({ url: res.url(), status: res.status(), method: res.request().method() })
      }
    })
    page.on('requestfinished', async (req) => {
      try {
        const timing = req.timing()
        if (timing.responseEnd > 2000) {
          slowRequests.push({ url: req.url(), ms: Math.round(timing.responseEnd), resourceType: req.resourceType() })
        }
      } catch {
        /* timing unavailable for some requests */
      }
    })

    for (const route of routes) {
      consoleEvents = []
      pageErrors = []
      failedRequests = []
      httpErrors = []
      slowRequests = []

      let status = 0
      let navError = null
      try {
        const response = await page.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded', timeout: 20000 })
        status = response ? response.status() : 0
        await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {})
      } catch (err) {
        navError = String(err?.message || err).slice(0, 500)
      }
      // Allow lazy routes, charts, and the 3D canvas to settle.
      await sleep(route === '/forest' ? 3500 : 1200)

      const file = path.join(OUT_DIR, `${vp.name}-${slug(route)}.png`)
      let screenshot = null
      try {
        await page.screenshot({ path: file, fullPage: true, animations: 'disabled', timeout: 30000 })
        screenshot = path.relative(APP_ROOT, file).replace(/\\/g, '/')
      } catch (err) {
        console.warn(`[capture] screenshot failed for ${vp.name} ${route}: ${err.message}`)
      }

      const title = await page.title().catch(() => '')
      const finalUrl = page.url()

      report.routes.push({
        viewport: vp.name,
        route,
        finalUrl,
        title,
        httpStatus: status,
        navError,
        screenshot,
        consoleErrors: consoleEvents.filter((e) => e.type === 'error'),
        consoleWarnings: consoleEvents.filter((e) => e.type === 'warning'),
        pageErrors,
        failedRequests,
        httpErrors,
        slowRequests,
      })

      const errCount =
        pageErrors.length +
        consoleEvents.filter((e) => e.type === 'error').length +
        httpErrors.length +
        failedRequests.length
      console.log(
        `${errCount === 0 ? 'OK  ' : 'ISSUE'} ${vp.name.padEnd(7)} ${route.padEnd(26)} http=${status} errors=${errCount}` +
          (navError ? ` navError=${navError}` : ''),
      )
    }
    await context.close()
  }

  await browser.close()

  const reportPath = path.join(OUT_DIR, 'report.json')
  await fs.writeFile(reportPath, JSON.stringify(report, null, 2))
  const issueRoutes = report.routes.filter(
    (r) => r.pageErrors.length || r.consoleErrors.length || r.httpErrors.length || r.failedRequests.length,
  )
  console.log(`\nCaptured ${report.routes.length} route/viewport pairs → ${path.relative(APP_ROOT, OUT_DIR)}`)
  console.log(`Routes with any error signal: ${issueRoutes.length}`)
  console.log(`Report: ${path.relative(APP_ROOT, reportPath)}`)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
