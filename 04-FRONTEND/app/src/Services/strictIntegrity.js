import { useState, useEffect } from 'react'

/**
 * Enhanced Focus Integrity Monitor — Strict Distraction Detection
 *
 * Detects and flags ALL potential distractions during focus sessions:
 * - Tab/window visibility changes
 * - Window focus/blur
 * - Fullscreen exits
 * - Keyboard shortcuts (Cmd/Ctrl+K, Cmd/Ctrl+T, Cmd/Ctrl+W, Alt+Tab, etc.)
 * - Audio context interruptions (incoming calls)
 * - Window minimization
 * - DevTools opening
 * - Right-click context menu
 * - Copy/paste/select all
 * - Multiple monitor detection
 * - Pointer lock changes
 * - Page unload attempts
 * - Clipboard access
 */

export const EVENT_TYPES = {
  // Browser visibility
  hidden: 'TAB_HIDDEN',
  visible: 'TAB_VISIBLE',

  // Window focus
  blur: 'WINDOW_BLURRED',
  focus: 'WINDOW_FOCUSED',

  // Fullscreen
  fullscreenExit: 'FULLSCREEN_EXITED',
  fullscreenRestore: 'FULLSCREEN_RESTORED',

  // Keyboard shortcuts (distraction vectors)
  shortcutNewTab: 'SHORTCUT_NEW_TAB',
  shortcutCloseTab: 'SHORTCUT_CLOSE_TAB',
  shortcutCommandPalette: 'SHORTCUT_COMMAND',
  shortcutFind: 'SHORTCUT_FIND',
  shortcutRefresh: 'SHORTCUT_REFRESH',
  shortcutHistory: 'SHORTCUT_HISTORY',
  shortcutDownloads: 'SHORTCUT_DOWNLOADS',
  shortcutBookmark: 'SHORTCUT_BOOKMARK',
  shortcutPrint: 'SHORTCUT_PRINT',
  shortcutDevTools: 'SHORTCUT_DEVTOOLS',
  shortcutTaskSwitch: 'SHORTCUT_TASK_SWITCH',
  shortcutAppSwitch: 'SHORTCUT_APP_SWITCH',

  // Mouse/Context menu
  contextMenu: 'CONTEXT_MENU_OPENED',
  rightClick: 'RIGHT_CLICK',

  // Clipboard
  copy: 'COPY_ATTEMPT',
  paste: 'PASTE_ATTEMPT',
  cut: 'CUT_ATTEMPT',
  selectAll: 'SELECT_ALL',

  // Audio (phone calls)
  audioInterruption: 'AUDIO_INTERRUPTION',
  audioContextChange: 'AUDIO_CONTEXT_CHANGE',

  // Window state
  windowMinimize: 'WINDOW_MINIMIZED',
  windowMaximize: 'WINDOW_MAXIMIZED',
  windowResize: 'WINDOW_RESIZED',

  // DevTools
  devToolsOpened: 'DEVTOOLS_OPENED',

  // Multi-monitor
  screenChange: 'SCREEN_CHANGED',

  // Pointer lock
  pointerLockLost: 'POINTER_LOCK_LOST',

  // Page lifecycle
  beforeUnload: 'BEFORE_UNLOAD',
  pageUnload: 'PAGE_UNLOAD',

  // Focus session specific
  sessionPaused: 'SESSION_PAUSED',
  sessionResumed: 'SESSION_RESUMED',
  sessionFailed: 'SESSION_FAILED',
}

export const DISTRACTION_SEVERITY = {
  low: ['TAB_VISIBLE', 'WINDOW_FOCUSED', 'FULLSCREEN_RESTORED'],
  medium: ['WINDOW_BLURRED', 'TAB_HIDDEN', 'FULLSCREEN_EXITED', 'WINDOW_MINIMIZED'],
  high: [
    'SHORTCUT_NEW_TAB', 'SHORTCUT_CLOSE_TAB', 'SHORTCUT_COMMAND',
    'SHORTCUT_DEVTOOLS', 'SHORTCUT_TASK_SWITCH', 'SHORTCUT_APP_SWITCH',
    'CONTEXT_MENU_OPENED', 'RIGHT_CLICK', 'COPY_ATTEMPT', 'PASTE_ATTEMPT',
    'CUT_ATTEMPT', 'SELECT_ALL', 'DEVTOOLS_OPENED', 'POINTER_LOCK_LOST',
    'SCREEN_CHANGED', 'WINDOW_RESIZED'
  ],
  critical: ['AUDIO_INTERRUPTION', 'BEFORE_UNLOAD', 'PAGE_UNLOAD', 'SESSION_FAILED'],
}

export function getSeverity(type) {
  for (const [sev, types] of Object.entries(DISTRACTION_SEVERITY)) {
    if (types.includes(type)) return sev
  }
  return 'medium'
}

/**
 * Create enhanced browser activity monitor with strict distraction detection
 */
export function createStrictIntegrityMonitor({
  documentTarget = typeof document === 'undefined' ? null : document,
  windowTarget = typeof window === 'undefined' ? null : window,
  screenTarget = typeof screen === 'undefined' ? null : screen,
  audioContextTarget = typeof AudioContext !== 'undefined' ? AudioContext : null,
  now = () => Date.now(),
  onDistraction = null,
} = {}) {
  let listener = null
  let sequence = 0
  let snapshot = {
    visibility: documentTarget?.hidden ? 'hidden' : documentTarget ? 'visible' : 'unknown',
    windowFocus: 'unknown',
    fullscreen: documentTarget && 'fullscreenElement' in documentTarget
      ? documentTarget.fullscreenElement ? 'active' : 'inactive'
      : 'unsupported',
    windowState: 'normal',
    screenCount: screenTarget ? (screenTarget.availLeft !== 0 || screenTarget.availTop !== 0 ? 2 : 1) : 1,
    audioState: 'active',
    devToolsOpen: false,
    pointerLock: false,
  }

  const emit = (type, detail = {}) => {
    const timestamp = now()
    const severity = getSeverity(type)
    const event = {
      id: `${timestamp}-${++sequence}`,
      type,
      timestamp,
      source: 'browser',
      confidence: severity === 'critical' ? 1 : severity === 'high' ? 0.9 : 0.8,
      severity,
      metadata: {
        ...detail,
        userAgent: windowTarget?.navigator?.userAgent,
        screenWidth: screenTarget?.width,
        screenHeight: screenTarget?.height,
        windowInnerWidth: windowTarget?.innerWidth,
        windowInnerHeight: windowTarget?.innerHeight,
      },
    }
    listener?.(event)
    onDistraction?.(severity, event)
    return event
  }

  const onVisibility = () => {
    const visibility = documentTarget.hidden ? 'hidden' : 'visible'
    if (snapshot.visibility === visibility) return
    snapshot = { ...snapshot, visibility }
    emit(documentTarget.hidden ? EVENT_TYPES.hidden : EVENT_TYPES.visible)
  }

  const onBlur = () => {
    if (snapshot.windowFocus === 'blurred') return
    snapshot = { ...snapshot, windowFocus: 'blurred' }
    emit(EVENT_TYPES.blur)
  }
  const onFocus = () => {
    if (snapshot.windowFocus === 'focused') return
    snapshot = { ...snapshot, windowFocus: 'focused' }
    emit(EVENT_TYPES.focus)
  }

  const onFullscreen = () => {
    if (!('fullscreenElement' in documentTarget)) return
    const fullscreen = documentTarget.fullscreenElement ? 'active' : 'inactive'
    if (snapshot.fullscreen === fullscreen) return
    const wasActive = snapshot.fullscreen === 'active'
    snapshot = { ...snapshot, fullscreen }
    emit(wasActive ? EVENT_TYPES.fullscreenExit : EVENT_TYPES.fullscreenRestore)
  }

  const onResize = () => {
    emit(EVENT_TYPES.windowResize, {
      innerWidth: windowTarget.innerWidth,
      innerHeight: windowTarget.innerHeight,
    })
  }

  const isMetaKey = (e) => e.metaKey || e.ctrlKey
  const isAltKey = (e) => e.altKey && !e.metaKey && !e.ctrlKey

  const onKeyDown = (e) => {
    const target = e.target
    const isInput = target && (
      target.tagName === 'INPUT' ||
      target.tagName === 'TEXTAREA' ||
      target.isContentEditable
    )
    if (isInput && !['F12'].includes(e.key)) return

    const combo = {
      meta: e.metaKey,
      ctrl: e.ctrlKey,
      alt: e.altKey,
      shift: e.shiftKey,
      key: e.key.toLowerCase(),
    }

    if (e.key === 'Tab' && isAltKey(e)) {
      emit(EVENT_TYPES.shortcutTaskSwitch, { combo })
      return
    }
    if (e.key === 'Tab' && e.metaKey && !e.ctrlKey) {
      emit(EVENT_TYPES.shortcutTaskSwitch, { combo })
      return
    }
    if (e.key === '`' && e.metaKey) {
      emit(EVENT_TYPES.shortcutAppSwitch, { combo })
      return
    }

    if (e.key === 'F12' ||
        (isMetaKey(e) && e.shiftKey && e.key === 'i') ||
        (isMetaKey(e) && e.shiftKey && e.key === 'j') ||
        (isMetaKey(e) && e.shiftKey && e.key === 'c')) {
      emit(EVENT_TYPES.shortcutDevTools, { combo })
      return
    }

    if (isMetaKey(e) && e.key === 't') {
      emit(EVENT_TYPES.shortcutNewTab, { combo })
      return
    }
    if (isMetaKey(e) && e.key === 'w') {
      emit(EVENT_TYPES.shortcutCloseTab, { combo })
      return
    }
    if (isMetaKey(e) && e.key === 'k') {
      emit(EVENT_TYPES.shortcutCommandPalette, { combo })
      return
    }
    if (isMetaKey(e) && e.key === 'f') {
      emit(EVENT_TYPES.shortcutFind, { combo })
      return
    }
    if (isMetaKey(e) && e.key === 'r') {
      emit(EVENT_TYPES.shortcutRefresh, { combo })
      return
    }
    if (isMetaKey(e) && e.key === 'h') {
      emit(EVENT_TYPES.shortcutHistory, { combo })
      return
    }
    if (isMetaKey(e) && e.key === 'j') {
      emit(EVENT_TYPES.shortcutDownloads, { combo })
      return
    }
    if (isMetaKey(e) && e.key === 'd') {
      emit(EVENT_TYPES.shortcutBookmark, { combo })
      return
    }
    if (isMetaKey(e) && e.key === 'p') {
      emit(EVENT_TYPES.shortcutPrint, { combo })
      return
    }

    if (isMetaKey(e) && e.key === 'c') {
      emit(EVENT_TYPES.copy, { combo })
      return
    }
    if (isMetaKey(e) && e.key === 'v') {
      emit(EVENT_TYPES.paste, { combo })
      return
    }
    if (isMetaKey(e) && e.key === 'x') {
      emit(EVENT_TYPES.cut, { combo })
      return
    }
    if (isMetaKey(e) && e.key === 'a') {
      emit(EVENT_TYPES.selectAll, { combo })
      return
    }
  }

  const onContextMenu = (e) => {
    emit(EVENT_TYPES.contextMenu, { x: e.clientX, y: e.clientY })
    emit(EVENT_TYPES.rightClick, { x: e.clientX, y: e.clientY })
  }

  const onCopy = () => emit(EVENT_TYPES.copy, { clipboardData: 'copy' })
  const onPaste = () => emit(EVENT_TYPES.paste, { clipboardData: 'paste' })
  const onCut = () => emit(EVENT_TYPES.cut, { clipboardData: 'cut' })

  let audioCheckInterval = null

  const checkAudioContext = () => {
    if (!audioContextTarget) return
    try {
      const ctx = new audioContextTarget()
      const state = ctx.state
      if (state === 'suspended' && snapshot.audioState !== 'interrupted') {
        snapshot = { ...snapshot, audioState: 'interrupted' }
        emit(EVENT_TYPES.audioInterruption, { previousState: snapshot.audioState })
      } else if (state === 'running' && snapshot.audioState === 'interrupted') {
        snapshot = { ...snapshot, audioState: 'active' }
        emit(EVENT_TYPES.audioContextChange, { newState: 'running' })
      }
      ctx.close().catch(() => {})
    } catch {
      // Ignore
    }
  }

  let devToolsCheckInterval = null
  let screenChangeInterval = null
  let devToolsOpen = false

  const checkDevTools = () => {
    if (!windowTarget) return
    const widthDiff = Math.abs(windowTarget.outerWidth - windowTarget.innerWidth)
    const heightDiff = Math.abs(windowTarget.outerHeight - windowTarget.innerHeight)
    const detected = widthDiff > 160 || heightDiff > 160
    if (detected && !devToolsOpen) {
      devToolsOpen = true
      snapshot = { ...snapshot, devToolsOpen: true }
      emit(EVENT_TYPES.devToolsOpened, { method: 'dimension' })
    } else if (!detected && devToolsOpen) {
      devToolsOpen = false
      snapshot = { ...snapshot, devToolsOpen: false }
    }
  }

  let lastScreenCount = 1
  const checkScreenChange = () => {
    if (!screenTarget) return
    const currentCount = (screenTarget.availLeft !== 0 || screenTarget.availTop !== 0) ? 2 : 1
    if (currentCount !== lastScreenCount) {
      emit(EVENT_TYPES.screenChange, {
        previousCount: lastScreenCount,
        currentCount,
      })
      lastScreenCount = currentCount
      snapshot = { ...snapshot, screenCount: currentCount }
    }
  }

  const onPointerLockChange = () => {
    const hasLock = documentTarget.pointerLockElement !== null
    if (!hasLock && snapshot.pointerLock) {
      snapshot = { ...snapshot, pointerLock: false }
      emit(EVENT_TYPES.pointerLockLost)
    } else if (hasLock && !snapshot.pointerLock) {
      snapshot = { ...snapshot, pointerLock: true }
    }
  }

  const onBeforeUnload = (e) => {
    emit(EVENT_TYPES.beforeUnload, { returnValue: e.returnValue })
  }
  const onUnload = () => {
    emit(EVENT_TYPES.pageUnload)
  }

  const emitSessionEvent = (type, detail = {}) => {
    emit(type, detail)
  }

  return {
    start(onEvent) {
      if (listener) return snapshot
      listener = onEvent

      documentTarget?.addEventListener('visibilitychange', onVisibility)
      documentTarget?.addEventListener('fullscreenchange', onFullscreen)
      documentTarget?.addEventListener('pointerlockchange', onPointerLockChange)
      documentTarget?.addEventListener('contextmenu', onContextMenu)
      documentTarget?.addEventListener('copy', onCopy)
      documentTarget?.addEventListener('paste', onPaste)
      documentTarget?.addEventListener('cut', onCut)
      documentTarget?.addEventListener('keydown', onKeyDown)

      windowTarget?.addEventListener('blur', onBlur)
      windowTarget?.addEventListener('focus', onFocus)
      windowTarget?.addEventListener('resize', onResize)
      windowTarget?.addEventListener('beforeunload', onBeforeUnload)
      windowTarget?.addEventListener('unload', onUnload)

      audioCheckInterval = setInterval(checkAudioContext, 2000)
      devToolsCheckInterval = setInterval(checkDevTools, 1000)
      checkScreenChange()
      screenChangeInterval = setInterval(checkScreenChange, 5000)

      return snapshot
    },

    stop() {
      documentTarget?.removeEventListener('visibilitychange', onVisibility)
      documentTarget?.removeEventListener('fullscreenchange', onFullscreen)
      documentTarget?.removeEventListener('pointerlockchange', onPointerLockChange)
      documentTarget?.removeEventListener('contextmenu', onContextMenu)
      documentTarget?.removeEventListener('copy', onCopy)
      documentTarget?.removeEventListener('paste', onPaste)
      documentTarget?.removeEventListener('cut', onCut)
      documentTarget?.removeEventListener('keydown', onKeyDown)

      windowTarget?.removeEventListener('blur', onBlur)
      windowTarget?.removeEventListener('focus', onFocus)
      windowTarget?.removeEventListener('resize', onResize)
      windowTarget?.removeEventListener('beforeunload', onBeforeUnload)
      windowTarget?.removeEventListener('unload', onUnload)

      if (audioCheckInterval) clearInterval(audioCheckInterval)
      if (devToolsCheckInterval) clearInterval(devToolsCheckInterval)
      if (screenChangeInterval) clearInterval(screenChangeInterval)

      listener = null
    },

    getSnapshot: () => ({ ...snapshot }),

    emitSessionEvent,
  }
}

/**
 * Hook for React components
 */
export function useStrictIntegrity(enabled) {
  const [snapshot, setSnapshot] = useState({
    visibility: 'unknown',
    windowFocus: 'unknown',
    fullscreen: 'unsupported',
    windowState: 'normal',
    screenCount: 1,
    audioState: 'active',
    devToolsOpen: false,
    pointerLock: false,
  })
  const [events, setEvents] = useState([])
  const [distractionCount, setDistractionCount] = useState({ low: 0, medium: 0, high: 0, critical: 0 })

  useEffect(() => {
    if (!enabled) return undefined
    const monitor = createStrictIntegrityMonitor({
      onDistraction: (severity, event) => {
        setEvents((prev) => [event, ...prev].slice(0, 50))
        setSnapshot(monitor.getSnapshot())
        setDistractionCount((prev) => ({ ...prev, [severity]: prev[severity] + 1 }))
      },
    })
    setSnapshot(monitor.start((event) => {
      setEvents((prev) => [event, ...prev].slice(0, 50))
      setSnapshot(monitor.getSnapshot())
      setDistractionCount((c) => ({ ...c, [event.severity]: c[event.severity] + 1 }))
    }))
    return () => monitor.stop()
  }, [enabled])

  return { snapshot, events, distractionCount }
}