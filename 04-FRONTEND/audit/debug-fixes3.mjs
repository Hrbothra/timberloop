import { chromium } from 'playwright'
const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, storageState: 'audit/auth-state.json' })
await context.addInitScript(() => {
  localStorage.setItem('ff-user-v2', JSON.stringify({ state: { isAuthenticated: true, email: 'audit.user@timberloop.test', displayName: 'Audit User', avatarInitial: 'A', joinedAt: '2026-01-01T00:00:00.000Z' }, version: 0 }))
})
const page = await context.newPage()
const api = []
page.on('response', (r) => { if (r.url().includes('/api/')) api.push(`${r.status()} ${r.url().split('/api/')[1]}`) })
await page.goto('http://127.0.0.1:5173/session', { waitUntil: 'networkidle' })
await page.waitForTimeout(1000)
console.log(JSON.stringify(await page.evaluate(() => ({
  path: location.pathname,
  keys: Object.keys(localStorage),
  user: localStorage.getItem('ff-user-v2')?.slice(0, 100),
  h1: [...document.querySelectorAll('h1')].map(h => h.innerText.slice(0, 50)),
})), null, 2))
console.log('api:', api.slice(0, 10))
await browser.close()
