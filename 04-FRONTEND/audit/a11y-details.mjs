/**
 * Prints exact axe violation nodes (target + HTML) so fixes can be surgical.
 * Usage (from 04-FRONTEND): node audit/a11y-details.mjs
 */
import { chromium } from 'playwright'
import AxeBuilder from '@axe-core/playwright'
import fs from 'node:fs'
import path from 'node:path'

const BASE = process.env.AUDIT_BASE || 'http://127.0.0.1:5173'
const ROUTES = ['/dashboard', '/goals', '/chat', '/forest', '/login', '/settings', '/ranked']
const state = path.join(process.cwd(), 'audit', 'auth-state.json')

const browser = await chromium.launch({ headless: true })

for (const viewport of [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 },
]) {
  const context = await browser.newContext({ viewport, storageState: fs.existsSync(state) ? state : undefined })
  const page = await context.newPage()
  for (const route of ROUTES) {
    await page.goto(`${BASE}${route}`, { waitUntil: 'domcontentloaded' })
    await page.waitForTimeout(700)
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze()
    const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')
    if (!serious.length) continue
    console.log(`\n### ${viewport.name} ${route}`)
    for (const v of serious) {
      console.log(`\n  ${v.id} (${v.impact}) x${v.nodes.length}`)
      for (const node of v.nodes.slice(0, 6)) {
        console.log(`   target: ${node.target.join(' ')}`)
        console.log(`   html:   ${node.html.slice(0, 220).replace(/\s+/g, ' ')}`)
        const msg = (node.any?.[0]?.message || node.all?.[0]?.message || '').slice(0, 200)
        if (msg) console.log(`   why:    ${msg}`)
      }
      if (v.nodes.length > 6) console.log(`   … ${v.nodes.length - 6} more nodes`)
    }
  }
  await context.close()
}

await browser.close()
