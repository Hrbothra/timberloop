import { chromium } from 'playwright'
const browser = await chromium.launch({ headless: true })
const ctx = await browser.newContext({ storageState: 'audit/auth-state.json', viewport: { width: 1440, height: 900 } })
const page = await ctx.newPage()
await page.goto('http://127.0.0.1:5173/dashboard', { waitUntil: 'domcontentloaded' })
await page.waitForLoadState('networkidle').catch(() => {})
const seen = []
for (let i = 0; i < 25; i++) {
  await page.keyboard.press('Tab')
  const item = await page.evaluate(() => {
    const el = document.activeElement
    if (!el || el === document.body) return null
    const cs = getComputedStyle(el)
    return {
      tag: el.tagName.toLowerCase(),
      label: (el.getAttribute('aria-label') || el.textContent || el.getAttribute('placeholder') || '').trim().replace(/\s+/g, ' ').slice(0, 60),
      cls: (el.getAttribute('class') || '').slice(0, 160),
      outline: `${cs.outlineStyle} ${cs.outlineWidth} ${cs.outlineColor}`,
      boxShadow: cs.boxShadow,
      ringVisible: cs.outlineStyle !== 'none' && cs.outlineWidth !== '0px' || (cs.boxShadow && cs.boxShadow !== 'none'),
    }
  })
  if (item) seen.push(item)
}
console.log(JSON.stringify(seen, null, 2))
await browser.close()
