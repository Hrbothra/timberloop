/**
 * serverSync — the reconciliation layer between the local stores (offline
 * cache) and the backend (source of truth).
 *
 * Model:
 *   - The backend owns progression: XP, cosmetic currency, owned species,
 *     trees, streaks and session outcomes.
 *   - The local zustand stores are an offline cache. When the server is
 *     reachable we pull the authoritative values into them; when it is not,
 *     the app keeps working locally and shows honest "offline" states.
 *
 * Every function here is safe to call fire-and-forget: failures resolve to a
 * falsy value and never throw, so a down server can't break the UI.
 */
import { api } from './api.js'
import { useShopStore } from './shopStore.js'
import { useForestStore } from './forestStore.js'
import { useServerStore } from './serverStore.js'
import { useSessionStore } from './sessionStore.js'
import { enqueueOffline, replayOfflineQueue } from './offlineQueue.js'

/** Map a server tree row to the local forest-store shape. */
function toLocalTree(t) {
  // position_x/z carry the plot coordinates and position_y must be the ground
  // plane (0). Repair any legacy rows saved before the server-side column
  // bug (z stored in y, 0 in z) so historical trees do not sink into the 3D
  // terrain or hide in a single row at z=0.
  const pos = Array.isArray(t.position) ? [...t.position] : [0, 0, 0]
  if (pos[2] === 0 && pos[1] !== 0) {
    ;[pos[1], pos[2]] = [0, pos[1]]
  }
  return {
    id: t.id,
    speciesId: t.speciesId,
    stage: t.stage,
    plantedAt: t.plantedAt,
    focusMinutes: t.focusMinutes,
    position: pos,
    rotationY: t.rotationY,
    scale: t.scale,
    seed: t.seed,
    alive: !!t.alive,
  }
}

/** Pull the authoritative account balances (XP + cosmetics) into the shop store. */
export async function refreshBalances() {
  const res = await api.me()
  if (!res.ok) return false
  const acc = res.data?.account
  if (!acc) return false
  useShopStore.setState({
    xp: Number(acc.xp) || 0,
    cosmetics: Number(acc.cosmeticCurrency) || 0,
  })
  return true
}

/** Replace the local forest with the server's tree list. */
export async function refreshForest() {
  const res = await api.trees()
  if (!res.ok) return false
  useForestStore.setState({
    trees: (res.data?.trees || []).map(toLocalTree),
    wither: Number(res.data?.wither) || 0,
  })
  return true
}

/** Pull the server catalog (authoritative prices) + owned species + balances. */
export async function refreshShop() {
  const res = await api.inventory()
  if (!res.ok) return false
  const owned = res.data?.ownedSpecies || []
  const balances = res.data?.balances || {}
  const cosmetics = res.data?.cosmetics || {}
  useServerStore.getState().setCatalog(res.data?.inventory)
  useShopStore.setState({
    // The free starter is always owned locally even before a purchase row exists.
    ownedSpecies: [...new Set(['oak', ...owned])],
    xp: Number(balances.xp) || 0,
    cosmetics: Number(balances.cosmeticCurrency) || 0,
    ownedCosmetics: Array.isArray(cosmetics.owned) ? cosmetics.owned : [],
    equippedCosmetic: cosmetics.equipped || null,
  })
  return true
}

/** Pull streak/summary + per-day history into the server store. */
export async function refreshStats() {
  const [summary, daily] = await Promise.all([api.statsSummary(), api.dailyStats(30)])
  const store = useServerStore.getState()
  if (summary.ok) store.setSummary(summary.data)
  if (daily.ok) store.setDaily(daily.data?.daily || [])
  return summary.ok
}

/**
 * Full reconciliation after sign-in / on boot. Returns true when at least one
 * server read succeeded (i.e. we are "linked").
 */
export async function reconcileProgression() {
  const store = useServerStore.getState()
  store.setSyncing(true)
  try {
    const results = await Promise.all([
      refreshBalances(),
      refreshForest(),
      refreshShop(),
      refreshStats(),
    ])
    const linked = results.some(Boolean)
    store.setLinked(linked)
    return linked
  } catch {
    store.setLinked(false)
    return false
  } finally {
    store.setSyncing(false)
  }
}

/**
 * Ask the server whether a session is already in progress and, if so, reattach
 * the local timer to it (refresh-proof). Returns true if the server answered
 * (even with "no active session").
 */
export async function recoverActiveSession() {
  const res = await api.activeSession()
  if (!res.ok) return false
  const session = res.data?.session
  const store = useSessionStore.getState()
  if (session && (session.status === 'running' || session.status === 'paused')) {
    store.attachServerSession({
      sessionId: session.id,
      secondsRemaining: res.data.secondsRemaining,
      requestedSeconds: session.requestedFocusSeconds,
      startedAt: session.startedAt,
      status: session.status,
      intentServer: session.intent,
    })
    return true
  }
  // The server has no live session. Only drop a locally-tracked session if it
  // was server-backed — a purely offline session must keep running.
  if (store.serverSessionId) store.discardActiveSession()
  return true
}

/** Link a freshly started local session to a server session (best-effort). */
export async function registerServerSession(durationMinutes, extra = {}) {
  const res = await api.createSession({ durationMinutes, ...extra })
  if (res.ok && res.data?.session?.id) return res.data.session.id
  return null
}

/** Settle a session on the server and mirror the authoritative rewards back. */
export async function syncCompleteSession({ sessionId, activeFocusSeconds }) {
  if (!sessionId) return null
  const res = await api.completeSession({ id: sessionId, activeFocusSeconds })
  if (!res.ok) {
    // Offline: keep the completion and replay it when the network returns.
    if (res.error === 'network') enqueueOffline('completeSession', { id: sessionId, activeFocusSeconds })
    return null
  }
  return res.data
}

/** Plant the tree the server should record for a completed session. */
export async function syncPlantTree({ speciesId, outcome, focusMinutes, sessionId }) {
  if (!sessionId) return false
  const res = await api.plantTree({ speciesId, outcome, focusMinutes, sessionId })
  if (!res.ok) {
    if (res.error === 'network') enqueueOffline('plantTree', { speciesId, outcome, focusMinutes, sessionId })
    return false
  }
  await refreshForest()
  return true
}

/** Mark a session as abandoned on the server. */
export async function syncFailSession({ sessionId, activeFocusSeconds, reason = 'abandoned' }) {
  if (!sessionId) return null
  const res = await api.failSession({ id: sessionId, activeFocusSeconds, reason })
  return res.ok ? res.data : null
}

/** Buy a species on the server (authoritative balance + ownership). */
export async function purchaseSpeciesOnServer(speciesId) {
  const res = await api.purchase({ itemId: speciesId })
  if (!res.ok) {
    return { ok: false, error: res.message || 'Purchase failed.' }
  }
  await refreshShop()
  return { ok: true }
}

/** Buy a cosmetic title on the server (spends cosmetic currency). */
export async function purchaseCosmeticOnServer(itemId) {
  const res = await api.buyCosmetic(itemId)
  if (!res.ok) return { ok: false, error: res.message || 'Purchase failed.' }
  await refreshShop()
  return { ok: true }
}

/** Equip (or unequip with null) a cosmetic title on the server. */
export async function equipCosmeticOnServer(itemId) {
  const res = await api.equipCosmetic(itemId)
  if (!res.ok) return { ok: false, error: res.message || 'Could not equip this title.' }
  await refreshShop()
  return { ok: true }
}

/** Replay focus completions and tree plantings queued while offline. */
export async function replayOfflineWork() {
  const result = await replayOfflineQueue(async (action, payload) => {
    if (action === 'completeSession') {
      const res = await api.completeSession(payload)
      return res.ok
    }
    if (action === 'plantTree') {
      const res = await api.plantTree(payload)
      if (res.ok) await refreshForest()
      return res.ok
    }
    return true
  })
  if (result.replayed > 0) {
    await Promise.allSettled([refreshBalances(), refreshStats()])
  }
  return result
}

if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
  window.addEventListener('online', () => {
    replayOfflineWork().catch(() => {})
  })
}

/** Forget all server-derived state (pairs with sign-out). */
export function unlinkServer() {
  useServerStore.getState().clear()
}
