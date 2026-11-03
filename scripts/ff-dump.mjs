/* Deep text-dump audit: inspect key pages' visible content and interactive elements. */
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const BASE = 'http://127.0.0.1:5173'
const SHOT_DIR = 'audit-shots'
mkdirSync(SHOT_DIR, { recursive: true })

const browser = await chromium.launch({ headless: true })
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const page = await ctx.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)))

const stamp = Date.now().toString(36)
// Register via API for speed, then reuse the session cookie in this context
await page.goto(BASE + '/login', { waitUntil: 'domcontentloaded' })
await page.locator('button:has-text("Create an account")').first().click()
await page.fill('input[placeholder="you@example.com"]', `dump_${stamp}@example.com`)
const nameInput = await page.$('input[placeholder="How should we know you?"]')
if (nameInput) await nameInput.fill(`Dump${stamp}`)
await page.fill('input[type="password"]', 'auditpass123')
await page.click('button[type="submit"]')
await page.waitForTimeout(3000)

async function dump(path, name) {
  await page.goto(BASE + path, { waitUntil: 'load', timeout: 20000 }).catch(() => {})
  await page.waitForTimeout(1200)
  const text = ((await page.textContent('body').catch(() => '')) || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 1500)
  const btns = await page.$$eval('button', (bs) => bs.map((b) => b.textContent.trim()).filter(Boolean).slice(0, 15)).catch(() => [])
  const inputs = await page.$$eval('input, textarea', (els) => els.map((e) => e.placeholder || e.type).slice(0, 10)).catch(() => [])
  console.log(`\n======== ${path} (${name}) ========`)
  console.log('TEXT:', text)
  console.log('BUTTONS:', JSON.stringify(btns))
  console.log('INPUTS:', JSON.stringify(inputs))
}

for (const [p, n] of [['/dashboard', 'dash'], ['/session', 'session'], ['/forest', 'forest'], ['/shop', 'shop'], ['/statistics', 'stats'], ['/account', 'account'], ['/settings', 'settings'], ['/ranked', 'ranked'], ['/chat', 'chat'], ['/faqs', 'faqs'], ['/about', 'about']]) {
  await dump(p, n)
}

console.log('\nPAGE ERRORS:', JSON.stringify(errors))
await browser.close()
