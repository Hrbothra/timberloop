/**
 * PresenceCam — an opt-in camera companion for the active focus session.
 *
 * The user can switch the camera on while focusing. While it's on, a frame is
 * sampled every few seconds and sent to the backend /api/webcam/verify for a
 * focus-confidence score (the backend currently returns an honest placeholder
 * estimator). The score is shown live on the session page so the experience is
 * transparent — the camera feed stays local, only a downscaled frame is sent,
 * and nothing is recorded.
 *
 * Always opt-in. Turning it off stops every track immediately. This is a
 * companion to the focus timer, not a gating mechanism.
 *
 * The camera lifecycle (getUserMedia, stream attach, teardown) lives in the
 * shared useCamera hook, and frame capture in Utils/camera.js — the same
 * mechanics as WebcamPage.
 */
import { useEffect, useRef, useState } from 'react'
import { api } from '../State/api.js'
import useCamera from '../Hooks/useCamera.js'
import { captureFrame } from '../Utils/camera.js'

export default function PresenceCam({ onLowPresence }) {
  const { videoRef, streamRef, on, error, setError, start: startCamera, stop: stopCamera } = useCamera({
    width: 320,
    height: 240,
  })
  const timerRef = useRef(null)
  const lowWarnedRef = useRef(false)

  const [lastScore, setLastScore] = useState(null)
  const [backendOk, setBackendOk] = useState(null)

  const stopSampling = () => {
    if (timerRef.current) clearInterval(timerRef.current)
    timerRef.current = null
  }

  // Turn the sampler off when the user leaves the session page (the shared
  // hook releases the camera itself on unmount).
  useEffect(() => () => stopSampling(), [])

  const start = async () => {
    const r = await startCamera()
    if (!r.ok) {
      setError(
        r.reason === 'unavailable'
          ? "Your browser doesn't expose a camera here."
          : 'Camera access was denied — enable it to use presence checks.'
      )
      return
    }
    setLastScore(null)
    lowWarnedRef.current = false
    // Sample a frame every 6s for a presence score.
    timerRef.current = setInterval(sample, 6000)
  }

  const handleStop = () => {
    stopSampling()
    stopCamera()
    setLastScore(null)
    setError('')
  }

  const sample = async () => {
    if (!videoRef.current || !streamRef.current) return
    const frame = captureFrame(videoRef.current, { width: 160, height: 120, quality: 0.6 })
    const r = await api.verifyFrame(frame)
    if (!r.ok) {
      setBackendOk(false)
      setError(r.message || 'Presence check failed.')
      return
    }
    setBackendOk(true)
    setError('')
    const conf = r.data?.focusConfidence ?? null
    if (conf != null) {
      setLastScore(conf)
      // If presence drops meaningfully, surface it once via the callback.
      if (conf < 0.5 && !lowWarnedRef.current) {
        onLowPresence?.(conf || 0)
        lowWarnedRef.current = true
      } else if (conf >= 0.5) {
        lowWarnedRef.current = false
      }
    }
  }

  return (
    <div className="mt-6 w-full max-w-xs">
      <div className="overflow-hidden rounded-lg2 border border-line bg-surface shadow-card">
        <div className="relative aspect-video w-full bg-deep-900">
          <video ref={videoRef} autoPlay playsInline muted className="h-full w-full object-cover" aria-label="Session camera preview" />
          {!on && (
            <div className="absolute inset-0 grid place-items-center bg-deep-900/85 p-4 text-center">
              <div>
                <p className="text-sm font-medium text-white">Camera is off</p>
                <p className="mt-1 text-xs text-white/60">Optional presence check while you focus.</p>
              </div>
            </div>
          )}
          {on && (
            <span className="absolute left-2 top-2 inline-flex items-center gap-1.5 rounded-full bg-deep-900/70 px-2 py-0.5 text-[10px] font-medium text-white">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500" aria-hidden="true" />
              Live
            </span>
          )}
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-line p-3">
          {on ? (
            <button type="button" className="btn btn--secondary btn--sm flex-1" onClick={handleStop}>
              Turn off camera
            </button>
          ) : (
            <button type="button" className="btn btn--primary btn--sm flex-1" onClick={start}>
              Be on camera
            </button>
          )}
        </div>
        {lastScore != null && (
          <div className="border-t border-line px-3 py-2">
            <div className="flex items-center gap-2">
              <span className="text-lg font-bold text-brand-700">{Math.round(lastScore * 100)}%</span>
              <span className="text-xs text-muted">present</span>
            </div>
            <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-surface2">
              <div className="h-full rounded-full bg-brand-500 transition-all" style={{ width: `${Math.round(lastScore * 100)}%` }} />
            </div>
          </div>
        )}
        {backendOk === false && !error && (
          <p className="border-t border-line px-3 py-2 text-[11px] text-danger">Server offline — checks unavailable.</p>
        )}
        {error && <p role="alert" className="border-t border-line px-3 py-2 text-[11px] text-danger">{error}</p>}
      </div>
      <p className="mt-2 text-[11px] text-muted">
        Frames stay local — only a tiny still is sent for a presence estimate. Nothing is recorded.
      </p>
    </div>
  )
}
