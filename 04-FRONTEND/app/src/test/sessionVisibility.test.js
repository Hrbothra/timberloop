import { afterEach, expect, describe, it, vi } from 'vitest'
import { useSessionStore, SESSION_STATUS } from '../State/sessionStore.js'

vi.mock('../State/serverSync.js', () => ({
  registerServerSession: vi.fn(() => Promise.resolve(null)),
  syncCompleteSession: vi.fn(),
  syncPlantTree: vi.fn(),
  syncFailSession: vi.fn(),
  refreshBalances: vi.fn(),
  refreshStats: vi.fn(),
}))

afterEach(() => {
  useSessionStore.getState().resetSession()
  vi.useRealTimers()
  Object.defineProperty(document, 'hidden', { configurable: true, value: false })
})

describe('session browser visibility policy', () => {
  it('does not fail a session solely because its tab becomes hidden', () => {
    vi.useFakeTimers()
    useSessionStore.getState().setDuration(5)
    useSessionStore.getState().startSession()

    Object.defineProperty(document, 'hidden', { configurable: true, value: true })
    document.dispatchEvent(new Event('visibilitychange'))
    vi.advanceTimersByTime(2500)

    expect(useSessionStore.getState().status).toBe(SESSION_STATUS.RUNNING)
  })
})
