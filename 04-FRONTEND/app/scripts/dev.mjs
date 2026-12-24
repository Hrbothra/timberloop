import { spawn } from 'node:child_process'
import { createServer } from 'node:net'
import process from 'node:process'
import path from 'node:path'
import { setTimeout as delay } from 'node:timers'
import { fileURLToPath } from 'node:url'

// This file lives in 04-FRONTEND/app/scripts.
const appDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const configDir = path.join(appDir, 'config')
const apiDir = path.resolve(appDir, '../server')
const viteEntry = path.join(appDir, 'node_modules', 'vite', 'bin', 'vite.js')
const viteConfig = path.join(configDir, 'vite.config.js')

async function findAvailablePort(preferredPort) {
  for (let port = Number(preferredPort); port < Number(preferredPort) + 20; port++) {
    const available = await new Promise((resolve) => {
      const probe = createServer()
      probe.once('error', () => resolve(false))
      probe.listen(port, '127.0.0.1', () => probe.close(() => resolve(true)))
    })
    if (available) return String(port)
  }
  throw new Error(`No available development port found near ${preferredPort}.`)
}

const requestedApiPort = process.env.PORT || '3001'
const requestedWebPort = process.env.VITE_PORT || '5173'
const [apiPort, webPort] = await Promise.all([
  findAvailablePort(requestedApiPort),
  findAvailablePort(requestedWebPort),
])
if (apiPort !== requestedApiPort) {
  process.stderr.write(`[dev] API port ${requestedApiPort} is busy; using ${apiPort} to avoid a stale server.\n`)
}
if (webPort !== requestedWebPort) {
  process.stderr.write(`[dev] Web port ${requestedWebPort} is busy; using ${webPort}.\n`)
}
const children = []
let shuttingDown = false

// On Windows, spawning a bare 'node' can resolve to a .cmd/.bat version-manager
// shim, and Node then starts a cmd.exe window for every child. Use the real
// Node binary (process.execPath) when it is a node executable.
function resolveNodeBin() {
  if (process.env.TIMBERLOOP_NODE_BIN) return process.env.TIMBERLOOP_NODE_BIN
  const base = path.basename(process.execPath).toLowerCase()
  if (base === 'node.exe' || base === 'node') return process.execPath
  return 'node'
}
const NODE_BIN = resolveNodeBin()

function launch(label, args, cwd, env) {
  const child = spawn(NODE_BIN, args, {
    cwd,
    env,
    stdio: ['inherit', 'pipe', 'pipe'],
    windowsHide: true,
  })
  children.push(child)
  child.stdout.on('data', (chunk) => process.stdout.write(`[${label}] ${chunk}`))
  child.stderr.on('data', (chunk) => process.stderr.write(`[${label}] ${chunk}`))
  child.on('error', (error) => {
    process.stderr.write(`[dev] Could not start ${label}: ${error.message}\n`)
    shutdown(1)
  })
  child.on('exit', (code, signal) => {
    if (!shuttingDown) {
      process.stderr.write(`[dev] ${label} stopped (${signal || `exit ${code}`}); stopping the other service.\n`)
      shutdown(code || 1)
    }
  })
  return child
}

function shutdown(exitCode = 0) {
  if (shuttingDown) return
  shuttingDown = true
  for (const child of children) {
    if (child.exitCode === null && !child.killed) child.kill()
  }
  delay(() => process.exit(exitCode), 250).unref()
}

process.on('SIGINT', () => shutdown(0))
process.on('SIGTERM', () => shutdown(0))

const api = launch(
  'api',
  ['index.js'],
  apiDir,
  {
    ...process.env,
    PORT: apiPort,
    // Match the one-click launcher: use the local SQLite database by default,
    // even when server/.env sets USE_POSTGRES=true. Set TIMBERLOOP_USE_POSTGRES=true
    // to run the dev servers against PostgreSQL.
    USE_POSTGRES: process.env.TIMBERLOOP_USE_POSTGRES === 'true' ? 'true' : 'false',
    FF_CORS: [...new Set([
      ...(process.env.FF_CORS || 'http://localhost:5173,http://127.0.0.1:5173').split(','),
      `http://127.0.0.1:${webPort}`,
    ].map((origin) => origin.trim()).filter(Boolean))].join(','),
  },
)

await new Promise((resolve, reject) => {
  let output = ''
  const readyText = `listening on http://localhost:${apiPort}`
  api.stdout.on('data', (chunk) => {
    output = (output + chunk.toString()).slice(-4000)
    if (output.includes(readyText)) resolve()
  })
  api.once('exit', (code) => reject(new Error(`API exited before ready (code ${code ?? 'unknown'}). Check port ${apiPort} and server logs.`)))
})

if (!shuttingDown) {
  launch(
    'web',
    [viteEntry, '--config', viteConfig, '--host', '127.0.0.1', '--port', webPort, '--strictPort'],
    configDir,
    {
      ...process.env,
      VITE_PROXY_TARGET: `http://127.0.0.1:${apiPort}`,
    },
  )
  process.stdout.write(`[dev] Timberloop is starting at http://127.0.0.1:${webPort}\n`)
}
