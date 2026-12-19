import { chromium } from 'playwright'

const browser = await chromium.launch({
  args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'],
})
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  storageState: 'audit/auth-state.json',
  permissions: ['camera'],
})
const page = await context.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
page.on('console', (m) => {
  if (m.type() === 'error' && !m.text().includes('403')) errors.push(`console: ${m.text().slice(0, 160)}`)
})

await page.goto('http://127.0.0.1:5173/session', { waitUntil: 'networkidle' })
await page.getByRole('button', { name: 'Turn on camera' }).click()
await page.waitForTimeout(9000)

console.log('tracking details present:', await page.getByText('Tracking details').count())
await page.getByText('Tracking details').click()
console.log('readout:', (await page.locator('p.font-mono').first().textContent())?.trim())
console.log('sensitivity select:', await page.locator('select').count())

await page.getByRole('button', { name: /Calibrate for me|Recalibrate/ }).click()
await page.waitForTimeout(700)
console.log('overlay step:', (await page.getByText(/Step 1 of 5/).count()) > 0)
console.log('prompt:', (await page.getByText('Look straight at the dot').count()) > 0)
await page.screenshot({ path: 'audit/after/desktop-calibrating.png', fullPage: true })

await page.waitForTimeout(9000)
const abort = await page.getByText(/Could not see your eyes/).count()
console.log('graceful abort without a face:', abort)
console.log('overlay closed:', (await page.getByText(/Step 1 of 5/).count()) === 0)
console.log('errors:', errors.length ? errors.slice(0, 5) : 'none')

await browser.close()
