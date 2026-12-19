/**
 * Optional local camera preview for a focus session.
 *
 * No frames are captured, uploaded, or analyzed. This preview is not an
 * attention detector and cannot affect the focus-session timer.
 */
import useCamera from '../Hooks/useCamera.js'

export default function PresenceCam() {
  const { videoRef, on, permission, error, setError, start: startCamera, stop: stopCamera } = useCamera({
    width: 320,
    height: 240,
  })

  const start = async () => {
    const result = await startCamera()
    if (!result.ok) {
      setError(
        result.reason === 'unavailable'
          ? "Your browser doesn't expose a camera here."
          : 'Camera access was denied or is unavailable. Check browser permissions and try again.'
      )
    }
  }

  return (
    <div className="mt-6 w-full max-w-xs">
      <div className="overflow-hidden rounded-lg2 border border-line bg-surface shadow-card">
        <div className="relative aspect-video w-full bg-deep-900">
          <video ref={videoRef} autoPlay playsInline muted className="h-full w-full object-cover" aria-label="Local session camera preview" />
          {!on && (
            <div className="absolute inset-0 grid place-items-center bg-deep-900/85 p-4 text-center">
              <div>
                <p className="text-sm font-medium text-white">Camera is off</p>
                <p className="mt-1 text-xs text-white/60">Optional local preview. No attention analysis is active.</p>
              </div>
            </div>
          )}
          {on && (
            <span className="absolute left-2 top-2 inline-flex items-center gap-1.5 rounded-full bg-deep-900/70 px-2 py-0.5 text-[10px] font-medium text-white">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-500" aria-hidden="true" />
              Camera on · local only
            </span>
          )}
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-line p-3">
          {on ? (
            <button type="button" className="btn btn--secondary btn--sm flex-1" onClick={stopCamera}>
              Turn off camera
            </button>
          ) : (
            <button type="button" className="btn btn--primary btn--sm flex-1" onClick={start}>
              Turn on camera preview
            </button>
          )}
        </div>
        {permission === 'denied' && error && <p role="alert" className="border-t border-line px-3 py-2 text-[11px] text-danger">{error}</p>}
      </div>
      <p className="mt-2 text-[11px] text-muted">
        Camera access is optional. Timberloop does not capture or transmit frames from this preview.
      </p>
    </div>
  )
}
