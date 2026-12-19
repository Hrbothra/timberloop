import fs from 'node:fs'
import { chromium } from 'playwright'
const meta = JSON.parse(fs.readFileSync('audit/audit-meta.json', 'utf8'))
const auth = JSON.parse(fs.readFileSync('audit/auth-state.json', 'utf8'))
const localAuth = JSON.parse(JSON.stringify(auth))
localAuth.cookies = localAuth.cookies.map(c => ({ ...c, domain: 'localhost' }))
localAuth.origins = [{ origin: 'http://localhost:4173', localStorage: auth.origins[0].localStorage }]
const routes = ['/login', '/home', '/dashboard', '/session', '/forest', '/shop', '/statistics', '/account', '/settings', '/ranked', '/chat', '/goals', `/roadmap/${meta.goalId}`]
const browser = await chromium.launch({ headless: true })
const results = []
for (const route of routes) {
  const ctx = await browser.newContext({ storageState: localAuth, viewport: { width: 390, height: 844 } })
  const page = await ctx.newPage()
  await page.goto('http://localhost:4173' + route, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForLoadState('networkidle', { timeout: 10000 }).catch(() => {})
  await page.addStyleTag({ content: 'html { font-size: 200% !important; } body { zoom: 1 !important; }' })
  await page.waitForTimeout(700)
  const r = await page.evaluate(() => {
    const d = document.documentElement
    const over = [...document.querySelectorAll('body *')].filter(el => {
      const b = el.getBoundingClientRect(); const cs = getComputedStyle(el)
      return b.width > 0 && b.height > 0 && cs.position !== 'fixed' && (b.right > d.clientWidth + 2 || b.left < -2)
    }).slice(0, 6).map(el => ({ tag: el.tagName.toLowerCase(), cls: (el.getAttribute('class') || '').slice(0, 100), w: Math.round(el.getBoundingClientRect().width), right: Math.round(el.getBoundingClientRect().right) }))
    return { scrollW: d.scrollWidth, clientW: d.clientWidth, over, nodes: document.querySelectorAll('*').length }
  })
  results.push({ route, ...r })
  await ctx.close()
}
console.log(JSON.stringify(results, null, 2))
await browser.close()
