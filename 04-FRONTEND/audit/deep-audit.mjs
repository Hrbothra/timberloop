import fs from 'node:fs'
import { chromium } from 'playwright'
import AxeBuilder from '@axe-core/playwright'

const BASE = 'http://127.0.0.1:5173'
const meta = JSON.parse(fs.readFileSync('audit/audit-meta.json', 'utf8'))
const ROUTES = [
  '/login', '/home', '/about', '/privacy', '/faqs', '/dashboard', '/session',
  '/forest', '/shop', '/statistics', '/account', '/settings', '/ranked', '/chat',
  '/goals', `/roadmap/${meta.goalId}`, '/nope',
]

const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({
  storageState: 'audit/auth-state.json',
  viewport: { width: 390, height: 844 },
})
await context.addInitScript(() => {
  try {
    localStorage.setItem('ff-theme', JSON.stringify({
      state: { themeMode: 'dark', accentHex: '#2F6C41', accentId: 'green' },
      version: 0,
    }))
  } catch { /* ignore */ }
})

const page = await context.newPage()
const output = { darkA11y: [], touch: [], brokenClassUsage: [], runtime: [] }

for (const route of ROUTES) {
  const errors = []
  page.removeAllListeners('pageerror')
  page.on('pageerror', (e) => errors.push(String(e?.message || e)))
  await page.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await page.waitForLoadState('networkidle', { timeout: 8_000 }).catch(() => {})
  await page.waitForTimeout(route === '/forest' ? 3000 : 900)

  const axe = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze()
  for (const v of axe.violations) {
    output.darkA11y.push({
      route,
      id: v.id,
      impact: v.impact,
      help: v.help,
      nodes: v.nodes.slice(0, 5).map((n) => ({
        target: n.target,
        html: n.html?.slice(0, 220),
        summary: n.failureSummary?.slice(0, 300),
      })),
    })
  }

  const scan = await page.evaluate(() => {
    const selector = 'a[href], button, input, select, textarea, [role="button"], [role="tab"], [role="option"], [role="switch"]'
    const targets = [...document.querySelectorAll(selector)]
      .filter((el) => {
        const r = el.getBoundingClientRect()
        const cs = getComputedStyle(el)
        if (r.width <= 0 || r.height <= 0 || cs.visibility === 'hidden' || cs.display === 'none') return false
        if (el.closest('[aria-hidden="true"]')) return false
        return true
      })
      .map((el) => {
        const r = el.getBoundingClientRect()
        const cs = getComputedStyle(el)
        const tag = el.tagName.toLowerCase()
        const type = el.getAttribute('type') || ''
        return {
          tag,
          type,
          label: (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 60),
          w: Math.round(r.width),
          h: Math.round(r.height),
          display: cs.display,
          inlineTextLink: tag === 'a' && cs.display === 'inline',
          checkbox: tag === 'input' && (type === 'checkbox' || type === 'radio'),
        }
      })
    const interactive = targets.filter((t) => !t.inlineTextLink)
    const small44 = interactive.filter((t) => (t.w < 44 || t.h < 44) && !t.checkbox)
    const small24 = interactive.filter((t) => (t.w < 24 || t.h < 24) && !t.checkbox)
    const doc = document.documentElement
    const classes = [...document.querySelectorAll('[class]')].flatMap((el) =>
      [...el.classList].filter((c) => /^(bg|text|border|fill|stroke|ring|from|to|via|divide|placeholder|shadow|outline|accent|caret|decoration)-(primary|secondary|accent|danger|success|warning|info|line|surface|muted|faint|ink)-$/.test(c))
        .map((c) => ({ c, tag: el.tagName.toLowerCase(), cls: el.getAttribute('class')?.slice(0, 140) })),
    )
    const spec = document.querySelector('[class~="text-primary-"]') || document.querySelector('[class~="bg-primary-"]') || document.querySelector('[class~="fill-primary-"]')
    return {
      overflowPx: Math.max(0, doc.scrollWidth - doc.clientWidth),
      targets: targets.length,
      small44,
      small24,
      classes,
      sampleStyle: spec ? {
        tag: spec.tagName.toLowerCase(),
        cls: spec.getAttribute('class'),
        color: getComputedStyle(spec).color,
        background: getComputedStyle(spec).backgroundColor,
        fill: getComputedStyle(spec).fill,
      } : null,
      imagesMissingAlt: [...document.images].filter((i) => !i.hasAttribute('alt')).map((i) => i.currentSrc || i.src),
      emptyLinks: [...document.querySelectorAll('a')].filter((a) => !a.getAttribute('href') || a.getAttribute('href') === '#').length,
    }
  })
  output.touch.push({ route, ...scan, pageErrors: errors })
  if (scan.classes.length) output.brokenClassUsage.push({ route, classes: scan.classes })
}

// Performance: 4x CPU throttle, mobile viewport, cold navigation per route.
for (const route of ['/login', '/dashboard', '/session', '/forest', '/shop']) {
  const p = await context.newPage()
  const cdp = await context.newCDPSession(p)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await p.addInitScript(() => {
    const perf = { longTasks: 0, longTaskMs: 0, maxLongTask: 0, lcp: 0, cls: 0 }
    try {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          perf.longTasks++
          perf.longTaskMs += e.duration
          perf.maxLongTask = Math.max(perf.maxLongTask, e.duration)
        }
      }).observe({ type: 'longtask', buffered: true })
      new PerformanceObserver((list) => {
        const entries = list.getEntries()
        perf.lcp = entries[entries.length - 1]?.startTime || perf.lcp
      }).observe({ type: 'largest-contentful-paint', buffered: true })
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) if (!e.hadRecentInput) perf.cls += e.value
      }).observe({ type: 'layout-shift', buffered: true })
    } catch { /* unsupported */ }
    window.__ffPerf = perf
  })
  const started = Date.now()
  await p.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await p.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {})
  await p.waitForTimeout(route === '/forest' ? 3500 : 1200)
  const data = await p.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0]
    const resources = performance.getEntriesByType('resource')
    const sum = (arr, key) => arr.reduce((n, r) => n + (Number(r[key]) || 0), 0)
    return {
      dclMs: Math.round(nav?.domContentLoadedEventEnd || 0),
      loadMs: Math.round(nav?.loadEventEnd || 0),
      resourceCount: resources.length,
      transferKB: Math.round(sum(resources, 'transferSize') / 1024),
      decodedKB: Math.round(sum(resources, 'decodedBodySize') / 1024),
      scriptCount: resources.filter((r) => r.initiatorType === 'script').length,
      scriptKB: Math.round(sum(resources.filter((r) => r.initiatorType === 'script'), 'transferSize') / 1024),
      heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null,
      domNodes: document.querySelectorAll('*').length,
      ...(window.__ffPerf || {}),
    }
  })
  output.runtime.push({ route, wallMs: Date.now() - started, ...data })
  await p.close()
}

fs.writeFileSync('../qa-tmp/ui-deep-audit.json', JSON.stringify(output, null, 2))
console.log(JSON.stringify({
  darkA11y: output.darkA11y.length,
  darkA11yByRoute: output.darkA11y.reduce((a, x) => ((a[x.route] = (a[x.route] || 0) + 1), a), {}),
  touchRoutesWithIssues: output.touch.filter((x) => x.small44.length || x.overflowPx || x.imagesMissingAlt.length || x.emptyLinks || x.pageErrors.length).map((x) => ({
    route: x.route,
    small44: x.small44.length,
    small24: x.small24.length,
    overflowPx: x.overflowPx,
    missingAlt: x.imagesMissingAlt.length,
    emptyLinks: x.emptyLinks,
    errors: x.pageErrors,
    examples: x.small44.slice(0, 3),
  })),
  brokenClassRoutes: output.brokenClassUsage.map((x) => ({ route: x.route, count: x.classes.length, sample: x.classes.slice(0, 3) })),
  runtime: output.runtime,
}, null, 2))

await browser.close()
