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

  // Check NotFound page
  await page.goto(`${BASE}/nope`, { waitUntil: 'networkidle' })
  await page.waitForTimeout(500)

  const buttons = await page.locator('button').all()
  console.log(`── NotFound buttons (${buttons.length}) ──`)
  for (const b of buttons) {
    const box = await b.boundingBox()
    const txt = await b.textContent().catch(() => '')
    const aria = await b.getAttribute('aria-label').catch(() => null)
    const cls = await b.getAttribute('class').catch(() => '')
    console.log(`  ${box ? box.width.toFixed(0)+'x'+box.height.toFixed(0) : 'no-box'} | "${txt.slice(0,40)}" | aria="${aria}" | cls="${cls.slice(0,60)}"`)
  }

  // Also check all elements with role="button"
  const roleButtons = await page.locator('[role="button"]').all()
  console.log(`── NotFound role=button (${roleButtons.length}) ──`)
  for (const b of roleButtons) {
    const box = await b.boundingBox()
    const txt = await b.textContent().catch(() => '')
    const aria = await b.getAttribute('aria-label').catch(() => null)
    console.log(`  ${box ? box.width.toFixed(0)+'x'+box.height.toFixed(0) : 'no-box'} | "${txt.slice(0,40)}" | aria="${aria}"`)
  }

  await browser.close()
}

main().catch((e) => { console.error(e); process.exit(1) })