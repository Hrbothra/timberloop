#!/usr/bin/env node
/**
 * One-command launcher for Timberloop.
 *
 *   node 04-FRONTEND/app/scripts/launch.mjs           Local app:
 *        starts Ollama (if installed), API on 3001 and web on 5173 (SQLite).
 *   node 04-FRONTEND/app/scripts/launch.mjs --docker  Dedicated Docker stack:
 *        starts Docker Desktop if needed, builds the images, serves web on 8090.
 */
import { spawn, spawnSync } from 'node:child_process'
import { existsSync } from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const scriptDir = path.dirname(fileURLToPath(import.meta.url))
const appDir = path.resolve(scriptDir, '..')
const configDir = path.join(appDir, 'config')
const rootDir = path.resolve(appDir, '..', '..')
const API_URL = 'http://127.0.0.1:3001'
const WEB_URL = 'http://127.0.0.1:5173'
const OLLAMA_URL = (process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434').replace(/\/+$/, '')
const OLLAMA_MODEL = process.env.OLLAMA_MODEL || 'lfm3-vl:latest'
const DOCKER_COMPOSE = path.join(rootDir, '12-DEVOPS', 'Docker', 'docker-compose.yml')
const dockerWebPort = Number(process.env.TIMBERLOOP_PORT || 8090)
const dockerMode = process.argv.includes('--docker')

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

function say(msg) {
  process.stdout.write(`[timberloop] ${msg}\n`)
}

async function httpOk(url, timeoutMs = 2000) {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) })
    return res.ok
  } catch {
    return false
  }
}

function openBrowser(url) {
  try {
    // On Windows, explorer.exe opens the URL in the default browser without
    // creating a CMD window. macOS and Linux use their native opener.
    let cmd = 'xdg-open'
    if (process.platform === 'win32') cmd = 'explorer.exe'
    else if (process.platform === 'darwin') cmd = 'open'
    const child = spawn(cmd, [url], { stdio: 'ignore', detached: true })
    child.on('error', () => say(`Open this address in your browser: ${url}`))
    child.unref()
  } catch {
    say(`Open this address in your browser: ${url}`)
  }
}

function findOllama() {
  const candidates = []
  if (process.env.OLLAMA_BIN) candidates.push(process.env.OLLAMA_BIN)
  if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA || path.join(process.env.USERPROFILE || '', 'AppData', 'Local')
    candidates.push(path.join(localAppData, 'Programs', 'Ollama', 'ollama.exe'))
    candidates.push('ollama.exe')
  } else if (process.platform === 'darwin') {
    candidates.push('/Applications/Ollama.app/Contents/Resources/ollama')
  } else {
    candidates.push('/usr/local/bin/ollama', '/usr/bin/ollama')
  }
  candidates.push('ollama')
  return candidates.find((c) => (path.isAbsolute(c) ? existsSync(c) : true)) || null
}

function modelInstalled(models, wanted) {
  const norm = (m) => (String(m).includes(':') ? String(m) : `${m}:latest`)
  return models.some((m) => norm(m) === norm(wanted))
}

async function fetchTags() {
  try {
    const res = await fetch(`${OLLAMA_URL}/api/tags`, { signal: AbortSignal.timeout(2000) })
    if (res.ok) return await res.json()
  } catch {
    // Ollama is not running yet.
  }
  return null
}

async function ensureOllama() {
  let tags = await fetchTags()
  if (!tags) {
    const bin = findOllama()
    if (!bin) {
      say('Ollama is not installed. The coach will use its built-in replies.')
      return
    }
    say(`Starting Ollama (${OLLAMA_URL}) ...`)
    try {
      const child = spawn(bin, ['serve'], {
        detached: true,
        stdio: 'ignore',
        windowsHide: true,
        env: { ...process.env, OLLAMA_HOST: process.env.OLLAMA_HOST || '127.0.0.1:11434' },
      })
      child.on('error', () => {})
      child.unref()
    } catch {
      say('Could not start Ollama. The coach will use its built-in replies.')
      return
    }
    for (let i = 0; i < 20 && !tags; i++) {
      await sleep(1000)
      tags = await fetchTags()
    }
    if (!tags) {
      say('Ollama did not start in time. The coach will use its built-in replies.')
      return
    }
  }
  const models = (tags.models || []).map((m) => m.name || m.model || '')
  if (!modelInstalled(models, OLLAMA_MODEL)) {
    say(`Ollama is running, but the model "${OLLAMA_MODEL}" is not installed.`)
    say(`Install it once with: ollama pull ${OLLAMA_MODEL}`)
    say('Until then, the coach will use its built-in replies.')
  } else {
    say(`Ollama ready (model: ${OLLAMA_MODEL}).`)
  }
}

async function runLocal() {
  if (Number(process.versions.node.split('.')[0]) < 22) {
    say(`Node.js 22 or newer is required. Current version: ${process.versions.node}`)
    process.exitCode = 1
    return
  }
  await ensureOllama()

  const [apiUp, webUp] = await Promise.all([httpOk(`${API_URL}/api/health`), httpOk(`${WEB_URL}/`)])
  if (apiUp && webUp) {
    say(`Timberloop is already running at ${WEB_URL}`)
    openBrowser(WEB_URL)
    return
  }
  if (apiUp || webUp) {
    say('Another program is already using port 3001 or 5173.')
    say('Close the old server window (or stop its node process) and run this launcher again.')
    process.exitCode = 1
    return
  }
  const appDeps = existsSync(path.join(appDir, 'node_modules', 'vite', 'bin', 'vite.js'))
  const serverDeps = existsSync(path.join(rootDir, '04-FRONTEND', 'server', 'node_modules', 'express', 'package.json'))
  if (!appDeps || !serverDeps) {
    say('Dependencies are missing. Run these commands once from the project folder:')
    say('  cd 04-FRONTEND/app/config && npm ci && move node_modules ..\\node_modules')
    say('  cd 04-FRONTEND/server && npm ci')
    process.exitCode = 1
    return
  }

  say('Starting Timberloop (API 3001, web 5173, SQLite database) ...')
  const child = spawn(process.execPath, [path.join(scriptDir, 'dev.mjs')], {
    cwd: configDir,
    stdio: 'inherit',
    env: {
      ...process.env,
      // The local launcher uses the built-in SQLite database even when
      // server/.env says USE_POSTGRES=true. Set TIMBERLOOP_USE_POSTGRES=true
      // only when you want the local launcher to use PostgreSQL.
      USE_POSTGRES: process.env.TIMBERLOOP_USE_POSTGRES === 'true' ? 'true' : 'false',
    },
  })

  let opened = false
  const opener = (async () => {
    for (let i = 0; i < 60 && !opened; i++) {
      await sleep(1000)
      if (child.exitCode !== null) return
      const [a, w] = await Promise.all([httpOk(`${API_URL}/api/health`, 1000), httpOk(`${WEB_URL}/`, 1000)])
      if (a && w) {
        opened = true
        say(`Timberloop is ready at ${WEB_URL}  (press Ctrl+C to stop)`)
        openBrowser(WEB_URL)
      }
    }
  })()

  const forward = (signal) => {
    if (child.exitCode === null) child.kill(signal)
  }
  process.on('SIGINT', () => forward('SIGINT'))
  process.on('SIGTERM', () => forward('SIGTERM'))
  const exitCode = await new Promise((resolve) => child.on('exit', (code) => resolve(code)))
  await opener
  process.exitCode = exitCode ?? 0
}

function dockerAvailable() {
  return spawnSync('docker', ['info'], { stdio: 'ignore' }).status === 0
}

function findDockerDesktop() {
  if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA || path.join(process.env.USERPROFILE || '', 'AppData', 'Local')
    const candidates = [
      path.join(localAppData, 'Programs', 'DockerDesktop', 'Docker Desktop.exe'),
      path.join(process.env.ProgramFiles || 'C:\\Program Files', 'Docker', 'Docker', 'Docker Desktop.exe'),
    ]
    return candidates.find((c) => existsSync(c)) || null
  }
  if (process.platform === 'darwin') return existsSync('/Applications/Docker.app') ? '/Applications/Docker.app' : null
  return null
}

async function startDockerEngine() {
  if (dockerAvailable()) return true
  const desktop = findDockerDesktop()
  if (!desktop) return false
  say('Docker Desktop is not running. Starting it now (this can take a minute) ...')
  try {
    if (process.platform === 'win32') {
      const child = spawn(desktop, [], { stdio: 'ignore', detached: true })
      child.on('error', () => {})
      child.unref()
    } else {
      const child = spawn('open', [desktop], { stdio: 'ignore', detached: true })
      child.on('error', () => {})
      child.unref()
    }
  } catch {
    return false
  }
  for (let i = 0; i < 40; i++) {
    await sleep(3000)
    if (dockerAvailable()) return true
  }
  return false
}

async function runDocker() {
  if (spawnSync('docker', ['--version'], { stdio: 'ignore' }).status !== 0) {
    say('Docker is not installed or not on PATH. Install Docker Desktop first.')
    process.exitCode = 1
    return
  }
  if (!(await startDockerEngine())) {
    say('Docker engine is not ready. Open Docker Desktop, wait for it to start, then run this launcher again.')
    process.exitCode = 1
    return
  }

  say('Building and starting the Timberloop Docker stack (first build can take a few minutes) ...')
  const up = spawnSync('docker', ['compose', '-f', DOCKER_COMPOSE, 'up', '-d', '--build'], {
    cwd: rootDir,
    stdio: 'inherit',
  })
  if (up.status !== 0) {
    say('Docker Compose failed. Read the error above, then run this launcher again.')
    process.exitCode = up.status ?? 1
    return
  }

  const url = `http://localhost:${dockerWebPort}`
  say(`Waiting for the app at ${url} ...`)
  let ready = false
  for (let i = 0; i < 45; i++) {
    if (await httpOk(`${url}/api/health`)) {
      ready = true
      break
    }
    await sleep(2000)
  }
  if (!ready) {
    say('The containers started, but the app did not answer yet. Check the logs with:')
    say('  docker compose -f "12-DEVOPS/Docker/docker-compose.yml" logs --tail 80')
    process.exitCode = 1
    return
  }
  say(`Timberloop runs in Docker at ${url}`)
  say('Demo login: demo@timberloop.app / password123    Admin: admin@timberloop.app / Admin@12345')
  say('Stop it with: docker compose -f "12-DEVOPS/Docker/docker-compose.yml" down')
  openBrowser(url)
}

if (dockerMode) await runDocker()
else await runLocal()
