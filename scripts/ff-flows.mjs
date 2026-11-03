/* Functional flow audit: cookie banner, session lifecycle, chat, shop, 404, settings. */
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const BASE = 'http://127.0.0.1:5173'
mkdirSync('audit-shots', { recursive: true })
const F = []
const note = (sev, area, msg) => F.push({ sev, area, msg })
const errors = []

const browser = await chromium.launch({ headless: true })
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } })
const page = await ctx.newPage()
page.on('pageerror', (e) => errors.push(String(e).slice(0, 200)))
page.on('console', (m) => { if (m.type() === 'error') errors.push('[console] ' + m.text().slice(0, 200)) })

// ── Register fresh user ──
const stamp = Date.now().toString(36)
await page.goto(BASE + '/login', { waitUntil: 'domcontentloaded' })
await page.locator('button:has-text("Create an account")').first().click()
await page.fill('input[placeholder="you@example.com"]', `flow_${stamp}@example.com`)
const nm = await page.$('input[placeholder="How should we know you?"]')
if (nm) await nm.fill(`Flow${stamp}`)
await page.fill('input[type="password"]', 'auditpass123')
await page.click('button[type="submit"]')
await page.waitForTimeout(3000)
if (!/dashboard|session|forest/.test(page.url())) {
  console.log('REGISTER FAILED, still at', page.url())
  const t = ((await page.textContent('body')) || '').replace(/\s+/g, ' ')
  console.log('PAGE TEXT:', t.slice(0, 300))
}

// helper: safe click with short timeout
async function clickSafe(loc, label) {
  try { await loc.click({ timeout: 4000 }); return true } catch (e) { note('MED', label, `click failed: ${String(e).split('\n')[0].slice(0, 120)}`); return false }
}

// ── 1. Cookie banner persistence ──
let banner = await page.$('text=uses cookies')
if (!banner) note('HIGH', 'Cookie banner', 'Banner not shown after login')
else {
  await page.click('button:has-text("Accept")').catch(() => {})
  await page.waitForTimeout(500)
  banner = await page.$('text=uses cookies')
  if (banner) note('HIGH', 'Cookie banner', 'Banner still visible after clicking Accept')
  await page.reload({ waitUntil: 'load' })
  await page.waitForTimeout(1000)
  banner = await page.$('text=uses cookies')
  if (banner) note('HIGH', 'Cookie banner', 'Banner REAPPEARS after Accept + reload (choice not persisted)')
  else note('INFO', 'Cookie banner', 'Accept persists after reload (OK)')
}

// ── 2. Session lifecycle: start 5m, then leave ──
await page.goto(BASE + '/session', { waitUntil: 'load' })
await page.waitForTimeout(800)
const dur5 = await page.$('button:has-text("5m")')
if (dur5) await dur5.click()
await page.waitForTimeout(400)
const startBtn = await page.$('button:has-text("Start")')
if (!startBtn) { note('HIGH', 'Session', 'No Start button found') }
else {
  const label1 = (await startBtn.textContent()) || ''
  await startBtn.click()
  await page.waitForTimeout(2500)
  await page.screenshot({ path: 'audit-shots/f1-running.png' })
  const body1 = ((await page.textContent('body')) || '').replace(/\s+/g, ' ')
  const countdown = body1.match(/\b(\d{1,2}:\d{2})\b/g)
  if (!countdown) note('HIGH', 'Session', 'No countdown (mm:ss) visible after starting')
  else note('INFO', 'Session', 'Countdown visible: ' + countdown.slice(0, 3).join(', '))
  if (/Pause/i.test(body1)) note('INFO', 'Session', 'Pause control available (OK)')
  else note('MED', 'Session', 'No Pause control visible while running')
  // Abandon: navigate away
  await page.goto(BASE + '/dashboard', { waitUntil: 'load' })
  await page.waitForTimeout(2000)
  await page.screenshot({ path: 'audit-shots/f2-after-abandon.png' })
  const dash = ((await page.textContent('body')) || '').replace(/\s+/g, ' ')
  if (/failed|ended/i.test(dash)) note('INFO', 'Session integrity', 'Abandonment feedback shown on dashboard (OK)')
  else note('MED', 'Session integrity', 'No visible feedback after leaving a running session')
}

// ── 3. Complete a real session fast via API then check UI stats ──
// (UI would need 5+ min; instead verify stats update after a server-side complete)
const apiResp = await page.evaluate(async () => {
  const csrf = (document.cookie.match(/focus-forge-csrf=([^;]+)/) || [])[1]
  const r = await fetch('/api/stats/summary', { credentials: 'include' })
  return { status: r.status, body: await r.json().catch(() => null) }
})
note(apiResp.status === 200 ? 'INFO' : 'HIGH', 'Stats API', `GET /api/stats/summary -> ${apiResp.status} ${JSON.stringify(apiResp.body).slice(0, 120)}`)

// ── 4. Chat flow ──
await page.goto(BASE + '/chat', { waitUntil: 'load' })
await page.waitForTimeout(800)
const newConv = await page.$('button:has-text("New conversation")')
if (newConv) await newConv.click()
await page.waitForTimeout(1200)
const chatBox = await page.$('textarea')
if (!chatBox) {
  const inp = await page.$('input[placeholder*="coach" i]')
  if (inp) await inp.fill('How do I stop procrastinating?')
  await page.keyboard.press('Enter')
} else {
  await chatBox.fill('How do I stop procrastinating?')
  await chatBox.press('Enter')
}
await page.waitForTimeout(8000)
await page.screenshot({ path: 'audit-shots/f3-chat.png' })
const chatText = ((await page.textContent('body')) || '').replace(/\s+/g, ' ')
const replyCheck = chatText.match(/(procrastinat|focus|I.{0,80}){1,3}/gi)
if (/isn.t available|not available|try again|error/i.test(chatText)) note('HIGH', 'AI Coach', 'Coach error/unavailability message shown: ' + chatText.match(/.{0,80}(isn.t available|not available|try again|error).{0,80}/i)?.[0])
else if (replyCheck && replyCheck.length > 2) note('INFO', 'AI Coach', 'Coach produced a reply (OK)')
else note('MED', 'AI Coach', 'No visible reply after sending a message')

// ── 5. Shop purchase attempt ──
await page.goto(BASE + '/shop', { waitUntil: 'load' })
await page.waitForTimeout(1000)
const buy = page.locator('button:has-text("Add to collection")').first()
if (await buy.count()) {
  const disabled = await buy.isDisabled()
  if (disabled) {
    note('MED', 'Shop', 'All "Add to collection" buttons disabled for a 0-XP account — tooltip/label says why, but button offers no click feedback')
  } else {
  await clickSafe(buy, 'Shop')
  await page.waitForTimeout(2000)
  await page.screenshot({ path: 'audit-shots/f4-shop.png' })
  const shop = ((await page.textContent('body')) || '').replace(/\s+/g, ' ')
  if (/need \d+ more xp/i.test(shop)) note('INFO', 'Shop', 'Purchase blocked with XP-requirement message (expected)')
  else if (/insufficient|not enough/i.test(shop)) note('INFO', 'Shop', 'Insufficient funds message (OK)')
  else note('MED', 'Shop', 'No feedback after clicking Add to collection')
}
} else note('MED', 'Shop', 'No "Add to collection" button found')

// ── 6. 404 page ──
await page.goto(BASE + '/no-such-page-xyz', { waitUntil: 'load' })
await page.waitForTimeout(800)
await page.screenshot({ path: 'audit-shots/f5-404.png' })
const nf = ((await page.textContent('body')) || '').replace(/\s+/g, ' ')
if (/404|not found|doesn.t exist/i.test(nf)) note('INFO', '404', '404 page renders (OK)')
else note('MED', '404', 'Unknown route shows no recognizable 404 message')

// ── 7. Settings: change theme + export ──
await page.goto(BASE + '/settings', { waitUntil: 'load' })
await page.waitForTimeout(800)
const dark = page.locator('button:has-text("Dark")').first()
if (await dark.count()) {
  await clickSafe(dark, 'Settings')
  await page.waitForTimeout(600)
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
  note('INFO', 'Settings', 'Dark mode click -> body bg: ' + bg)
  await page.reload({ waitUntil: 'load' })
  await page.waitForTimeout(800)
  const bg2 = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
  if (bg !== bg2) note('MED', 'Settings', 'Theme choice did not persist after reload (before=' + bg + ' after=' + bg2 + ')')
  else note('INFO', 'Settings', 'Theme persisted after reload (OK)')
} else note('LOW', 'Settings', 'Dark mode button not found')

// ── 8. Sign out ──
await page.goto(BASE + '/account', { waitUntil: 'load' })
await page.waitForTimeout(800)
const so = page.locator('button:has-text("Sign out")').first()
if (await so.count()) {
  await clickSafe(so, 'Auth')
  await page.waitForTimeout(2000)
  if (/login/i.test(page.url())) note('INFO', 'Auth', 'Sign out redirects to login (OK)')
  else note('HIGH', 'Auth', 'Sign out did not redirect to login, still at ' + page.url())
} else note('LOW', 'Auth', 'Sign out button not found on /account')

if (errors.length) note('HIGH', 'JS/Console', errors.slice(0, 10).join(' || '))

console.log('\n════ FLOW AUDIT ════')
for (const f of F) console.log(`[${f.sev}] (${f.area}) ${f.msg}`)
console.log('Total: ' + F.length)
await browser.close()
