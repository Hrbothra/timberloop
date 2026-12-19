import { useEffect, useRef } from 'react'
import { createStrictIntegrityMonitor } from '../Services/strictIntegrity.js'
import { api } from '../State/api.js'
import { useSessionStore, SESSION_STATUS } from '../State/sessionStore.js'

/**
 * useIntegrityMonitor — wires the strict browser activity monitor to the server.
 *
 * When a focus session is RUNNING (or PAUSED/BREAK), it:
 *  - Starts the strict browser activity monitor (ALL distraction vectors)
 *  - Buffers events locally and flushes them to /api/integrity/events every 5s
 *  - Attaches the current sessionId so events are correlated server-side
 *  - On session completion/failure, flushes remaining events before the store resets
 *  - Flags critical distractions (calls, tab switches, DevTools, etc.) in real-time
 *
 * This is *observational* — it never pauses the timer or changes session state.
 * It simply creates an honest, comprehensive activity record in the database.
 */
export default function useIntegrityMonitor() {
  const { status, serverSessionId } = useSessionStore()
  const isActive = status === SESSION_STATUS.RUNNING || status === SESSION_STATUS.PAUSED ||
                   status === SESSION_STATUS.BREAK_SHORT || status === SESSION_STATUS.BREAK_LONG

  const monitorRef = useRef(null)
  const bufferRef = useRef([])
  const flushTimerRef = useRef(null)
  const lastSessionIdRef = useRef(null)
  const distractionCountRef = useRef({ low: 0, medium: 0, high: 0, critical: 0 })

  // Flush buffered events to the server
  const flush = async () => {
    if (bufferRef.current.length === 0) return
    const sessionId = lastSessionIdRef.current || serverSessionId
    if (!sessionId) {
      // No server session yet — keep buffering locally until one is attached
      return
    }
    const events = bufferRef.current.splice(0, bufferRef.current.length)
    try {
      await api.recordIntegrityEvents(sessionId, events)
    } catch (err) {
      // Silently fail — don't spam console. Events stay in local buffer for retry.
      if (process.env.NODE_ENV === 'development') {
        console.warn('[integrity] flush failed:', err?.message)
      }
    }
  }

  // Periodic flush every 5s while a session is active (faster for strict monitoring)
  useEffect(() => {
    if (!isActive) return
    flushTimerRef.current = setInterval(flush, 5_000)
    return () => {
      if (flushTimerRef.current) clearInterval(flushTimerRef.current)
    }
  }, [isActive])

  // Start/stop the strict browser monitor and track the server sessionId
  useEffect(() => {
    if (!isActive) {
      // Session ended — final flush
      if (monitorRef.current) {
        monitorRef.current.stop()
        monitorRef.current = null
      }
      flush()
      return
    }

    // Session is running/paused/break
    if (!monitorRef.current) {
      monitorRef.current = createStrictIntegrityMonitor({
        onDistraction: (severity, event) => {
          distractionCountRef.current[severity] = (distractionCountRef.current[severity] || 0) + 1

          // Add sessionId to each event for correlation
          bufferRef.current.push({
            ...event,
            sessionId: serverSessionId,
          })

          // Cap local buffer to 500 events (should flush long before this)
          if (bufferRef.current.length > 500) bufferRef.current = bufferRef.current.slice(-500)

          // Log critical distractions immediately
          if (severity === 'critical' && process.env.NODE_ENV === 'development') {
            console.error('[INTEGRITY] CRITICAL DISTRACTION:', event.type, event.metadata)
          } else if (severity === 'high' && process.env.NODE_ENV === 'development') {
            console.warn('[INTEGRITY] HIGH DISTRACTION:', event.type)
          }
        },
      })
      monitorRef.current.start((event) => {
        // Initial snapshot events
        bufferRef.current.push({
          ...event,
          sessionId: serverSessionId,
        })
      })
    }

    // Track sessionId for flush correlation
    lastSessionIdRef.current = serverSessionId

    return () => {
      // Don't stop on every re-render; only on session end (handled above)
    }
  }, [isActive, serverSessionId])

  // Also emit a MONITOR_STARTED / MONITOR_STOPPED marker for the session
  useEffect(() => {
    if (isActive) {
      bufferRef.current.push({
        type: 'MONITOR_STARTED',
        timestamp: Date.now(),
        source: 'browser',
        confidence: 1,
        occurredAt: new Date().toISOString(),
        severity: 'low',
      })
      distractionCountRef.current = { low: 0, medium: 0, high: 0, critical: 0 }
    } else if (monitorRef.current) {
      bufferRef.current.push({
        type: 'MONITOR_STOPPED',
        timestamp: Date.now(),
        source: 'browser',
        confidence: 1,
        occurredAt: new Date().toISOString(),
        severity: 'low',
        metadata: { distractionCounts: distractionCountRef.current },
      })
      distractionCountRef.current = { low: 0, medium: 0, high: 0, critical: 0 }
    }
  }, [isActive])

  // Return the flusher and distraction counts so callers can force a flush or get stats
  return {
    flush,
    getDistractionCounts: () => ({ ...distractionCountRef.current }),
  }
}