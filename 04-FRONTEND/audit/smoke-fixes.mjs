import { chromium } from 'playwright'
import fs from 'node:fs'

fs.mkdirSync('audit/after', { recursive: true })
const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: { width: 1440, height: 1000 },
  storageState: 'audit/auth-state.json',
  colorScheme: 'dark',
})
await context.addInitScript(() => {
  localStorage.setItem(
    'ff-user-v2',
    JSON.stringify({
      state: {
        isAuthenticated: true,
        email: 'audit.user@timberloop.test',
        displayName: 'Audit User',
        avatarInitial: 'A',
        joinedAt: '2026-01-01T00:00:00.000Z',
      },
      version: 0,
    })
  )
  localStorage.setItem('ff-theme', JSON.stringify({ state: { themeMode: 'dark' }, version: 0 }))
  localStorage.setItem('ff-appearance-v1', JSON.stringify({ state: { background: 'forest' }, version: 0 }))
})
const page = await context.newPage()
const errors = []
page.on('pageerror', (e) => errors.push(e.message))

await page.goto('http://127.0.0.1:5173/session', { waitUntil: 'networkidle' })
await page.waitForTimeout(700)
await page.screenshot({ path: 'audit/after/dark-theme-light-bg-setup.png', fullPage: true })
const titleColor = await page.locator('h1').first().evaluate((el) => getComputedStyle(el).color)
console.log('title color on light bg (dark theme):', titleColor)

await page.goto('http://127.0.0.1:5173/shop', { waitUntil: 'networkidle' })
await page.waitForTimeout(500)
await page.screenshot({ path: 'audit/after/dark-shop.png', fullPage: true })

await page.goto('http://127.0.0.1:5173/session', { waitUntil: 'networkidle' })
await page.getByLabel('Spotify link').fill('https://open.spotify.com/playlist/37i9dQZF1DX3rxVfibe1L0?si=test')
await page.getByRole('button', { name: 'Embed' }).click()
await page.waitForTimeout(1200)
const frame = page.locator('iframe[title="Spotify player"]')
console.log('spotify iframe count:', await frame.count())
if (await frame.count()) console.log('spotify src:', (await frame.getAttribute('src'))?.slice(0, 90))
await page.screenshot({ path: 'audit/after/spotify-embed.png', fullPage: true })

console.log('errors:', errors.length ? errors.slice(0, 5) : 'none')
await browser.close()
