import { chromium } from 'playwright'
const browser = await chromium.launch({ headless: true })
const ctx = await browser.newContext({ storageState: 'audit/auth-state.json', viewport: { width: 1440, height: 900 } })
const page = await ctx.newPage()

// Consent: clear after page load (no beforeEach init script re-seeding it).
await page.goto('http://127.0.0.1:5173/dashboard', { waitUntil: 'domcontentloaded' })
await page.evaluate(() => localStorage.removeItem('timberloop.consent'))
await page.reload()
const banner = page.getByRole('dialog', { name: 'Cookie and privacy notice' })
const visibleAfterClear = await banner.isVisible().catch(() => false)
if (visibleAfterClear) {
  await page.getByRole('button', { name: 'Accept' }).click()
  await page.reload()
}
const hiddenAfterAccept = !(await banner.isVisible().catch(() => false))

// Palette: check whether immediate typing is captured before focus arrives.
await page.goto('http://127.0.0.1:5173/dashboard', { waitUntil: 'domcontentloaded' })
await page.waitForLoadState('networkidle').catch(() => {})
await page.keyboard.press('Control+k')
await page.keyboard.type('goals')
const beforeFocus = await page.getByRole('combobox').inputValue()
const optionVisible = await page.getByRole('option', { name: /Goals/ }).first().isVisible()
await page.keyboard.press('Enter')
const urlAfterEnterNoFocus = page.url()

// Retry with explicit focus wait.
await page.goto('http://127.0.0.1:5173/dashboard', { waitUntil: 'domcontentloaded' })
await page.waitForLoadState('networkidle').catch(() => {})
await page.keyboard.press('Control+k')
const combo = page.getByRole('combobox')
await combo.waitFor({ state: 'visible' })
await combo.focus()
await page.keyboard.type('goals')
const afterFocus = await combo.inputValue()
await page.keyboard.press('Enter')
await page.waitForTimeout(500)
const urlAfterEnterFocused = page.url()

console.log(JSON.stringify({ visibleAfterClear, hiddenAfterAccept, beforeFocus, optionVisible, urlAfterEnterNoFocus, afterFocus, urlAfterEnterFocused }, null, 2))
await browser.close()
