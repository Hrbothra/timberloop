/* Focused retest: session countdown, abandon feedback, sign-out. */
import { chromium } from 'playwright'

const BASE = 'http://127.0.0.1:5173'
const browser = await chromium.launch({ headless: true })
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const page = await ctx.newPage()

const stamp = Date.now().toString(36)
await page.goto(BASE + '/login', { waitUntil: 'domcontentloaded' })
await page.locator('button:has-text("Create an account")').first().click()
await page.fill('input[placeholder="you@example.com"]', `fin_${stamp}@example.com`)
const nm = await page.$('input[placeholder="How should we know you?"]')
if (nm) await nm.fill(`Fin${stamp}`)
await page.fill('input[type="password"]', 'auditpass123')
await page.click('button[type="submit"]')
await page.waitForTimeout(3000)

// ── Session start ──
await page.goto(BASE + '/session', { waitUntil: 'load' })
await page.waitForTimeout(800)
// pick 5m
const five = page.locator('button:text-is("5m")').first()
if (await five.count()) await five.click({ timeout: 4000 }).catch(() => {})
await page.waitForTimeout(300)
const start = page.locator('button:has-text("Start")').first()
console.log('Start button text:', JSON.stringify(await start.textContent()))
await start.click({ timeout: 4000 }).catch((e) => console.log('START CLICK FAILED', String(e).split('\n')[0]))
await page.waitForTimeout(3200)
const body = ((await page.textContent('body')) || '').replace(/\s+/g, ' ')
const clocks = body.match(/\b\d{1,2}:\d{2}\b/g) || []
console.log('CLOCKS SEEN:', clocks.join(','))
console.log('HAS FOCUSING:', /Focusing/i.test(body), '| HAS PAUSE:', /Pause/i.test(body))
await page.screenshot({ path: 'audit-shots/z-running.png' })

// mini timer visible on other pages?
await page.goto(BASE + '/dashboard', { waitUntil: 'load' })
await page.waitForTimeout(1500)
const dash = ((await page.textContent('body')) || '').replace(/\s+/g, ' ')
console.log('DASH CLOCKS:', (dash.match(/\b\d{1,2}:\d{2}\b/g) || []).join(','))
console.log('DASH MENTIONS END/FAIL:', /session (ended|failed)|ended the session/i.test(dash))
await page.screenshot({ path: 'audit-shots/z-dash-during-session.png' })

// go back and finish/fail explicitly?
await page.goto(BASE + '/session', { waitUntil: 'load' })
await page.waitForTimeout(1000)
const sess2 = ((await page.textContent('body')) || '').replace(/\s+/g, ' ')
console.log('BACK ON SESSION CLOCKS:', (sess2.match(/\b\d{1,2}:\d{2}\b/g) || []).join(','))

// ── Sign out (accept dialog) ──
page.once('dialog', (d) => d.accept())
await page.goto(BASE + '/account', { waitUntil: 'load' })
await page.waitForTimeout(800)
const so = page.locator('button:has-text("Sign out")').first()
await so.click({ timeout: 4000 }).catch((e) => console.log('SIGNOUT CLICK FAILED', String(e).split('\n')[0]))
await page.waitForTimeout(2500)
console.log('URL after sign out:', page.url())

await browser.close()
console.log('DONE')
