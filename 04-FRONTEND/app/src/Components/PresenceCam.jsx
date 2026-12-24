/**
 * Silent local face-presence and gaze check for an active focus session.
 *
 * Runs the camera and MediaPipe face model in the background with no preview
 * window. When the user looks away from the screen (for example at a phone),
 * leaves the camera view, or a second face appears, it calls onDistracted so
 * the session stops automatically. Nothing leaves the browser: no frames are
 * uploaded and no images are stored.
 */
import { useEffect, useRef } from 'react'
import useCamera from '../Hooks/useCamera.js'
import useGazeTracking from '../Hooks/useGazeTracking.js'

/** Gaze states that mean the user is not looking at the screen. */
const DISTRACTED_STATES = new Set(['away', 'noface', 'multiple'])
/** Ignore early frames while the camera and face model warm up (ms). */
const WARMUP_MS = 8000

export default function PresenceCam({ enabled = false, onDistracted } = {}) {
  const { videoRef, on, start, stop } = useCamera({ width: 640, height: 480 })
  const stopRef = useRef(stop)
  stopRef.current = stop
  const onDistractedRef = useRef(onDistracted)
  onDistractedRef.current = onDistracted
  const seenFocusedRef = useRef(false)
  const doneRef = useRef(false)
  const startedAtRef = useRef(0)

  // Start the camera in the background whenever the session is running, and
  // release it on pause, end or unmount.
  useEffect(() => {
    if (!enabled) {
      stop()
      return undefined
    }
    seenFocusedRef.current = false
    doneRef.current = false
    startedAtRef.current = Date.now()
    start()
    return () => stop()
  }, [enabled, start, stop])

  const gaze = useGazeTracking(videoRef, { enabled: enabled && on })

  useEffect(() => {
    if (!enabled || doneRef.current) return
    if (gaze.status === 'focused') {
      seenFocusedRef.current = true
      return
    }
    if (!DISTRACTED_STATES.has(gaze.status)) return
    // Before the first focused reading, allow time for the camera and model to
    // start so a warm-up frame does not end a fresh session.
    if (!seenFocusedRef.current && Date.now() - startedAtRef.current < WARMUP_MS) return
    doneRef.current = true
    stopRef.current()
    onDistractedRef.current?.(gaze.status)
  }, [enabled, gaze.status])

  // Keep the video off-screen. It must stay in the page and playing so the
  // face model can read frames without showing a webcam window.
  return (
    <video
      ref={videoRef}
      autoPlay
      playsInline
      muted
      aria-hidden="true"
      tabIndex={-1}
      data-presence-status={gaze.status}
      className="pointer-events-none fixed top-0 h-px w-px opacity-0"
      style={{ left: -9999 }}
    />
  )
}
