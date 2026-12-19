import { chromium } from 'playwright'

const BASE = 'http://127.0.0.1:5174'

async function main() {
  const browser = await chromium.launch({ headless: true })
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (err) => errors.push(`[pageerror] ${err.message}`))
  page.on('requestfailed', (req) => errors.push(`[requestfailed] ${req.url()} ${req.failure()?.errorText}`))

  const report = []

  async function inspect(name, path, checks) {
    await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(500)
    const results = []
    for (const c of checks) {
      const el = await page.locator(c.sel).first()
      const visible = el ? await el.isVisible().catch(() => false) : false
      const text = el ? await el.textContent().catch(() => null) : null
      results.push({ check: c.describe, visible, text: text ? text.slice(0, 80) : null })
    }
    report.push({ name, path, results })
    console.log(`\n── ${name} (${path}) ──`)
    for (const r of results) {
      console.log(`  ${r.visible ? '✓' : '✗'} ${r.check}${r.text ? ' :: ' + r.text : ''}`)
    }
  }

  await inspect('Login', '/login', [
    { sel: 'text=Sign in', describe: 'Sign in tab' },
    { sel: 'text=Create account', describe: 'Create account tab' },
    { sel: 'input[type="email"]', describe: 'Email field' },
    { sel: 'input[type="password"]', describe: 'Password field' },
    { sel: 'text=Timberloop', describe: 'Brand name' },
  ])

  await page.click('button:has-text("Create account")')
  await page.fill('input[placeholder="How should we know you?"]', 'Smoke Tester')
  await page.fill('input[type="email"]', 'smoke@example.com')
  await page.fill('input[type="password"]', 'smokepassword123')
  await page.click('button:has-text("Create account & start focusing")')
  await page.waitForURL('**/dashboard', { timeout: 15000 })
  await page.waitForTimeout(600)

  await inspect('Dashboard', '/dashboard', [
    { sel: 'text=Good', describe: 'Greeting' },
    { sel: 'text=Plant your first tree', describe: 'Primary CTA' },
    { sel: 'text=Your forest', describe: 'Forest link' },
  ])

  await inspect('Forest', '/forest', [
    { sel: 'text=Your forest', describe: 'Forest heading' },
    { sel: 'button[aria-label="Reset forest view"]', describe: 'Reset view button' },
    { sel: 'text=Drag to look', describe: 'Hint text' },
  ])
  // Wait for 3D scene to load
  await page.waitForTimeout(2000)
  await inspect('Forest 3D loaded', '/forest', [
    { sel: 'canvas', describe: 'WebGL canvas rendered' },
  ])

  await inspect('Shop', '/shop', [
    { sel: 'text=Tree Collection', describe: 'Shop heading' },
  ])
  await inspect('Account', '/account', [
    { sel: 'text=Overview', describe: 'Overview section' },
    { sel: 'text=Activity', describe: 'Activity section' },
  ])
  await inspect('Settings', '/settings', [
    { sel: 'text=Appearance', describe: 'Appearance section' },
  ])
  await inspect('Goals', '/goals', [
    { sel: 'text=Goals', describe: 'Goals heading' },
  ])
  await inspect('Ranked', '/ranked', [
    { sel: 'text=Ranked', describe: 'Ranked heading' },
  ])
  await inspect('Session', '/session', [
    { sel: 'text=What will you grow today?', describe: 'Session heading' },
  ])
  await inspect('NotFound', '/nope', [
    { sel: 'text=This path hasn', describe: '404 error' },
  ])

  // Check touch target sizes on mobile
  const mobileContext = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const mobilePage = await mobileContext.newPage()
  await mobilePage.goto(`${BASE}/dashboard`, { waitUntil: 'networkidle' })
  await mobilePage.waitForTimeout(500)
  const buttons = await mobilePage.locator('button').all()
  let smallButtons = 0
  for (const b of buttons) {
    const box = await b.boundingBox()
    if (box && box.width < 44 && box.height < 44) {
      const txt = await b.textContent().catch(() => '')
      smallButtons++
      console.log(`  ⚠ small button ${box.width}x${box.height}: "${txt.slice(0,40)}"`)
    }
  }
  console.log(`\n── Mobile touch targets ──`)
  console.log(`  Buttons checked: ${buttons.length}, below 44px: ${smallButtons}`)

  // Check html lang attribute
  const lang = await page.locator('html').getAttribute('lang')
  console.log(`\n── Accessibility ──`)
  console.log(`  html lang: ${lang}`)

  // Check focus-visible on keyboard nav
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' })
  await page.keyboard.press('Tab')
  const focusedTag = await page.evaluate(() => document.activeElement.tagName)
  const focusedOutline = await page.evaluate(() => {
    const el = document.activeElement
    return window.getComputedStyle(el).outline
  })
  console.log(`  Focusable after Tab: ${focusedTag}, outline: ${focusedOutline}`)

  console.log(`\n── Console/page errors ──`)
  console.log(errors.length === 0 ? '  none' : errors.join('\n'))

  await browser.close()
}

main().catch((e) => { console.error(e); process.exit(1) })