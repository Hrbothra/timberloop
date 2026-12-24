import { describe, expect, it } from 'vitest'
import { enqueueOffline, offlineQueueSize, replayOfflineQueue } from '../State/offlineQueue.js'

function memoryStorage() {
  const map = new Map()
  return {
    getItem: (key) => (map.has(key) ? map.get(key) : null),
    setItem: (key, value) => map.set(key, String(value)),
    removeItem: (key) => map.delete(key),
  }
}

describe('offline queue', () => {
  it('queues actions once per session and reports the size', () => {
    const storage = memoryStorage()
    expect(enqueueOffline('completeSession', { id: 's-1', activeFocusSeconds: 1500 }, storage)).toBe(true)
    expect(enqueueOffline('completeSession', { id: 's-1', activeFocusSeconds: 1500 }, storage)).toBe(false)
    expect(enqueueOffline('plantTree', { sessionId: 's-1', speciesId: 'oak' }, storage)).toBe(true)
    expect(offlineQueueSize(storage)).toBe(2)
  })

  it('replays in order and keeps only failed actions for later', async () => {
    const storage = memoryStorage()
    enqueueOffline('completeSession', { id: 's-1' }, storage)
    enqueueOffline('plantTree', { sessionId: 's-1' }, storage)
    enqueueOffline('completeSession', { id: 's-2' }, storage)

    const sent = []
    const result = await replayOfflineQueue(async (action, payload) => {
      sent.push([action, payload.id || payload.sessionId])
      return payload.id !== 's-1'
    }, storage)

    expect(result).toEqual({ replayed: 2, failed: 1 })
    expect(sent).toEqual([
      ['completeSession', 's-1'],
      ['plantTree', 's-1'],
      ['completeSession', 's-2'],
    ])
    expect(offlineQueueSize(storage)).toBe(1)
  })

  it('treats storage errors as an empty queue instead of throwing', () => {
    const broken = {
      getItem() { throw new Error('blocked') },
      setItem() { throw new Error('blocked') },
    }
    expect(offlineQueueSize(broken)).toBe(0)
    expect(enqueueOffline('completeSession', { id: 's-9' }, broken)).toBe(true)
  })
})
