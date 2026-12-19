import { useCallback, useEffect, useRef, useState } from 'react'
import { useSessionStore } from '../State/sessionStore.js'
import { useThemeStore } from '../State/themeStore.js'

const CHANNEL_NAME = 'timberloop-mini-timer-v1'

function copyDocumentStyles(targetDoc) {
  try {
    for (const sheet of document.styleSheets) {
      if (sheet.href) {
        const link = targetDoc.createElement('link')
        link.rel = 'stylesheet'
        link.href = sheet.href
        targetDoc.head.appendChild(link)
      } else {
        const style = targetDoc.createElement('style')
        const rules = Array.from(sheet.cssRules || [])
          .map((r) => r.cssText)
          .join('\n')
        style.textContent = rules
        targetDoc.head.appendChild(style)
      }
    }
  } catch {
    /* cross-origin stylesheet rules may throw SecurityError — safe to skip */
  }
}

/**
 * useMiniTimerWindow — opens a small always-on-top Document Picture-in-Picture
 * window (Chrome/Edge) or falls back to a compact detached `/session/mini` popup
 * so users reading PDFs or external docs can keep the timer visible unobtrusively.
 */
export default function useMiniTimerWindow({ activeTaskText = '' } = {}) {
  const [pipContainer, setPipContainer] = useState(null)
  const [popupOpen, setPopupOpen] = useState(false)
  const pipWindowRef = useRef(null)
  const popupWindowRef = useRef(null)
  const channelRef = useRef(null)

  const status = useSessionStore((s) => s.status)
  const secondsRemaining = useSessionStore((s) => s.secondsRemaining)
  const durationMinutes = useSessionStore((s) => s.durationMinutes)
  const sessionSpecies = useSessionStore((s) => s.sessionSpecies)
  const resolvedMode = useThemeStore((s) => s.resolvedMode)

  const supportsDocumentPip =
    typeof window !== 'undefined' &&
    Boolean(window.documentPictureInPicture?.requestWindow)

  const closeMiniWindow = useCallback(() => {
    if (pipWindowRef.current && !pipWindowRef.current.closed) {
      pipWindowRef.current.close()
    }
    pipWindowRef.current = null
    setPipContainer(null)

    if (popupWindowRef.current && !popupWindowRef.current.closed) {
      popupWindowRef.current.close()
    }
    popupWindowRef.current = null
    setPopupOpen(false)
  }, [])

  // Keep PiP window theme class synchronized with app theme
  useEffect(() => {
    const win = pipWindowRef.current
    if (!win || win.closed) return
    win.document.documentElement.classList.toggle('dark', resolvedMode === 'dark')
    win.document.documentElement.style.colorScheme = resolvedMode
  }, [resolvedMode])

  // Broadcast live timer ticks + handle remote commands from detached `/session/mini`
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return undefined
    const ch = new BroadcastChannel(CHANNEL_NAME)
    channelRef.current = ch

    ch.onmessage = (event) => {
      const msg = event.data
      if (!msg || typeof msg !== 'object') return
      const store = useSessionStore.getState()
      if (msg.type === 'command') {
        if (msg.action === 'start') store.startSession()
        else if (msg.action === 'pause') store.pauseSession()
        else if (msg.action === 'resume') store.resumeSession()
        else if (msg.action === 'skipBreak') store.skipBreak()
        else if (msg.action === 'reset') store.resetSession()
        else if (msg.action === 'focusMain') window.focus()
      }
    }

    return () => {
      ch.close()
      channelRef.current = null
    }
  }, [])

  useEffect(() => {
    if (!channelRef.current) return
    channelRef.current.postMessage({
      type: 'state',
      payload: {
        status,
        secondsRemaining,
        durationMinutes,
        sessionSpecies,
        activeTaskText,
      },
    })
  }, [status, secondsRemaining, durationMinutes, sessionSpecies, activeTaskText])

  // Clean up on unmount
  useEffect(() => () => closeMiniWindow(), [closeMiniWindow])

  const openMiniWindow = useCallback(async () => {
    // 1. Prefer Always-on-Top Document Picture-in-Picture when supported
    if (supportsDocumentPip) {
      if (pipWindowRef.current && !pipWindowRef.current.closed) {
        pipWindowRef.current.focus()
        return { mode: 'pip' }
      }
      try {
        const pipWin = await window.documentPictureInPicture.requestWindow({
          width: 320,
          height: 210,
        })
        pipWin.document.title = 'Timberloop Mini Timer'
        copyDocumentStyles(pipWin.document)
        pipWin.document.documentElement.classList.toggle('dark', resolvedMode === 'dark')
        pipWin.document.documentElement.style.colorScheme = resolvedMode
        pipWin.document.body.style.margin = '0'

        const root = pipWin.document.createElement('div')
        root.id = 'timberloop-pip-root'
        root.style.height = '100vh'
        pipWin.document.body.appendChild(root)

        pipWindowRef.current = pipWin
        setPipContainer(root)

        pipWin.addEventListener('pagehide', () => {
          pipWindowRef.current = null
          setPipContainer(null)
        })
        return { mode: 'pip' }
      } catch {
        // Fall through to detached popup fallback
      }
    }

    // 2. Fallback: detached compact popup window (`/session/mini`)
    if (popupWindowRef.current && !popupWindowRef.current.closed) {
      popupWindowRef.current.focus()
      return { mode: 'popup' }
    }
    const left = Math.max(0, (window.screen?.availWidth || 1200) - 370)
    const top = 64
    const features = `popup=yes,width=340,height=230,left=${left},top=${top},resizable=yes`
    const win = window.open('/session/mini', 'timberloop-mini-timer', features)
    if (!win) {
      return { mode: 'blocked' }
    }
    popupWindowRef.current = win
    setPopupOpen(true)
    const pollClosed = window.setInterval(() => {
      if (win.closed) {
        window.clearInterval(pollClosed)
        popupWindowRef.current = null
        setPopupOpen(false)
      }
    }, 600)
    return { mode: 'popup' }
  }, [resolvedMode, supportsDocumentPip])

  return {
    isMiniOpen: Boolean(pipContainer) || popupOpen,
    isPipActive: Boolean(pipContainer),
    supportsDocumentPip,
    pipContainer,
    openMiniWindow,
    closeMiniWindow,
  }
}

export { CHANNEL_NAME }
