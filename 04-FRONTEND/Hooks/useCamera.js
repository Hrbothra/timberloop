import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * CAMERA — shared camera lifecycle hook.
 *
 * The two presence surfaces (WebcamPage and the session page's PresenceCam)
 * both request getUserMedia, attach the stream to a <video>, and must
 * guarantee every track is stopped on teardown. This hook is that shared
 * lifecycle: purely mechanical, with callers owning their own copy and error
 * messaging — they map the returned permission state onto their own UI.
 *
 * Always opt-in: the camera is only opened by an explicit start() call and
 * every track is stopped by stop() and on unmount.
 *
 * @param {{ width?: number, height?: number }} [options] ideal video capture size
 * @returns {{
 *   videoRef: import('react').MutableRefObject<HTMLVideoElement|null>,
 *   streamRef: import('react').MutableRefObject<MediaStream|null>,
 *   on: boolean,
 *   permission: null | 'granted' | 'denied' | 'unavailable',
 *   error: string,
 *   setError: (message: string) => void,
 *   start: () => Promise<{ ok: boolean, reason?: 'unavailable' | 'denied' }>,
 *   stop: () => void,
 * }}
 */
export default function useCamera({ width = 640, height = 480 } = {}) {
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const [on, setOn] = useState(false)
  const [permission, setPermission] = useState(null)
  const [error, setError] = useState('')

  const stop = useCallback(() => {
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    setOn(false)
    setPermission(null)
  }, [])

  const start = useCallback(async () => {
    setError('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setPermission('unavailable')
      return { ok: false, reason: 'unavailable' }
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'user', width: { ideal: width }, height: { ideal: height } },
        audio: false,
      })
      streamRef.current = stream
      if (videoRef.current) {
        videoRef.current.srcObject = stream
        await videoRef.current.play().catch(() => {})
      }
      setPermission('granted')
      setOn(true)
      return { ok: true }
    } catch {
      setPermission('denied')
      return { ok: false, reason: 'denied' }
    }
  }, [width, height])

  // Always release the camera when the component unmounts.
  useEffect(() => () => stop(), [stop])

  return { videoRef, streamRef, on, permission, error, setError, start, stop }
}
