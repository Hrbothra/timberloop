import { chromium } from 'playwright'
import AxeBuilder from '@axe-core/playwright'
const browser = await chromium.launch({ headless: true })
const ctx = await browser.newContext({ storageState: 'audit/auth-state.json', viewport: { width: 390, height: 844 } })
const page = await ctx.newPage()
await page.goto('http://127.0.0.1:5173/account', { waitUntil: 'domcontentloaded' })
await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {})
await page.waitForTimeout(800)
const axe = await new AxeBuilder({ page }).withTags(['wcag2aa']).analyze()
const contrast = axe.violations.filter(v => v.id === 'color-contrast')
const details = await page.evaluate(() => {
  const el = document.querySelector('[class*="max-w-[56px]"]')
  if (!el) return null
  const cs = getComputedStyle(el)
  const card = el.closest('.bg-surface2') || el.parentElement
  const ccs = getComputedStyle(card)
  return { text: el.textContent, color: cs.color, size: cs.fontSize, parentBg: ccs.backgroundColor, html: el.outerHTML }
})
console.log(JSON.stringify({ violations: contrast.map(v => ({ id: v.id, impact: v.impact, nodes: v.nodes.map(n => ({ target: n.target, html: n.html, summary: n.failureSummary })) })), details }, null, 2))
await browser.close()
