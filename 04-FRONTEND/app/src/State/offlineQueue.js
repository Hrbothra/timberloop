/**
 * offlineQueue.js — small durable queue for focus actions that failed while
 * the browser was offline. Replays them in order when the network returns.
 * Storage access is wrapped so a full or blocked localStorage never throws.
 */
const STORAGE_KEY = 'ff-offline-queue-v1'

function readQueue(storage) {
  try {
    const raw = storage?.getItem(STORAGE_KEY)
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeQueue(storage, queue) {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(queue))
  } catch {
    // Storage full or unavailable: the queue simply stays in memory for this page.
  }
}

export function enqueueOffline(action, payload, storage = globalThis.localStorage) {
  const queue = readQueue(storage)
  const key = `${action}:${payload?.sessionId || payload?.id || ''}`
  if (queue.some((item) => item.key === key)) return false
  queue.push({ key, action, payload, queuedAt: new Date().toISOString() })
  writeQueue(storage, queue)
  return true
}

export function offlineQueueSize(storage = globalThis.localStorage) {
  return readQueue(storage).length
}

/**
 * Send every queued action through `send(action, payload) -> boolean`.
 * Successful items are removed; failed items stay for the next online event.
 */
export async function replayOfflineQueue(send, storage = globalThis.localStorage) {
  const queue = readQueue(storage)
  if (!queue.length) return { replayed: 0, failed: 0 }
  const remaining = []
  let replayed = 0
  let failed = 0
  for (const item of queue) {
    let ok = false
    try {
      ok = await send(item.action, item.payload)
    } catch {
      ok = false
    }
    if (ok) replayed += 1
    else {
      remaining.push(item)
      failed += 1
    }
  }
  writeQueue(storage, remaining)
  return { replayed, failed }
}
