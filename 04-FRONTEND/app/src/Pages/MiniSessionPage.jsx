import { useEffect, useRef, useState } from 'react'
import MiniTimerHud from '../Components/session/MiniTimerHud.jsx'
import { useSessionStore, SESSION_STATUS } from '../State/sessionStore.js'
import { useTaskStore } from '../State/taskStore.js'
import { useAppStore } from '../State/useAppStore.js'
import { CHANNEL_NAME } from '../Hooks/useMiniTimerWindow.js'
import { formatClock } from '../Utils/time.js'

/**
 * MiniSessionPage (`/session/mini`) — standalone compact timer window for
 * browsers without Document Picture-in-Picture. Syncs live with the main tab
 * via BroadcastChannel and falls back to local store if opened standalone.
 */
export default function MiniSessionPage() {
  const localStatus = useSessionStore((s) => s.status)
  const localRemaining = useSessionStore((s) => s.secondsRemaining)
  const localDuration = useSessionStore((s) => s.durationMinutes)
  const localSpecies = useSessionStore((s) => s.sessionSpecies)
  const startSession = useSessionStore((s) => s.startSession)
  const pauseSession = useSessionStore((s) => s.pauseSession)
  const resumeSession = useSessionStore((s) => s.resumeSession)
  const skipBreak = useSessionStore((s) => s.skipBreak)
  const resetSession = useSessionStore((s) => s.resetSession)

  const tasks = useTaskStore((s) => s.tasks)
  const activeFocusTarget = useAppStore((s) => s.activeFocusTarget)
  const [synced, setSynced] = useState(null)
  const channelRef = useRef(null)

  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return undefined
    const ch = new BroadcastChannel(CHANNEL_NAME)
    channelRef.current = ch
    ch.onmessage = (event) => {
      if (event.data?.type === 'state' && event.data.payload) {
        setSynced(event.data.payload)
      }
    }
    return () => {
      ch.close()
      channelRef.current = null
    }
  }, [])

  const status = synced?.status ?? localStatus
  const secondsRemaining = synced?.secondsRemaining ?? localRemaining
  const durationMinutes = synced?.durationMinutes ?? localDuration
  const sessionSpecies = synced?.sessionSpecies ?? localSpecies
  const fallbackTask = activeFocusTarget?.title || tasks.find((t) => !t.completed)?.text || ''
  const activeTaskText = synced?.activeTaskText ?? fallbackTask

  useEffect(() => {
    const label = status === SESSION_STATUS.RUNNING ? 'Focusing' : status === SESSION_STATUS.PAUSED ? 'Paused' : 'Timer'
    document.title = `${formatClock(secondsRemaining)} · ${label} — Timberloop`
  }, [secondsRemaining, status])

  const dispatchCommand = (action, localFn) => {
    if (synced && channelRef.current) {
      channelRef.current.postMessage({ type: 'command', action })
    } else {
      localFn()
    }
  }

  return (
    <div className="min-h-screen bg-canvas">
      <MiniTimerHud
        status={status}
        secondsRemaining={secondsRemaining}
        durationMinutes={durationMinutes}
        sessionSpecies={sessionSpecies}
        activeTaskText={activeTaskText}
        onStart={() =>
          dispatchCommand(
            status === SESSION_STATUS.COMPLETED || status === SESSION_STATUS.FAILED ? 'reset' : 'start',
            status === SESSION_STATUS.COMPLETED || status === SESSION_STATUS.FAILED ? resetSession : startSession,
          )
        }
        onPause={() => dispatchCommand('pause', pauseSession)}
        onResume={() => dispatchCommand('resume', resumeSession)}
        onSkipBreak={() => dispatchCommand('skipBreak', skipBreak)}
        onExpand={() => {
          if (channelRef.current) channelRef.current.postMessage({ type: 'command', action: 'focusMain' })
          if (window.opener && !window.opener.closed) {
            window.opener.focus()
          } else {
            window.location.href = '/session'
          }
        }}
      />
    </div>
  )
}
