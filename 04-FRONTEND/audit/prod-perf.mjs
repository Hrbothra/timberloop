import fs from 'node:fs'
import { chromium } from 'playwright'

const BASE = 'http://localhost:4173'
const auth = JSON.parse(fs.readFileSync('audit/auth-state.json', 'utf8'))
const localAuth = JSON.parse(JSON.stringify(auth))
localAuth.cookies = localAuth.cookies.map((c) => ({ ...c, domain: 'localhost' }))
localAuth.origins = [{
  origin: BASE,
  localStorage: (auth.origins[0]?.localStorage || []).map((item) =>
    item.name === 'timberloop.consent' ? item : item,
  ),
}]

const browser = await chromium.launch({ headless: true })

async function measure(route, { authed = true, lowEnd = false } = {}) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 },
    ...(authed ? { storageState: localAuth } : {}),
  })
  const page = await ctx.newPage()
  if (lowEnd) {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'hardwareConcurrency', { configurable: true, get: () => 2 })
      Object.defineProperty(navigator, 'deviceMemory', { configurable: true, get: () => 2 })
    })
  }
  const cdp = await ctx.newCDPSession(page)
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  await page.addInitScript(() => {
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
        const e = list.getEntries()
        perf.lcp = e[e.length - 1]?.startTime || perf.lcp
      }).observe({ type: 'largest-contentful-paint', buffered: true })
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) if (!e.hadRecentInput) perf.cls += e.value
      }).observe({ type: 'layout-shift', buffered: true })
    } catch { /* unsupported */ }
    window.__ffPerf = perf
  })

  const started = Date.now()
  const failed = []
  page.on('response', (res) => {
    if (res.request().resourceType() === 'script' && res.status() >= 400) failed.push(`${res.status()} ${res.url()}`)
  })
  await page.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded', timeout: 60_000 })
  await page.waitForLoadState('networkidle', { timeout: 20_000 }).catch(() => {})
  await page.waitForTimeout(route === '/forest' ? 3500 : 1200)
  const data = await page.evaluate(() => {
    const nav = performance.getEntriesByType('navigation')[0]
    const resources = performance.getEntriesByType('resource')
    const scripts = resources.filter((r) => r.initiatorType === 'script' || /\.js(\?|$)/.test(r.name))
    const sum = (arr, key) => arr.reduce((n, r) => n + (Number(r[key]) || 0), 0)
    return {
      finalPath: location.pathname,
      dclMs: Math.round(nav?.domContentLoadedEventEnd || 0),
      loadMs: Math.round(nav?.loadEventEnd || 0),
      perfTier: document.documentElement.dataset.perf,
      domNodes: document.querySelectorAll('*').length,
      resourceCount: resources.length,
      transferKB: Math.round(sum(resources, 'transferSize') / 1024),
      decodedKB: Math.round(sum(resources, 'decodedBodySize') / 1024),
      scriptTransferKB: Math.round(sum(scripts, 'transferSize') / 1024),
      scriptDecodedKB: Math.round(sum(scripts, 'decodedBodySize') / 1024),
      heapMB: performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null,
      largeScripts: scripts.map((r) => ({
        name: r.name.split('/').pop(),
        transferKB: Math.round((r.transferSize || 0) / 1024),
        decodedKB: Math.round((r.decodedBodySize || 0) / 1024),
      })).filter((r) => r.transferKB >= 10).sort((a, b) => b.transferKB - a.transferKB),
      ...(window.__ffPerf || {}),
    }
  })
  await ctx.close()
  return { route, authed, lowEnd, wallMs: Date.now() - started, failed, ...data }
}

const results = []
results.push(await measure('/home', { authed: false }))
results.push(await measure('/login', { authed: false }))
results.push(await measure('/dashboard'))
results.push(await measure('/session'))
results.push(await measure('/forest'))
results.push(await measure('/forest', { lowEnd: true }))

console.log(JSON.stringify(results, null, 2))
await browser.close()
