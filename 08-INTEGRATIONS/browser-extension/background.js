/**
 * Timberloop Focus Companion — Background Service Worker
 *
 * Syncs Monk Mode enforcement rules from `/api/monk-mode/enforce`, redirects
 * blocked navigations to Timberloop's `/blocked.html`, and coordinates the
 * optional offscreen presence camera.
 */

const DEFAULT_API_BASE = 'http://localhost:3001'
const DEFAULT_APP_BASE = 'http://localhost:5173'

let timerState = {
  isRunning: false,
  startTime: null,
  durationMinutes: 25,
  elapsedSeconds: 0,
  sessionId: null,
}

let monkPolicy = {
  enforcing: false,
  mode: 'block',
  blockedDomains: [],
  allowedDomains: [],
  updatedAt: 0,
}

let apiBase = DEFAULT_API_BASE
let appBase = DEFAULT_APP_BASE

function normalizeHost(raw) {
  if (!raw || typeof raw !== 'string') return ''
  return raw.trim().toLowerCase().replace(/^www\./, '')
}

function hostMatches(host, pattern) {
  const h = normalizeHost(host)
  const p = normalizeHost(pattern)
  if (!h || !p) return false
  return h === p || h.endsWith(`.${p}`)
}

function shouldBlockUrl(rawUrl) {
  if (!monkPolicy.enforcing || !rawUrl) return { block: false }
  let url
  try {
    url = new URL(rawUrl)
  } catch {
    return { block: false }
  }
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return { block: false }

  const host = normalizeHost(url.hostname)
  // Never block Timberloop itself or local dev servers
  if (host === 'localhost' || host === '127.0.0.1') return { block: false }

  if (monkPolicy.mode === 'allow') {
    const allowed = (monkPolicy.allowedDomains || []).some((p) => hostMatches(host, p))
    return allowed ? { block: false } : { block: true, host, mode: 'allow' }
  }

  const blocked = (monkPolicy.blockedDomains || []).some((p) => hostMatches(host, p))
  return blocked ? { block: true, host, mode: 'block' } : { block: false }
}

async function syncMonkPolicy() {
  try {
    const res = await fetch(`${apiBase}/api/monk-mode/enforce`, {
      method: 'GET',
      credentials: 'include',
    })
    if (!res.ok) return
    const data = await res.json()
    monkPolicy = {
      enforcing: Boolean(data.enforcing),
      mode: data.mode === 'allow' ? 'allow' : 'block',
      blockedDomains: Array.isArray(data.blockedDomains) ? data.blockedDomains : [],
      allowedDomains: Array.isArray(data.allowedDomains) ? data.allowedDomains : [],
      updatedAt: Date.now(),
    }
    await chrome.storage.local.set({ monkPolicy })
    if (monkPolicy.enforcing) await enforceAllOpenTabs()
  } catch {
    /* backend offline — retain last cached policy */
  }
}

async function enforceTab(tabId, url) {
  const verdict = shouldBlockUrl(url)
  if (!verdict.block) return
  const target = `${appBase}/blocked.html?host=${encodeURIComponent(verdict.host)}&mode=${encodeURIComponent(verdict.mode)}`
  chrome.tabs.update(tabId, { url: target }).catch(() => {})
}

async function enforceAllOpenTabs() {
  try {
    const tabs = await chrome.tabs.query({})
    for (const tab of tabs) {
      if (tab.id != null && tab.url) {
        await enforceTab(tab.id, tab.url)
      }
    }
  } catch {
    /* tabs permission or transient close error */
  }
}

/* ── Offscreen document (camera access) ───────────────────── */
async function ensureOffscreen() {
  const existing = await chrome.offscreenDocument.getAll().catch(() => [])
  if (existing.length > 0) return existing[0]
  return chrome.offscreenDocument.createDocument({
    url: 'offscreen.html',
    reasons: ['USER_MEDIA'],
    justification: 'Camera integrity monitoring during focus sessions.',
  })
}

function offscreenPort() {
  return chrome.runtime.connect({ name: 'offscreen-camera' })
}

/* ── Storage helpers ──────────────────────────────────────── */
async function loadState() {
  const res = await chrome.storage.local.get(['timerState', 'monkPolicy', 'apiBase', 'appBase'])
  if (res.timerState) timerState = res.timerState
  if (res.monkPolicy) monkPolicy = res.monkPolicy
  if (res.apiBase) apiBase = res.apiBase
  if (res.appBase) appBase = res.appBase
}

async function saveTimer() {
  await chrome.storage.local.set({ timerState })
}

/* ── Alarms: 1s timer tick + 15s Monk Mode sync ───────────── */
chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === 'monk-sync') {
    syncMonkPolicy()
    return
  }
  if (alarm.name !== 'timer-tick' || !timerState.isRunning) return
  const elapsed = Math.floor((Date.now() - timerState.startTime) / 1000)
  timerState.elapsedSeconds = elapsed
  saveTimer()
})

/* ── Tab navigation enforcement ───────────────────────────── */
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.url) enforceTab(tabId, changeInfo.url)
})

chrome.tabs.onActivated.addListener(async ({ tabId }) => {
  try {
    const tab = await chrome.tabs.get(tabId)
    if (tab?.url) await enforceTab(tabId, tab.url)
  } catch {
    /* ignore */
  }
})

/* ── Offscreen & runtime messages ─────────────────────────── */
chrome.runtime.onConnect.addListener((port) => {
  if (port.name === 'offscreen-camera') {
    port.onMessage.addListener((msg) => {
      if (msg.type === 'camera-event') {
        console.log('[camera]', msg.event, msg.timestamp)
      }
    })
  }
})

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type === 'get-state') {
    sendResponse({ timerState, monkPolicy })
    return true
  }
  if (msg.type === 'sync-monk-mode') {
    syncMonkPolicy().then(() => sendResponse({ ok: true, monkPolicy }))
    return true
  }
  if (msg.type === 'start-timer') {
    timerState = {
      isRunning: true,
      startTime: Date.now(),
      durationMinutes: msg.durationMinutes || 25,
      elapsedSeconds: 0,
      sessionId: msg.sessionId || crypto.randomUUID(),
    }
    saveTimer()
    syncMonkPolicy()
    chrome.alarms.create('timer-tick', { periodInMinutes: 1 / 60 })
    ensureOffscreen().then(() => offscreenPort().postMessage({ type: 'start-camera' }))
    sendResponse({ ok: true, sessionId: timerState.sessionId })
    return true
  }
  if (msg.type === 'stop-timer') {
    timerState.isRunning = false
    chrome.alarms.clear('timer-tick')
    saveTimer()
    syncMonkPolicy()
    ensureOffscreen().then(() => offscreenPort().postMessage({ type: 'stop-camera' }))
    sendResponse({ ok: true })
    return true
  }
  return false
})

/* ── Initialize ───────────────────────────────────────────── */
loadState().then(() => {
  syncMonkPolicy()
  chrome.alarms.create('monk-sync', { periodInMinutes: 0.25 })
  if (timerState.isRunning) {
    chrome.alarms.create('timer-tick', { periodInMinutes: 1 / 60 })
  }
})
