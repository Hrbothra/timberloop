/**
 * API — the single integration boundary between the Timberloop frontend and
 * the local backend server.
 *
 * Every request is a real network call. There is no mock/fabricated data:
 * when the server is down or an endpoint is unavailable, callers receive a
 * structured { ok: false, error } so the UI can show an honest state.
 *
 * Hardening in this module:
 *   - Every failure path returns a value; nothing rejects.
 *   - Missing CSRF cookie no longer throws (the old optional-chain + index
 *     expression dereferenced undefined when the cookie was absent).
 *   - Request bodies are serialised defensively (circular payloads rejected
 *     instead of throwing).
 *   - Concurrent identical GETs share one in-flight promise, so several
 *     components mounting at once cannot flood the backend.
 *   - Debug logging runs only in development builds.
 */

const BASE_URL = ''

const IS_DEV = (() => {
  try {
    return Boolean(import.meta.env?.DEV)
  } catch {
    return false
  }
})()

// A short-lived bearer token granted at login/register. Stored in memory only.
let accessToken = null

/** In-flight GET promises, keyed by method+path. Prevents request storms. */
const inflightGets = new Map()

export function setAccessToken(token) {
  accessToken = token || null
}

export function getAccessToken() {
  return accessToken
}

/** Read a cookie by name without throwing when cookies are unavailable. */
function readCookie(name) {
  try {
    if (typeof document === 'undefined' || !document.cookie) return null
    const match = document.cookie.match(new RegExp(`(?:^|;\\s*)${name}=([^;]*)`))
    return match ? decodeURIComponent(match[1]) : null
  } catch {
    return null
  }
}

function fail(error, message, extra = {}) {
  return { ok: false, error, message, ...extra }
}

async function performRequest(path, { method = 'GET', body, timeout = 12000, _csrfRetry = true } = {}) {
  if (IS_DEV) console.log('[API] Request:', BASE_URL + path, { method, timeout })

  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeout)

  const headers = { 'Content-Type': 'application/json', Accept: 'application/json' }
  if (accessToken) headers.Authorization = `Bearer ${accessToken}`

  // CSRF double-submit: echo the server-issued token on mutating requests.
  const isMutation = !['GET', 'HEAD', 'OPTIONS'].includes(method)
  if (isMutation) {
    const csrf = readCookie('timberloop-csrf')
    if (csrf) headers['x-csrf-token'] = csrf
  }

  let payload
  if (body !== undefined && body !== null) {
    try {
      payload = JSON.stringify(body)
    } catch {
      clearTimeout(timer)
      return fail('serialization', 'The request could not be encoded.')
    }
  }

  let res
  try {
    res = await fetch(`${BASE_URL}${path}`, {
      method,
      headers,
      body: payload,
      credentials: 'include',
      signal: controller.signal,
    })
  } catch (err) {
    clearTimeout(timer)
    if (err?.name === 'AbortError') {
      return fail('timeout', 'The server took too long to respond.')
    }
    if (IS_DEV) console.error('[API] Network error:', path, err)
    return fail('network', 'Cannot reach the Timberloop server.')
  }
  clearTimeout(timer)

  const isJson = (res.headers.get('content-type') || '').includes('application/json')
  const data = isJson ? await res.json().catch(() => null) : null

  // A stale CSRF cookie (for example after a rename or long-open tab) can make a
  // mutation fail with 403. Refresh the token from /api/health and retry once.
  if (res.status === 403 && isMutation && _csrfRetry) {
    try {
      await fetch(`${BASE_URL}/api/health`, { credentials: 'include' })
    } catch { /* retry below reports the real error */ }
    return performRequest(path, { method, body, timeout, _csrfRetry: false })
  }

  if (!res.ok) {
    if (IS_DEV) console.error('[API] HTTP error:', res.status, path, data)
    return fail(
      res.status === 401 ? 'unauthorized' : res.status === 403 ? 'forbidden' : 'error',
      data?.message || data?.error || (res.status === 401 ? 'Please sign in again.' : 'The server returned an error.'),
      { status: res.status },
    )
  }

  if (IS_DEV) console.log('[API] Success:', path)
  return { ok: true, data }
}

/**
 * Perform a request. Concurrent identical GETs are deduplicated; mutations
 * always run (they are not idempotent).
 */
async function request(path, opts = {}) {
  const method = opts.method || 'GET'
  const isRead = method === 'GET' || method === 'HEAD'
  if (!isRead) return performRequest(path, opts)

  const key = `${method} ${path}`
  const existing = inflightGets.get(key)
  if (existing) return existing

  const promise = performRequest(path, opts).finally(() => inflightGets.delete(key))
  inflightGets.set(key, promise)
  return promise
}

export const api = {
  health: () => request('/api/health'),

  // ── Auth ──────────────────────────────────────────────────────────────
  register: (payload) =>
    request('/api/auth/register', {
      method: 'POST',
      body: { ...payload, username: payload.username || payload.displayName },
    }),
  login: (payload) => request('/api/auth/login', { method: 'POST', body: payload }),
  logout: () => request('/api/auth/logout', { method: 'POST' }),
  verifyEmail: (token) => request('/api/auth/verify-email', { method: 'POST', body: { token } }),
  resendVerification: (email) => request('/api/auth/resend-verification', { method: 'POST', body: { email } }),
  forgotPassword: (email) => request('/api/auth/forgot-password', { method: 'POST', body: { email } }),
  resetPassword: (token, password) => request('/api/auth/reset-password', { method: 'POST', body: { token, password } }),
  me: () => request('/api/user/me'),
  account: () => request('/api/account'),

  // ── Sessions ──────────────────────────────────────────────────────────
  createSession: (payload) => request('/api/session/start', { method: 'POST', body: payload }),
  session: (id) => request(`/api/session/${encodeURIComponent(id)}`),
  activeSession: () => request('/api/session/active'),
  completeSession: (payload = {}) => request('/api/session/complete', { method: 'POST', body: payload }),
  failSession: (payload = {}) => request('/api/session/fail', { method: 'POST', body: payload }),

  // ── Forest ──────────────────────────────────────────────────────────
  trees: () => request('/api/forest/trees'),
  plantTree: (payload) => request('/api/forest/tree', { method: 'POST', body: payload }),
  statistics: (timezone = 'UTC') => request(`/api/statistics?timezone=${encodeURIComponent(timezone)}`),
  statsSummary: () => request('/api/stats/summary'),
  dailyStats: (days = 30) => request(`/api/stats/daily?days=${encodeURIComponent(days)}`),

  // ── Ranked ────────────────────────────────────────────────────────────
  leaderboard: () => request('/api/ranked/leaderboard'),

  // ── Shop / sync / Monk Mode ──────────────────────────────────────────
  catalog: () => request('/api/shop/inventory'),
  inventory: () => request('/api/shop/inventory'),
  purchase: (payload) => request('/api/shop/buy', { method: 'POST', body: payload }),
  syncOfflineSession: (payload) => request('/api/sync/offline-session', { method: 'POST', body: payload }),
  monkMode: () => request('/api/monk-mode/config'),
  updateMonkMode: (payload) => request('/api/monk-mode/config', { method: 'PUT', body: payload }),

  // ── Chat ──────────────────────────────────────────────────────────────
  newConversation: () => request('/api/chat/conversation', { method: 'POST', body: {} }),
  conversations: () => request('/api/chat/conversations'),
  conversation: (id) => request(`/api/chat/conversation/${encodeURIComponent(id)}`),
  sendMessage: (payload) => request('/api/chat/message', { method: 'POST', body: payload, timeout: 120000 }),
  coachContext: () => request('/api/coach/context'),

  // ── Goals ─────────────────────────────────────────────────────────────
  createGoal: (payload) => request('/api/goals', { method: 'POST', body: payload }),
  listGoals: (params = {}) => {
    const q = new window.URLSearchParams()
    if (params.status) q.set('status', params.status)
    if (params.limit) q.set('limit', String(params.limit))
    if (params.offset) q.set('offset', String(params.offset))
    const qs = q.toString()
    return request('/api/goals' + (qs ? '?' + qs : ''))
  },
  getGoal: (id) => request(`/api/goals/${encodeURIComponent(id)}`),
  updateGoal: (id, payload) => request(`/api/goals/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),
  deleteGoal: (id) => request(`/api/goals/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // ── Roadmaps ──────────────────────────────────────────────────────────
  createRoadmap: (goalId) => request(`/api/goals/${encodeURIComponent(goalId)}/roadmap`, { method: 'POST', body: {} }),
  getGoalRoadmap: (goalId) => request(`/api/goals/${encodeURIComponent(goalId)}/roadmap`),
  generateRoadmap: (goalId, payload = {}) => request(`/api/goals/${encodeURIComponent(goalId)}/roadmap/generate`, { method: 'POST', body: payload, timeout: 60000 }),
  getRoadmap: (id) => request(`/api/roadmaps/${encodeURIComponent(id)}`),
  deleteRoadmap: (id) => request(`/api/roadmaps/${encodeURIComponent(id)}`, { method: 'DELETE' }),

  // ── Roadmap Nodes ─────────────────────────────────────────────────────
  createNode: (roadmapId, payload) =>
    request(`/api/roadmaps/${encodeURIComponent(roadmapId)}/nodes`, { method: 'POST', body: payload }),
  updateNode: (nodeId, payload) =>
    request(`/api/roadmaps/nodes/${encodeURIComponent(nodeId)}`, { method: 'PATCH', body: payload }),
  deleteNode: (nodeId) =>
    request(`/api/roadmaps/nodes/${encodeURIComponent(nodeId)}`, { method: 'DELETE' }),
  reorderNodes: (roadmapId, siblingIds) =>
    request(`/api/roadmaps/${encodeURIComponent(roadmapId)}/order`, { method: 'PATCH', body: { sibling_ids: siblingIds } }),

  // ── Dependencies ──────────────────────────────────────────────────────
  addDependency: (nodeId, dependsOnNodeId) =>
    request(`/api/roadmaps/nodes/${encodeURIComponent(nodeId)}/dependencies`, { method: 'POST', body: { depends_on_node_id: dependsOnNodeId } }),
  removeDependency: (dependencyId) =>
    request(`/api/roadmaps/dependencies/${encodeURIComponent(dependencyId)}`, { method: 'DELETE' }),

  // ── Admin ─────────────────────────────────────────────────────────────
  admin: {
    overview: () => request('/api/admin/overview'),
    users: (params = {}) => {
      const q = new window.URLSearchParams()
      if (params.search) q.set('search', params.search)
      if (params.limit) q.set('limit', String(params.limit))
      if (params.offset) q.set('offset', String(params.offset))
      const qs = q.toString()
      return request('/api/admin/users' + (qs ? '?' + qs : ''))
    },
    updateUser: (id, payload) => request(`/api/admin/users/${encodeURIComponent(id)}`, { method: 'PATCH', body: payload }),
    activity: (limit = 20) => request(`/api/admin/activity?limit=${encodeURIComponent(limit)}`),
  },

  // ── Webcam / Monk focus verification ──────────────────────────────────
  verifyFrame: (frame) => request('/api/webcam/verify', { method: 'POST', body: { frame }, timeout: 20000 }),
}

/** True when the backend is reachable. */
export async function checkBackend() {
  const r = await api.health()
  return r.ok
}
