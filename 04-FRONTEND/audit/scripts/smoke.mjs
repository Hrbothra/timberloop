import { chromium } from 'playwright'

const BASE = 'http://127.0.0.1:5174'

async function main() {
  const browser = await chromium.launch({ headless: true })
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  const page = await context.newPage()
  const errors = []

  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`[console.error] ${msg.text()}`)
  })
  page.on('pageerror', (err) => errors.push(`[pageerror] ${err.message}`))
  page.on('requestfailed', (req) => errors.push(`[requestfailed] ${req.url()} ${req.failure()?.errorText}`))

  const shots = []

  async function nav(name, path) {
    await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(400)
    await page.screenshot({ path: `screenshots/${name}.png` })
    shots.push(name)
    console.log(`✓ ${name} (${path})`)
  }

  await nav('login', '/login')
  // Register a fresh account: switch to register mode first, then fill fields
  await page.click('button:has-text("Create account")')
  await page.fill('input[placeholder="How should we know you?"]', 'Smoke Tester')
  await page.fill('input[type="email"]', 'smoke@example.com')
  await page.fill('input[type="password"]', 'smokepassword123')
  await page.click('button:has-text("Create account & start focusing")')
  await page.waitForURL('**/dashboard', { timeout: 15000 })
  await page.waitForTimeout(600)
  await page.screenshot({ path: 'screenshots/dashboard.png' })
  shots.push('dashboard')
  console.log('✓ dashboard (after register)')

  await nav('forest', '/forest')
  await page.waitForTimeout(800)
  await page.screenshot({ path: 'screenshots/forest-loading.png' })
  shots.push('forest-loading')
  console.log('✓ forest (3D scene loading)')

  await page.goto(`${BASE}/forest`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(2500)
  await page.screenshot({ path: 'screenshots/forest-3d.png' })
  shots.push('forest-3d')
  console.log('✓ forest (3D rendered)')

  await nav('shop', '/shop')
  await nav('account', '/account')
  await nav('settings', '/settings')
  await nav('goals', '/goals')
  await nav('ranked', '/ranked')
  await nav('session', '/session')
  await nav('notfound', '/nope')

  console.log('\n=== ERRORS ===')
  if (errors.length === 0) console.log('none')
  else errors.forEach((e) => console.log(e))

  console.log(`\nScreenshots: ${shots.length}`)
  await browser.close()
}

main().catch((e) => { console.error(e); process.exit(1) })