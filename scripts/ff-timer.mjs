/* Dump exact timer text while running + after returning; signout state. */
import { chromium } from 'playwright'

const BASE = 'http://127.0.0.1:5173'
const browser = await chromium.launch({ headless: true })
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const page = await ctx.newPage()

const stamp = Date.now().toString(36)
await page.goto(BASE + '/login', { waitUntil: 'domcontentloaded' })
await page.locator('button:has-text("Create an account")').first().click()
await page.fill('input[placeholder="you@example.com"]', `tmr_${stamp}@example.com`)
const nm = await page.$('input[placeholder="How should we know you?"]')
if (nm) await nm.fill(`Tmr${stamp}`)
await page.fill('input[type="password"]', 'auditpass123')
await page.click('button[type="submit"]')
await page.waitForTimeout(3000)

await page.goto(BASE + '/session', { waitUntil: 'load' })
await page.waitForTimeout(800)
const five = page.locator('button:text-is("5m")').first()
if (await five.count()) await five.click({ timeout: 4000 }).catch(() => {})
await page.locator('button:has-text("Start")').first().click({ timeout: 4000 }).catch(() => {})
await page.waitForTimeout(3500)

const timerEl = await page.$('[role="timer"]')
console.log('TIMER ELEMENT:', timerEl ? JSON.stringify((await timerEl.textContent()).trim()) : 'NOT FOUND')
const statusEl = await page.$('section[aria-label*="progress" i], section[aria-label]')
console.log('SECTION LABELS:', JSON.stringify(await page.$$eval('section', (ss) => ss.map((s) => s.getAttribute('aria-label')))))
// Check store state directly
const storeState = await page.evaluate(() => {
  const el = document.querySelector('[role="timer"]')
  return el ? el.outerHTML.slice(0, 300) : null
})
console.log('TIMER HTML:', storeState)
await page.screenshot({ path: 'audit-shots/t-running.png' })

// mini timer on dashboard
await page.goto(BASE + '/dashboard', { waitUntil: 'load' })
await page.waitForTimeout(1500)
const mini = await page.$$eval('[role="timer"], [class*="mini" i]', (els) => els.map((e) => e.textContent.trim().slice(0, 40)))
console.log('MINI TIMER TEXTS:', JSON.stringify(mini))
await page.screenshot({ path: 'audit-shots/t-dash.png' })

await browser.close()
console.log('DONE')
