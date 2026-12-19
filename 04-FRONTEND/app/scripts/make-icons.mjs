/**
 * Rasterizes the Timberloop brand mark into every icon size used by the app
 * and PWA manifest. Run from 04-FRONTEND/app: node scripts/make-icons.mjs
 */
import { chromium } from 'playwright'
import { mkdirSync, readFileSync, writeFileSync, copyFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const ICONS = path.join(APP, 'public', 'icons')
mkdirSync(ICONS, { recursive: true })

const svg = readFileSync(path.join(APP, 'src', 'assets', 'favicon.svg'), 'utf8')
copyFileSync(path.join(APP, 'src', 'assets', 'favicon.svg'), path.join(ICONS, 'icon.svg'))
copyFileSync(path.join(APP, 'src', 'assets', 'favicon.svg'), path.join(APP, 'public', 'assets', 'favicon.svg'))

const SIZES = { '16x16.png': 16, '32x32.png': 32, '48x48.png': 48, '128x128.png': 128, '128x128@2x.png': 256, '180x180.png': 180, '192x192.png': 192, '256x256.png': 256, '512x512.png': 512 }

const browser = await chromium.launch()
const page = await browser.newPage({ deviceScaleFactor: 1 })
for (const [file, size] of Object.entries(SIZES)) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<style>html,body{margin:0;padding:0;background:transparent}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`)
  await page.screenshot({ path: path.join(ICONS, file), omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } })
  console.log('wrote', file, `${size}px`)
}
await browser.close()

// Build a real .ico wrapping the 32px PNG (PNG-in-ICO, supported by all modern browsers).
const png = readFileSync(path.join(ICONS, '32x32.png'))
const header = Buffer.alloc(6)
header.writeUInt16LE(0, 0); header.writeUInt16LE(1, 2); header.writeUInt16LE(1, 4)
const entry = Buffer.alloc(16)
entry.writeUInt8(32, 0); entry.writeUInt8(32, 1); entry.writeUInt8(0, 2); entry.writeUInt8(0, 3)
entry.writeUInt16LE(1, 4); entry.writeUInt16LE(32, 6); entry.writeUInt32LE(png.length, 8); entry.writeUInt32LE(22, 12)
writeFileSync(path.join(ICONS, 'icon.ico'), Buffer.concat([header, entry, png]))
console.log('wrote icon.ico')
