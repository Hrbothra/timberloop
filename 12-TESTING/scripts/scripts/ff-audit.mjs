/* Automated browser audit for Focus Forge (Timberloop UI).
   Run from 04-FRONTEND:  node ../../scripts/ff-audit.mjs
   Requires: backend :3001, vite :5173, playwright chromium installed. */
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const BASE = 'http://127.0.0.1:5173'
const SHOT_DIR = 'audit-shots'
mkdirSync(SHOT_DIR, { recursive: true })

const findings = []
const note = (sev, area, msg) => findings.push({ sev, area, msg })
const consoles = []
const pageErrors = []

async function snap(page, name) {
  await page.screenshot({ path: `${SHOT_DIR}/${name}.png`, fullPage: false }).catch(() => {})
}

async function gotoSafely(page, path, name) {
  try {
    await page.goto(BASE + path, { waitUntil: 'load', timeout: 20000 })
    await page.waitForTimeout(900)
  } catch (e) {
    note('HIGH', `Page ${path}`, `goto failed/timeout: ${String(e).slice(0, 120)}`)
  }
  await snap(page, name)
}

const browser = await chromium.launch({ headless: true })
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const page = await ctx.newPage()
page.on('console', (m) => {
  if (['error', 'warning'].includes(m.type())) consoles.push(`[${m.type()}] ${m.text().slice(0, 250)}`)
})
page.on('pageerror', (e) => pageErrors.push(String(e).slice(0, 250)))
page.on('requestfailed', (r) => consoles.push(`[reqfail] ${r.url().slice(0, 120)} ${r.failure()?.errorText || ''}`))

// ── 1. Root & Auth ─────────────────────────────────────────────────────────
await page.goto(BASE + '/', { waitUntil: 'domcontentloaded' }).catch(() => {})
await page.waitForTimeout(1200)
await snap(page, '01-root-redirect')

const cookies = await ctx.cookies(BASE)
const hasCsrf = cookies.some((c) => c.name === 'focus-forge-csrf')
if (!hasCsrf) {
  note('HIGH', 'Auth/CSRF', `No focus-forge-csrf cookie set on fresh visit. Mutating POSTs will be sent without x-csrf-token header; backend CSRF check may block login/register/focus APIs.`)
}

await gotoSafely(page, '/login', '02-login')
const emailSel = 'input[placeholder="you@example.com"]'
if (!(await page.$(emailSel))) note('HIGH', 'Auth UI', 'Login email input not found (placeholder selector)')

// Register a fresh account — switch to register mode first
const registerLink = page.locator('button:has-text("Create an account")').first()
await registerLink.click().catch(() => note('MED', 'Auth UI', '"Create an account" toggle button not found'))
await page.waitForTimeout(400)
const stamp = Date.now().toString(36)
const email = `audit_${stamp}@example.com`
const password = 'auditpass123'
await page.fill(emailSel, email)
const nameInput = await page.$('input[placeholder="How should we know you?"]')
if (nameInput) await nameInput.fill(`Audit${stamp}`)
else note('LOW', 'Auth UI', 'Register form missing the "How should we know you?" name input')
await page.fill('input[type="password"]', password)
await page.click('button[type="submit"]')
await page.waitForTimeout(3000)
await snap(page, '03-after-submit')
const afterSubmit = page.url()
if (!/dashboard|session|forest/.test(afterSubmit)) {
  note('HIGH', 'Auth flow', `After register submit, still at ${afterSubmit} — registration may be blocked (CSRF/API) or error UI shown`)
}

// ── 2. Protected pages sweep ───────────────────────────────────────────────
const sweep = [
  ['/dashboard', '04-dashboard'],
  ['/session', '05-session'],
  ['/forest', '06-forest'],
  ['/shop', '07-shop'],
  ['/statistics', '08-statistics'],
  ['/account', '09-account'],
  ['/settings', '10-settings'],
  ['/ranked', '11-ranked'],
  ['/chat', '12-chat'],
  ['/faqs', '13-faqs'],
  ['/about', '14-about'],
  ['/home', '15-home'],
  ['/privacy', '16-privacy'],
  ['/definitely-not-a-page', '17-404'],
]
for (const [path, name] of sweep) {
  await gotoSafely(page, path, name)
  const bodyText = (await page.textContent('body').catch(() => '')) || ''
  const m = bodyText.match(/.{0,60}(failed to fetch|network error|unavailable|something went wrong|not found).{0,60}/i)
  if (m) note('HIGH', `Page ${path}`, `Error-ish text on page: "${m[0].trim().slice(0, 160)}"`)
}

// ── 3. Session timer flow ─────────────────────────────────────────────────
await gotoSafely(page, '/session', '18-session-start')
// Try to start the shortest preset session
let started = false
const btns = await page.$$('button')
for (const b of btns) {
  const t = (await b.textContent().catch(() => '')) || ''
  if (/start|begin/i.test(t)) {
    await b.click().catch(() => {})
    started = true
    break
  }
}
await page.waitForTimeout(2500)
await snap(page, '19-session-running')
const sessText = (await page.textContent('body').catch(() => '')) || ''
if (started && !/(running|pause|focus|:)\s*$/im.test(sessText) && !/\d{1,2}:\d{2}/.test(sessText)) {
  note('MED', 'Session flow', 'Clicked start but no countdown visible afterwards')
}

// Leave the session page mid-run (the app claims leaving fails the session)
await gotoSafely(page, '/dashboard', '20-left-session')
await page.waitForTimeout(1500)
const dashText = (await page.textContent('body').catch(() => '')) || ''
if (/fail/i.test(dashText)) note('INFO', 'Session integrity', 'Dashboard mentions a failed session after leaving — integrity enforcement fires')
await snap(page, '21-dashboard-after-leave')

// ── 4. Chat (AI coach) ────────────────────────────────────────────────────
await gotoSafely(page, '/chat', '22-chat')
const chatInput = await page.$('textarea, input[type="text"]')
if (chatInput) {
  await chatInput.fill('How do I stop procrastinating?')
  const send = await page.$('button[type="submit"], button[aria-label*="end" i]')
  if (send) await send.click().catch(() => {})
  await page.waitForTimeout(6000)
  await snap(page, '23-chat-reply')
  const chatText = (await page.textContent('body').catch(() => '')) || ''
  if (/isn.t available|unavailable|not available|try again/i.test(chatText)) {
    note('HIGH', 'AI Coach', 'Coach replied with an availability error — model not configured or retriever down')
  }
} else {
  note('MED', 'AI Coach', 'No chat input found on /chat')
}

// ── 5. Shop ───────────────────────────────────────────────────────────────
await gotoSafely(page, '/shop', '24-shop')
const buyBtn = await page.$('button:has-text("Unlock"), button:has-text("Buy")')
if (buyBtn) {
  await buyBtn.click().catch(() => {})
  await page.waitForTimeout(2000)
  await snap(page, '25-shop-after-buy')
  const shopText = (await page.textContent('body').catch(() => '')) || ''
  if (/not enough|insufficient/i.test(shopText)) note('INFO', 'Shop', 'Purchase blocked with insufficient-funds message (expected for new account)')
}

// ── 6. Mobile viewport spot-check ─────────────────────────────────────────
const mpage = await ctx.newPage()
await mpage.setViewportSize({ width: 390, height: 844 })
await mpage.goto(BASE + '/dashboard', { waitUntil: 'load', timeout: 20000 }).catch(() => {})
await mpage.waitForTimeout(1000)
await snap(mpage, '26-mobile-dashboard')
// horizontal overflow check
const overflow = await mpage.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
if (overflow > 8) note('MED', 'Mobile UI', `Dashboard has horizontal overflow of ${overflow}px at 390px viewport`)
await mpage.close()

// ── 7. Console / page errors ──────────────────────────────────────────────
const uniqueConsole = [...new Set(consoles)]
for (const c of uniqueConsole.slice(0, 25)) note('INFO', 'Console', c)
for (const e of [...new Set(pageErrors)]) note('HIGH', 'JS crash', e)

// ── Report ────────────────────────────────────────────────────────────────
console.log('\n══════════ AUDIT FINDINGS ══════════\n')
const order = { HIGH: 0, MED: 1, LOW: 2, INFO: 3 }
findings.sort((a, b) => order[a.sev] - order[b.sev])
for (const f of findings) console.log(`[${f.sev}] (${f.area}) ${f.msg}`)
console.log(`\nTotal: ${findings.length} findings. Screenshots in ${SHOT_DIR}/`)
await browser.close()
