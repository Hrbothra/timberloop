import { chromium } from 'playwright'
const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 1280, height: 800 }, storageState: 'audit/auth-state.json' })
await context.addInitScript(() => {
  localStorage.setItem('ff-user-v2', JSON.stringify({ state: { isAuthenticated: true, email: 'audit.user@timberloop.test', displayName: 'Audit User', avatarInitial: 'A', joinedAt: '2026-01-01T00:00:00.000Z' }, version: 0 }))
})
const page = await context.newPage()
page.on('response', async (r) => {
  if (r.url().includes('/api/chat')) console.log('chat response', r.status(), (await r.text()).slice(0, 200))
})
await page.goto('http://127.0.0.1:5173/chat', { waitUntil: 'networkidle' })
await page.waitForTimeout(2000)
console.log('cookies:', await page.evaluate(() => document.cookie))
console.log('context cookies:', (await context.cookies()).map(c => c.name).join(','))
await page.getByRole('textbox').first().fill('hello')
await page.getByRole('textbox').first().press('Enter')
await page.waitForTimeout(6000)
await browser.close()
