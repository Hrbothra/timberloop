// Screenshot the tree comparison sheet (app/audit/tree-sheet.html).
// Usage: node audit/tree-sheet.mjs <after|before> [port]
// Starts its own Vite dev server on port 5199 (strict).
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '../app/node_modules/playwright/index.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const frontend = path.resolve(__dirname, '..')
const label = process.argv[2] || 'after'
const port = Number(process.argv[3]) || 5199
const outDir = path.join(__dirname, 'tree-sheets')
mkdirSync(outDir, { recursive: true })

const vite = spawn(
  process.execPath,
  [path.join(frontend, 'app/node_modules/vite/bin/vite.js'), '--config', 'app/config/vite.sheet.config.js', '--port', String(port), '--strictPort'],
  { cwd: frontend, stdio: ['ignore', 'pipe', 'pipe'] },
)
let viteLog = ''
vite.stdout.on('data', (chunk) => { viteLog += chunk.toString() })
vite.stderr.on('data', (chunk) => { viteLog += chunk.toString() })

const url = `http://127.0.0.1:${port}/audit/tree-sheet.html`
async function waitForServer() {
  for (let i = 0; i < 80; i++) {
    try {
      const res = await fetch(url)
      if (res.ok) return
    } catch {
      // not ready yet
    }
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
  throw new Error(`Vite did not start on ${url}\n${viteLog}`)
}

let browser
try {
  await waitForServer()
  browser = await chromium.launch()
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 })
  page.on('pageerror', (error) => console.error('[sheet page error]', error.message))
  await page.goto(url, { waitUntil: 'networkidle' })
  await page.waitForSelector('#section-all .all-card')
  await page.waitForTimeout(300)

  const sections = ['closeup', 'hero', 'variations', 'stages', 'scale', 'withered']
  for (const name of sections) {
    const locator = page.locator(`#section-${name}`)
    await locator.screenshot({ path: path.join(outDir, `${label}-${name}.png`) })
  }

  const all = page.locator('#section-all')
  await all.screenshot({ path: path.join(outDir, `${label}-all.png`) })
  await page.evaluate(() => window.scrollTo(0, 0))
  const box = await all.evaluate((el) => {
    const r = el.getBoundingClientRect()
    return { x: r.left + window.scrollX, y: r.top + window.scrollY, width: r.width, height: r.height }
  })
  const slices = 4
  for (let i = 0; i < slices; i++) {
    const sliceHeight = Math.ceil(box.height / slices)
    const y = box.y + i * sliceHeight
    const height = Math.min(sliceHeight + 24, box.y + box.height - y)
    await page.screenshot({
      path: path.join(outDir, `${label}-all-${i + 1}.png`),
      fullPage: true,
      clip: { x: box.x, y, width: box.width, height },
    })
  }
  console.log(`Saved ${label} sheet screenshots to ${outDir}`)
} finally {
  if (browser) await browser.close().catch(() => {})
  vite.kill()
}
