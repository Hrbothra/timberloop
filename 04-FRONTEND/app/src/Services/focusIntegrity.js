const eventTypes = {
  hidden: 'TAB_HIDDEN',
  visible: 'TAB_VISIBLE',
  blur: 'WINDOW_BLURRED',
  focus: 'WINDOW_FOCUSED',
  fullscreenExit: 'FULLSCREEN_EXITED',
  fullscreenRestore: 'FULLSCREEN_RESTORED',
}

/**
 * Observe browser-exposed focus signals. These signals describe browser state,
 * not user intent, and never enforce or pause a focus session.
 */
export function createBrowserActivityMonitor({
  documentTarget = typeof document === 'undefined' ? null : document,
  windowTarget = typeof window === 'undefined' ? null : window,
  now = () => Date.now(),
} = {}) {
  let listener = null
  let sequence = 0
  let snapshot = {
    visibility: documentTarget?.hidden ? 'hidden' : documentTarget ? 'visible' : 'unknown',
    windowFocus: 'unknown',
    fullscreen: documentTarget && 'fullscreenElement' in documentTarget
      ? documentTarget.fullscreenElement ? 'active' : 'inactive'
      : 'unsupported',
  }

  const emit = (type) => {
    const timestamp = now()
    listener?.({
      id: `${timestamp}-${++sequence}`,
      type,
      timestamp,
      source: 'browser',
      confidence: 1,
    })
  }

  const onVisibility = () => {
    const visibility = documentTarget.hidden ? 'hidden' : 'visible'
    if (snapshot.visibility === visibility) return
    snapshot = { ...snapshot, visibility }
    emit(documentTarget.hidden ? eventTypes.hidden : eventTypes.visible)
  }
  const onBlur = () => {
    if (snapshot.windowFocus === 'blurred') return
    snapshot = { ...snapshot, windowFocus: 'blurred' }
    emit(eventTypes.blur)
  }
  const onFocus = () => {
    if (snapshot.windowFocus === 'focused') return
    snapshot = { ...snapshot, windowFocus: 'focused' }
    emit(eventTypes.focus)
  }
  const onFullscreen = () => {
    if (!('fullscreenElement' in documentTarget)) return
    const fullscreen = documentTarget.fullscreenElement ? 'active' : 'inactive'
    if (snapshot.fullscreen === fullscreen) return
    const wasActive = snapshot.fullscreen === 'active'
    snapshot = { ...snapshot, fullscreen }
    emit(wasActive ? eventTypes.fullscreenExit : eventTypes.fullscreenRestore)
  }

  return {
    start(onEvent) {
      if (listener) return snapshot
      listener = onEvent
      documentTarget?.addEventListener('visibilitychange', onVisibility)
      documentTarget?.addEventListener('fullscreenchange', onFullscreen)
      windowTarget?.addEventListener('blur', onBlur)
      windowTarget?.addEventListener('focus', onFocus)
      return snapshot
    },
    stop() {
      documentTarget?.removeEventListener('visibilitychange', onVisibility)
      documentTarget?.removeEventListener('fullscreenchange', onFullscreen)
      windowTarget?.removeEventListener('blur', onBlur)
      windowTarget?.removeEventListener('focus', onFocus)
      listener = null
    },
    getSnapshot: () => ({ ...snapshot }),
  }
}
