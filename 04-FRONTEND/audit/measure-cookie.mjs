import { chromium } from 'playwright'

const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  storageState: 'audit/auth-state.json',
})
const page = await context.newPage()
await page.goto('http://127.0.0.1:5173/dashboard', { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(1800)

const info = await page.evaluate(() => {
  const el = document.querySelector('button[aria-label="Decline optional cookies"]')
  if (!el) return { error: 'not found' }
  const r = el.getBoundingClientRect()
  const aside = el.closest('aside')
  const ar = aside?.getBoundingClientRect()
  const accept = aside?.querySelector('button.btn--primary')?.getBoundingClientRect()
  const points = [
    ['center', r.left + r.width / 2, r.top + r.height / 2],
    ['top', r.left + r.width / 2, r.top + 6],
    ['bottom', r.left + r.width / 2, r.bottom - 6],
    ['left', r.left + 4, r.top + r.height / 2],
    ['right', r.right - 4, r.top + r.height / 2],
  ]
  return {
    rect: { x: r.x, y: r.y, w: r.width, h: r.height },
    aside: ar ? { x: ar.x, y: ar.y, w: ar.width, h: ar.height } : null,
    accept: accept ? { x: accept.x, y: accept.y, w: accept.width, h: accept.height } : null,
    viewport: { w: innerWidth, h: innerHeight },
    hits: points.map(([name, x, y]) => {
      const hit = document.elementFromPoint(x, y)
      return [name, (hit?.textContent || hit?.tagName || '').trim().slice(0, 40), hit === el || el.contains(hit)]
    }),
    asideTransform: aside ? getComputedStyle(aside).transform : null,
    asideAnimation: aside ? getComputedStyle(aside).animationName : null,
  }
})
console.log(JSON.stringify(info, null, 2))
await browser.close()
