import { chromium } from 'playwright'
const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, storageState: 'audit/auth-state.json' })
await context.addCookies([{ name: 'focus-forge-csrf', value: 'audit-csrf-token', domain: '127.0.0.1', path: '/', sameSite: 'Lax' }])
await context.addInitScript(() => {
  localStorage.setItem('ff-user-v2', JSON.stringify({ state: { isAuthenticated: true, email: 'audit.user@timberloop.test', displayName: 'Audit User', avatarInitial: 'A', joinedAt: '2026-01-01T00:00:00.000Z' }, version: 0 }))
  localStorage.setItem('ff-theme', JSON.stringify({ state: { themeMode: 'dark' }, version: 0 }))
})
const page = await context.newPage()
await page.goto('http://127.0.0.1:5173/session', { waitUntil: 'networkidle' })
await page.waitForTimeout(1000)
const data = await page.evaluate(() => {
  const root = document.querySelector('[aria-label*="terrarium"]')
  const r = root.getBoundingClientRect()
  const point = { x: r.x + r.width / 2, y: r.y + r.height * 0.55 }
  const stack = document.elementsFromPoint(point.x, point.y).slice(0, 8).map((el) => {
    const cs = getComputedStyle(el)
    return {
      tag: el.tagName,
      cls: (el.getAttribute('class') || '').slice(0, 90),
      bg: cs.backgroundColor,
      bgImage: cs.backgroundImage.slice(0, 80),
      filter: cs.filter,
      opacity: cs.opacity,
      transform: cs.transform,
      rect: [Math.round(el.getBoundingClientRect().x), Math.round(el.getBoundingClientRect().y), Math.round(el.getBoundingClientRect().width), Math.round(el.getBoundingClientRect().height)],
    }
  })
  const treeWrap = root.querySelector('div.absolute.inset-0')?.nextElementSibling
  return { stack, treeWrap: treeWrap ? { cls: treeWrap.className, bg: getComputedStyle(treeWrap).backgroundColor } : null }
})
console.log(JSON.stringify(data, null, 2).slice(0, 4000))
await page.locator('[aria-label*="terrarium"]').first().screenshot({ path: 'audit/after/terrarium-only.png' })
await browser.close()
