/* Debug auth state + settings buttons. */
import { chromium } from 'playwright'

const BASE = 'http://127.0.0.1:5173'
const browser = await chromium.launch({ headless: true })
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const page = await ctx.newPage()
page.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text().slice(0, 150)) })

const stamp = Date.now().toString(36)
await page.goto(BASE + '/login', { waitUntil: 'domcontentloaded' })
await page.locator('button:has-text("Create an account")').first().click()
await page.fill('input[placeholder="you@example.com"]', `dbg_${stamp}@example.com`)
const nm = await page.$('input[placeholder="How should we know you?"]')
if (nm) await nm.fill(`Dbg${stamp}`)
await page.fill('input[type="password"]', 'auditpass123')
await page.click('button[type="submit"]')
await page.waitForTimeout(3500)
console.log('URL after register:', page.url())

const cookies = await ctx.cookies(BASE)
console.log('COOKIES:', cookies.map((c) => `${c.name} (exp ${Math.round((c.expires - Date.now() / 1000) / 60)}min)`).join(', '))

const ls = await page.evaluate(() => JSON.stringify(Object.fromEntries(Object.entries(localStorage).map(([k, v]) => [k, v.slice(0, 80)]))))
console.log('LOCALSTORAGE:', ls)

// Reload → check auth persists
await page.reload({ waitUntil: 'load' })
await page.waitForTimeout(1500)
console.log('URL after reload:', page.url())

// Go to settings, enumerate ALL buttons + disabled state
await page.goto(BASE + '/settings', { waitUntil: 'load' })
await page.waitForTimeout(1200)
console.log('URL at settings:', page.url())
const btns = await page.$$eval('button', (bs) => bs.map((b) => ({ t: (b.textContent || '').trim().slice(0, 30), d: b.disabled })))
console.log('BUTTONS:', JSON.stringify(btns))

await browser.close()
