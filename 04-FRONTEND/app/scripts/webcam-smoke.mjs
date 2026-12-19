/**
 * Live webcam smoke test.
 *
 * Feeds a recorded face clip to Chromium's fake camera and mounts the real
 * PresenceCam + useGazeTracking pipeline, then asserts:
 *   1. the face model loads and a face is tracked (focused state + metrics)
 *   2. camera off → on restarts tracking (the loop-restart regression)
 *   3. a clip with no face reaches the "No face detected" state
 *
 * Run: npm run test:webcam
 * Requires ffmpeg on PATH to build the Y4M fixtures from the checked-in
 * portrait (scripts/webcam-harness/face-source.jpg) when they are missing.
 */
import { spawn, spawnSync } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url))
const APP_DIR = path.resolve(SCRIPT_DIR, '..')
const CONFIG_DIR = path.join(APP_DIR, 'config')
const SOURCE = path.join(SCRIPT_DIR, 'face-source.jpg')
// Generated clips stay out of the repository (qa-tmp is ignored).
const FIXTURES = path.join(APP_DIR, 'qa-tmp', 'fixtures')
const PORT = 5199
const BASE = `http://127.0.0.1:${PORT}`
const HARNESS = `${BASE}/camera.html`

function sh(command, args) {
  const result = spawnSync(command, args, { stdio: 'inherit' })
  if (result.status !== 0) throw new Error(`${command} failed with exit ${result.status}`)
}

function ensureClips() {
  fs.mkdirSync(FIXTURES, { recursive: true })
  const face = path.join(FIXTURES, 'face.y4m')
  const blank = path.join(FIXTURES, 'blank.y4m')
  if (!fs.existsSync(face) || !fs.existsSync(blank)) {
    const probe = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' })
    if (probe.status !== 0) {
      console.error('ffmpeg is required to build the face fixtures (y4m).')
      process.exit(1)
    }
    if (!fs.existsSync(face)) {
      sh('ffmpeg', [
        '-y', '-loglevel', 'error', '-loop', '1',
        '-i', SOURCE,
        '-vf', 'scale=480:360:force_original_aspect_ratio=increase,crop=480:360',
        '-t', '6', '-r', '15', '-pix_fmt', 'yuv420p', face,
      ])
    }
    if (!fs.existsSync(blank)) {
      sh('ffmpeg', [
        '-y', '-loglevel', 'error', '-f', 'lavfi',
        '-i', 'color=c=black:s=480x360:r=15',
        '-t', '4', '-pix_fmt', 'yuv420p', blank,
      ])
    }
  }
  return { face, blank }
}

async function waitForServer(url, timeoutMs = 30000) {
  const deadline = Date.now() + timeoutMs
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url)
      if (response.ok) return
    } catch {
      /* not up yet */
    }
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
  throw new Error(`dev server did not become ready at ${url}`)
}

function startDevServer() {
  const vite = path.join(APP_DIR, 'node_modules', 'vite', 'bin', 'vite.js')
  const child = spawn(process.env.TIMBERLOOP_NODE_BIN || 'node', [vite, '--config', path.join(CONFIG_DIR, 'vite.config.js'), '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
    cwd: CONFIG_DIR,
    stdio: ['ignore', 'pipe', 'pipe'],
  })
  let output = ''
  child.stdout.on('data', (chunk) => { output = (output + chunk).slice(-4000) })
  child.stderr.on('data', (chunk) => { output = (output + chunk).slice(-4000) })
  child.on('exit', (code) => {
    if (code) console.error(`[webcam-smoke] vite exited (${code})\n${output}`)
  })
  return child
}

function launch(clip) {
  return chromium.launch({
    headless: true,
    args: [
      '--use-fake-ui-for-media-stream',
      '--use-fake-device-for-media-stream',
      `--use-file-for-fake-video-capture=${clip}`,
      '--autoplay-policy=no-user-gesture-required',
    ],
  })
}

const failures = []
function check(name, condition, detail = '') {
  if (condition) {
    console.log(`  PASS  ${name}`)
  } else {
    failures.push(`${name}${detail ? ` — ${detail}` : ''}`)
    console.log(`  FAIL  ${name}${detail ? ` — ${detail}` : ''}`)
  }
}

async function faceScenario(faceClip) {
  console.log('\nFace clip: focused state + metrics + camera off/on restart')
  const browser = await launch(faceClip)
  const page = await browser.newPage()
  const pageErrors = []
  page.on('pageerror', (error) => pageErrors.push(String(error)))
  await page.goto(HARNESS, { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Turn on camera' }).click()

  await page.getByText('Looking at the screen').first().waitFor({ timeout: 90000 })
  check('face tracked as focused', true)

  await page.getByText('Tracking details').click()
  const details = await page.locator('details').first().textContent()
  check('gaze metrics rendered', /gaze x/i.test(details) && /yaw/i.test(details), details.slice(0, 120))
  check('signal source reported', /blendshape|iris/i.test(details), details.slice(0, 120))
  const focusBadge = await page.getByText(/^Focus: \d+%$/).first().textContent().catch(() => null)
  check('focus score shown', Boolean(focusBadge), String(focusBadge))

  // Regression: turning the camera off cleared the interval and it never came
  // back. Showing "Looking at the screen" again is not enough — that status is
  // also set without a running loop. Swap the feed for a black canvas: only a
  // live detection loop can observe the missing face and reach "noface".
  await page.getByRole('button', { name: 'Turn off camera' }).click()
  await page.getByRole('button', { name: 'Turn on camera' }).click()
  await page.getByText('Looking at the screen').first().waitFor({ timeout: 30000 })
  await page.evaluate(() => {
    const video = document.querySelector('video')
    const canvas = document.createElement('canvas')
    canvas.width = 320
    canvas.height = 240
    const ctx = canvas.getContext('2d')
    ctx.fillStyle = '#101010'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
    video.srcObject = canvas.captureStream(10)
  })
  await page.getByText('No face detected').first().waitFor({ timeout: 15000 })
  check('detection loop restarts after camera off/on', true)

  check('no page errors', pageErrors.length === 0, pageErrors.slice(0, 2).join(' | '))
  await browser.close()
}

async function blankScenario(blankClip) {
  console.log('\nBlank clip: no-face state')
  const browser = await launch(blankClip)
  const page = await browser.newPage()
  await page.goto(HARNESS, { waitUntil: 'domcontentloaded' })
  await page.getByRole('button', { name: 'Turn on camera' }).click()
  await page.getByText('No face detected').first().waitFor({ timeout: 90000 })
  check('empty frame reaches no-face state', true)
  await browser.close()
}

let server = null
try {
  const clips = ensureClips()
  server = startDevServer()
  await waitForServer(HARNESS)
  await faceScenario(clips.face)
  await blankScenario(clips.blank)
} catch (error) {
  failures.push(error?.message || String(error))
  console.error(error)
} finally {
  server?.kill()
}

console.log(`\n${failures.length === 0 ? 'Webcam smoke test passed.' : `Webcam smoke test failed:\n- ${failures.join('\n- ')}`}`)
process.exit(failures.length === 0 ? 0 : 1)
