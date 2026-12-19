import fs from 'node:fs'
import { chromium } from 'playwright'
const meta = JSON.parse(fs.readFileSync('audit/audit-meta.json', 'utf8'))
const routes = ['/','/login','/home','/about','/privacy','/faqs','/dashboard','/session','/forest','/shop','/statistics','/account','/settings','/ranked','/chat','/goals',`/roadmap/${meta.goalId}`,'/nope']
const browser = await chromium.launch({ headless: true })
const ctx = await browser.newContext({ storageState: 'audit/auth-state.json', viewport: { width: 320, height: 568 } })
const page = await ctx.newPage()
const out = []
for (const route of routes) {
  const errors = []
  page.removeAllListeners('pageerror')
  page.on('pageerror', e => errors.push(String(e.message || e)))
  await page.goto('http://127.0.0.1:5173' + route, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await page.waitForLoadState('networkidle', { timeout: 6000 }).catch(() => {})
  await page.waitForTimeout(route === '/forest' ? 2500 : 600)
  const r = await page.evaluate(() => {
    const d = document.documentElement
    const overflowing = [...document.querySelectorAll('body *')].filter(el => {
      const cs = getComputedStyle(el); const b = el.getBoundingClientRect()
      return b.width > 0 && b.height > 0 && cs.position !== 'fixed' && (b.right > d.clientWidth + 1 || b.left < -1)
    }).slice(0, 8).map(el => ({ tag: el.tagName.toLowerCase(), cls: (el.getAttribute('class')||'').slice(0,120), w: Math.round(el.getBoundingClientRect().width), left: Math.round(el.getBoundingClientRect().left), right: Math.round(el.getBoundingClientRect().right) }))
    return { scrollW: d.scrollWidth, clientW: d.clientWidth, overflowing, nodes: document.querySelectorAll('*').length }
  })
  out.push({ route, ...r, errors })
}
console.log(JSON.stringify(out, null, 2))
await browser.close()
