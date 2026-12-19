import { chromium } from 'playwright'
import fs from 'node:fs'

const BASE = 'http://127.0.0.1:5173'
fs.mkdirSync('audit/after', { recursive: true })

const browser = await chromium.launch({
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
})

async function run(viewport, label) {
  const context = await browser.newContext({
    viewport,
    storageState: 'audit/auth-state.json',
    permissions: ['camera'],
  })
  const page = await context.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text().slice(0, 180)}`)
  })

  await page.goto(`${BASE}/session`, { waitUntil: 'networkidle' })
  console.log(`\n[${label}] h1:`, (await page.locator('h1').first().textContent())?.trim())
  console.log(`[${label}] focus-sound panel:`, await page.getByRole('region', { name: 'Focus sound' }).count())
  console.log(`[${label}] iframes (spotify should be 0):`, await page.locator('iframe').count())
  console.log(`[${label}] default track:`, (await page.getByRole('button', { name: /Focus noise/ }).count()) > 0)
  await page.screenshot({ path: `audit/after/${label}-setup.png`, fullPage: true })

  await page.getByRole('button', { name: /^Start —/ }).click()
  await page.waitForTimeout(1200)
  console.log(`[${label}] focusing label:`, await page.getByText('Focusing', { exact: true }).count())
  console.log(`[${label}] mini popup:`, await page.getByLabel('Cancel focus session').count())

  await page.getByRole('button', { name: 'Turn on camera' }).click()
  await page.waitForTimeout(9000)
  const gaze = await page
    .locator('span')
    .filter({ hasText: /Loading eye tracker|Look at the screen|No face detected|Eye tracking unavailable|Looking away|Looking at the screen/ })
    .first()
    .textContent()
    .catch(() => 'none')
  console.log(`[${label}] gaze state:`, gaze?.trim())
  await page.screenshot({ path: `audit/after/${label}-live.png`, fullPage: true })

  await page.getByRole('button', { name: 'Abandon session' }).click()
  await page.waitForTimeout(800)
  console.log(`[${label}] failed card:`, await page.getByText('Session ended early').count())
  console.log(`[${label}] mini popup after fail (should be 0):`, await page.getByLabel('Cancel focus session').count())
  console.log(`[${label}] try again:`, await page.getByRole('button', { name: 'Try again' }).count())
  console.log(`[${label}] back to dashboard:`, await page.getByRole('button', { name: 'Back to dashboard' }).count())
  await page.screenshot({ path: `audit/after/${label}-failed.png`, fullPage: true })

  // Cancel from the mini popup while live.
  await page.getByRole('button', { name: 'Try again' }).click()
  await page.getByRole('button', { name: /^Start —/ }).click()
  await page.waitForTimeout(600)
  await page.getByLabel('Cancel focus session').click()
  await page.waitForTimeout(500)
  console.log(`[${label}] mini popup after cancel (should be 0):`, await page.getByLabel('Cancel focus session').count())
  console.log(`[${label}] back to setup:`, await page.getByText('What will you grow today?').count())

  console.log(`[${label}] errors:`, errors.length ? errors.slice(0, 6) : 'none')
  await context.close()
}

await run({ width: 1440, height: 1000 }, 'desktop')
await run({ width: 390, height: 844 }, 'mobile')
await browser.close()
