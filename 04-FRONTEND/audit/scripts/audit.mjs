import { chromium } from 'playwright'

const BASE = 'http://127.0.0.1:5173'
const PAGES = ['/login', '/dashboard', '/forest', '/shop', '/account', '/settings', '/goals', '/ranked', '/session', '/nope']

async function main() {
  const browser = await chromium.launch({ headless: true })
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (err) => errors.push(`[pageerror] ${err.message}`))

  // Login first
  await page.goto(`${BASE}/login`, { waitUntil: 'networkidle' })
  await page.click('button:has-text("Create account")')
  await page.fill('input[placeholder="How should we know you?"]', 'Smoke Tester')
  await page.fill('input[type="email"]', 'smoke@example.com')
  await page.fill('input[type="password"]', 'smokepassword123')
  await page.click('button:has-text("Create account & start focusing")')
  await page.waitForURL('**/dashboard', { timeout: 15000 })

  let totalButtons = 0
  let smallButtons = 0
  const smallList = []

  for (const path of PAGES) {
    await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(600)
    const buttons = await page.locator('button').all()
    for (const b of buttons) {
      const box = await b.boundingBox()
      const visible = await b.isVisible().catch(() => false)
      if (!visible) continue
      totalButtons++
      if (box && box.width < 44 && box.height < 44) {
        smallButtons++
        const txt = await b.textContent().catch(() => '')
        const aria = await b.getAttribute('aria-label').catch(() => null)
        smallList.push({ path, size: `${box.width.toFixed(0)}x${box.height.toFixed(0)}`, txt: txt.slice(0, 40), aria })
      }
    }
  }

  console.log(`── Touch target audit (mobile 390px) ──`)
  console.log(`  Visible buttons checked: ${totalButtons}`)
  console.log(`  Below 44px: ${smallButtons}`)
  for (const s of smallList) {
    console.log(`  ⚠ ${s.path} | ${s.size} | "${s.txt}" | aria="${s.aria}"`)
  }
  console.log(`  Result: ${smallButtons === 0 ? 'PASS' : 'FAIL'}`)

  // Also check inputs
  let smallInputs = 0
  for (const path of PAGES) {
    await page.goto(`${BASE}${path}`, { waitUntil: 'networkidle' })
    await page.waitForTimeout(400)
    const inputs = await page.locator('input').all()
    for (const inp of inputs) {
      const box = await inp.boundingBox()
      const visible = await inp.isVisible().catch(() => false)
      if (!visible || !box) continue
      if (box.height < 44) {
        smallInputs++
        const type = await inp.getAttribute('type').catch(() => '?')
        console.log(`  ⚠ small input ${path} | ${box.width.toFixed(0)}x${box.height.toFixed(0)} | type=${type}`)
      }
    }
  }
  console.log(`  Inputs below 44px height: ${smallInputs}`)

  console.log(`\n── Console errors ──`)
  console.log(errors.length === 0 ? '  none' : errors.join('\n'))

  await browser.close()
}

main().catch((e) => { console.error(e); process.exit(1) })