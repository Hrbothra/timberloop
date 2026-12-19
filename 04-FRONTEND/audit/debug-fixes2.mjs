import { chromium } from 'playwright'
const browser = await chromium.launch()
const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, storageState: 'audit/auth-state.json' })
const page = await context.newPage()
const responses = []
page.on('response', (r) => { if (r.url().includes('/api/')) responses.push(`${r.status()} ${r.url().replace('http://localhost:5173','')}`) })
await page.goto('http://localhost:5173/session', { waitUntil: 'networkidle' })
await page.waitForTimeout(1200)
console.log(JSON.stringify(await page.evaluate(() => ({
  pathname: location.pathname,
  user: localStorage.getItem('ff-user-v2')?.slice(0, 120),
  title: document.title,
  headings: [...document.querySelectorAll('h1')].map(h => h.innerText.slice(0, 60)),
  text: document.body.innerText.slice(0, 120),
})), null, 2))
console.log('api:', responses.slice(0, 8))
await page.screenshot({ path: 'audit/after/debug-session.png' })
await browser.close()
