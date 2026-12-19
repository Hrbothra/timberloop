import { chromium } from 'playwright'
const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, storageState: 'audit/auth-state.json' })
await context.addInitScript(() => {
  localStorage.setItem('ff-theme', JSON.stringify({ state: { themeMode: 'dark' }, version: 0 }))
  localStorage.setItem('ff-appearance-v1', JSON.stringify({ state: { background: 'forest' }, version: 0 }))
})
const page = await context.newPage()
await page.goto('http://localhost:5173/session', { waitUntil: 'networkidle' })
await page.waitForTimeout(800)
const info = await page.evaluate(() => {
  const h1 = document.querySelector('h1')
  return {
    h1: h1?.outerHTML.slice(0, 220),
    color: h1 ? getComputedStyle(h1).color : null,
    theme: localStorage.getItem('ff-theme'),
    appearance: localStorage.getItem('ff-appearance-v1'),
    session: localStorage.getItem('ff-session-prefs')?.slice(0, 160),
    bodyHasSpotify: document.body.innerText.includes('Spotify'),
    bodyHasFocusSound: document.body.innerText.includes('Focus sound'),
    h1Count: document.querySelectorAll('h1').length,
    text: document.body.innerText.slice(0, 180),
  }
})
console.log(JSON.stringify(info, null, 2))
await browser.close()
