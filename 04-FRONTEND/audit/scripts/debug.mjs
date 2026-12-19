import { chromium } from 'playwright'

const BASE = 'http://127.0.0.1:5174'

async function main() {
  const browser = await chromium.launch({ headless: true })
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const page = await context.newPage()

  // Login first
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' })
  await page.click('button:has-text("Create account")')
  await page.fill('input[placeholder="How should we know you?"]', 'Smoke Tester')
  await page.fill('input[type="email"]', 'smoke@example.com')
  await page.fill('input[type="password"]', 'smokepassword123')
  await page.click('button:has-text("Create account & start focusing")')
  await page.waitForURL('**/dashboard', { timeout: 15000 })
  await page.waitForTimeout(500)

  // List all buttons with their sizes
  const buttons = await page.locator('button').all()
  console.log(`── Dashboard buttons (${buttons.length}) ──`)
  for (const b of buttons) {
    const box = await b.boundingBox()
    const txt = await b.textContent().catch(() => '')
    const aria = await b.getAttribute('aria-label').catch(() => null)
    const cls = await b.getAttribute('class').catch(() => '')
    console.log(`  ${box ? box.width.toFixed(0)+'x'+box.height.toFixed(0) : 'no-box'} | "${txt.slice(0,40)}" | aria="${aria}" | cls="${cls.slice(0,60)}"`)
  }

  // Check the forest reset button specifically
  await page.goto(`${BASE}/forest`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(2500)
  const resetBtn = await page.locator('button[aria-label="Reset forest view"]').first()
  const exists = await resetBtn.count()
  console.log(`\n── Reset button count: ${exists} ──`)
  if (exists > 0) {
    const box = await resetBtn.boundingBox()
    const visible = await resetBtn.isVisible()
    console.log(`  box: ${JSON.stringify(box)}, visible: ${visible}`)
  }

  // Check all buttons on forest page
  const fbuttons = await page.locator('button').all()
  console.log(`── Forest buttons (${fbuttons.length}) ──`)
  for (const b of fbuttons) {
    const box = await b.boundingBox()
    const txt = await b.textContent().catch(() => '')
    const aria = await b.getAttribute('aria-label').catch(() => null)
    console.log(`  ${box ? box.width.toFixed(0)+'x'+box.height.toFixed(0) : 'no-box'} | "${txt.slice(0,40)}" | aria="${aria}"`)
  }

  await browser.close()
}

main().catch((e) => { console.error(e); process.exit(1) })