import { createBrowserActivityMonitor } from '../Services/focusIntegrity.js'
import { describe, expect, it } from 'vitest'

function createTarget() {
  const listeners = new Map()
  return {
    addEventListener: (type, listener) => {
      if (!listeners.has(type)) listeners.set(type, new Set())
      listeners.get(type).add(listener)
    },
    removeEventListener: (type, listener) => listeners.get(type)?.delete(listener),
    dispatch: (type) => {
      for (const listener of listeners.get(type) || []) listener()
    },
    listenerCount: (type) => listeners.get(type)?.size || 0,
  }
}

describe('browser activity monitor', () => {
  it('emits distinct visibility, window-focus, and fullscreen events', () => {
    const documentTarget = createTarget()
    const windowTarget = createTarget()
    Object.assign(documentTarget, { hidden: false, fullscreenElement: {} })
    const monitor = createBrowserActivityMonitor({ documentTarget, windowTarget, now: () => 42 })
    const events = []
    monitor.start((event) => events.push(event))

    documentTarget.hidden = true
    documentTarget.dispatch('visibilitychange')
    windowTarget.dispatch('blur')
    documentTarget.fullscreenElement = null
    documentTarget.dispatch('fullscreenchange')

    expect(events.map(({ type }) => type)).toEqual([
      'TAB_HIDDEN',
      'WINDOW_BLURRED',
      'FULLSCREEN_EXITED',
    ])
    expect(events.every(({ timestamp }) => timestamp === 42)).toBe(true)
    monitor.stop()
  })

  it('does not emit duplicate state events and removes listeners on stop', () => {
    const documentTarget = createTarget()
    const windowTarget = createTarget()
    Object.assign(documentTarget, { hidden: false, fullscreenElement: null })
    const monitor = createBrowserActivityMonitor({ documentTarget, windowTarget })
    const events = []
    monitor.start((event) => events.push(event))

    windowTarget.dispatch('blur')
    windowTarget.dispatch('blur')
    monitor.stop()
    windowTarget.dispatch('focus')

    expect(events.map(({ type }) => type)).toEqual(['WINDOW_BLURRED'])
    expect(windowTarget.listenerCount('blur')).toBe(0)
    expect(windowTarget.listenerCount('focus')).toBe(0)
  })

  it('reports initial browser state without treating unsupported fullscreen as an exit', () => {
    const documentTarget = createTarget()
    const windowTarget = createTarget()
    Object.assign(documentTarget, { hidden: true })
    const monitor = createBrowserActivityMonitor({ documentTarget, windowTarget })

    expect(monitor.getSnapshot()).toEqual({
      visibility: 'hidden',
      windowFocus: 'unknown',
      fullscreen: 'unsupported',
    })
  })
})
