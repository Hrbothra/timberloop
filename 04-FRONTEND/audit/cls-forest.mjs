import fs from 'node:fs'
import { chromium } from 'playwright'
const BASE = 'http://localhost:4173'
const auth = JSON.parse(fs.readFileSync('audit/auth-state.json', 'utf8'))
const localAuth = JSON.parse(JSON.stringify(auth))
localAuth.cookies = localAuth.cookies.map((c) => ({ ...c, domain: 'localhost' }))
localAuth.origins = [{ origin: BASE, localStorage: auth.origins[0].localStorage }]
const browser = await chromium.launch({ headless: true })
async function run(throttle) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, storageState: localAuth })
  const page = await ctx.newPage()
  if (throttle) {
    const cdp = await ctx.newCDPSession(page)
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 })
  }
  await page.addInitScript(() => {
    window.__shifts = []
    try {
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          window.__shifts.push({
            t: Math.round(e.startTime),
            value: e.value,
            sources: (e.sources || []).map((s) => ({
              tag: s.node?.tagName?.toLowerCase() || null,
              id: s.node?.id || null,
              cls: (s.node?.getAttribute?.('class') || '').slice(0, 100),
              prev: s.previousRect ? { x: Math.round(s.previousRect.x), y: Math.round(s.previousRect.y), w: Math.round(s.previousRect.width), h: Math.round(s.previousRect.height) } : null,
              cur: s.currentRect ? { x: Math.round(s.currentRect.x), y: Math.round(s.currentRect.y), w: Math.round(s.currentRect.width), h: Math.round(s.currentRect.height) } : null,
            })),
          })
        }
      }).observe({ type: 'layout-shift', buffered: true })
    } catch { /* ignore */ }
  })
  const started = Date.now()
  await page.goto(`${BASE}/forest`, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForLoadState('networkidle', { timeout: 20000 }).catch(() => {})
  await page.waitForTimeout(4000)
  const out = await page.evaluate(() => ({
    shifts: window.__shifts,
    cls: window.__shifts.reduce((n, s) => n + s.value, 0),
    nodes: document.querySelectorAll('*').length,
    fonts: performance.getEntriesByType('resource').filter(r => r.name.endsWith('.woff2') || r.name.endsWith('.woff')).length,
  }))
  await ctx.close()
  return { throttle, wallMs: Date.now() - started, ...out }
}
console.log(JSON.stringify([await run(true), await run(false)], null, 2))
await browser.close()
