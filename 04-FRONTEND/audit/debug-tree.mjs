import { chromium } from 'playwright'
const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 1200, height: 900 }, storageState: 'audit/auth-state.json' })
await context.addCookies([{ name: 'focus-forge-csrf', value: 'audit-csrf-token', domain: '127.0.0.1', path: '/', sameSite: 'Lax' }])
await context.addInitScript(() => {
  localStorage.setItem('ff-user-v2', JSON.stringify({ state: { isAuthenticated: true, email: 'audit.user@timberloop.test', displayName: 'Audit User', avatarInitial: 'A', joinedAt: '2026-01-01T00:00:00.000Z' }, version: 0 }))
})
const page = await context.newPage()
await page.goto('http://127.0.0.1:5173/session', { waitUntil: 'networkidle' })
await page.waitForTimeout(800)
const info = await page.evaluate(() => {
  const root = document.querySelector('[aria-label*="terrarium"]')
  if (!root) return { root: false }
  const nested = [...root.querySelectorAll('svg')]
  return {
    outer: root.getAttribute('viewBox'),
    nested: nested.map((s) => {
      const r = s.getBoundingClientRect()
      return { cls: s.getAttribute('class'), w: s.getAttribute('width'), h: s.getAttribute('height'), box: [r.x, r.y, r.width, r.height], html: s.outerHTML.slice(0, 260) }
    }),
    groups: [...root.querySelectorAll('g')].slice(0, 8).map((g) => ({ tr: g.getAttribute('transform'), cls: g.getAttribute('class') })),
  }
})
console.log(JSON.stringify(info, null, 2).slice(0, 3000))
await browser.close()
