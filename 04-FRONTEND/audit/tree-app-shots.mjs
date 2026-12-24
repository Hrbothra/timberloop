// Capture real app pages that use TreeArt (dashboard, shop, forest grid).
// Usage: node audit/tree-app-shots.mjs [baseUrl]
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '../app/node_modules/playwright/index.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const BASE = process.argv[2] || 'http://127.0.0.1:5173'
const outDir = path.join(__dirname, 'tree-sheets')
mkdirSync(outDir, { recursive: true })
const email = `tree-shots-${Date.now()}@example.com`
const password = 'TreeShots!234'

const browser = await chromium.launch({ headless: true })
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
const errors = []
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text().slice(0, 200)) })
page.on('pageerror', (e) => errors.push('pageerror: ' + String(e).slice(0, 200)))

try {
  await page.goto(BASE + '/login', { waitUntil: 'networkidle', timeout: 30000 })
  await page.locator('button[aria-pressed]', { hasText: /create account/i }).first().click({ timeout: 8000 })
  await page.locator('input[type="text"]').first().fill('Tree Shots')
  await page.locator('input[type="email"]').first().fill(email)
  await page.locator('input[type="password"]').first().fill(password)
  await page.locator('button[type="submit"]').first().click()
  await page.waitForURL((u) => !String(u).includes('/login'), { timeout: 15000 })

  // Plant one tree through the same-origin API so the forest/grid views have content.
  await page.evaluate(async () => {
    const csrf = document.cookie.split('; ').find((c) => c.startsWith('timberloop-csrf='))?.split('=')[1]
    const headers = { 'Content-Type': 'application/json', 'X-CSRF-Token': csrf || '' }
    const r = await fetch('/api/session/start', { method: 'POST', headers, body: JSON.stringify({ durationMinutes: 10 }) })
    if (!r.ok) return
    const d = await r.json()
    await fetch('/api/session/complete', {
      method: 'POST',
      headers,
      body: JSON.stringify({ id: d.session.id, activeFocusSeconds: 600 }),
    })
  })

  await page.goto(BASE + '/dashboard', { waitUntil: 'networkidle', timeout: 30000 })
  await page.waitForTimeout(500)
  await page.screenshot({ path: path.join(outDir, 'app-dashboard.png') })

  await page.goto(BASE + '/shop', { waitUntil: 'networkidle', timeout: 30000 })
  await page.waitForTimeout(600)
  await page.screenshot({ path: path.join(outDir, 'app-shop.png') })

  await page.goto(BASE + '/forest', { waitUntil: 'networkidle', timeout: 30000 })
  await page.waitForTimeout(800)
  await page.screenshot({ path: path.join(outDir, 'app-forest-3d.png') })
  const gridBtn = page.getByRole('button', { name: 'Field Grid' })
  if (await gridBtn.count()) {
    await gridBtn.first().click()
    await page.waitForTimeout(300)
    await page.screenshot({ path: path.join(outDir, 'app-forest-grid.png') })
  }
  console.log('Saved app screenshots. console errors:', errors.length ? errors : 'none')
} finally {
  await browser.close()
}
