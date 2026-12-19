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
 *   start: () => Promise<{ ok: boolean, reason?: 'unavailable' | 'denied' | 'stopped' }>,
 *   stop: () => void,
 * }}
 */
export default function useCamera({ width = 640, height = 480 } = {}) {
  const videoRef = useRef(null)
  const streamRef = useRef(null)
  const requestRef = useRef(null)
  const requestIdRef = useRef(0)
  const mountedRef = useRef(false)
  const [on, setOn] = useState(false)
  const [permission, setPermission] = useState(null)
  const [error, setError] = useState('')

  const stop = useCallback(() => {
    requestIdRef.current += 1
    streamRef.current?.getTracks().forEach((t) => t.stop())
    streamRef.current = null
    requestRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
    setOn(false)
    setPermission(null)
  }, [])

  const start = useCallback(async () => {
    if (streamRef.current?.active) return { ok: true }
    if (requestRef.current) return requestRef.current
    setError('')
    if (!navigator.mediaDevices?.getUserMedia) {
      setPermission('unavailable')
      return { ok: false, reason: 'unavailable' }
    }
    const requestId = ++requestIdRef.current
    const request = (async () => {
      let acquiredStream = null
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'user', width: { ideal: width }, height: { ideal: height } },
          audio: false,
        })
        acquiredStream = stream
        if (requestId !== requestIdRef.current || !mountedRef.current) {
          stream.getTracks().forEach((track) => track.stop())
          return { ok: false, reason: 'stopped' }
        }
        streamRef.current = stream
        stream.getVideoTracks().forEach((track) => {
          track.addEventListener('ended', () => {
            if (streamRef.current !== stream) return
            streamRef.current = null
            if (videoRef.current) videoRef.current.srcObject = null
            setOn(false)
            setPermission('unavailable')
          }, { once: true })
        })
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play().catch(() => {})
        }
        if (requestId !== requestIdRef.current || !mountedRef.current) {
          stream.getTracks().forEach((track) => track.stop())
          return { ok: false, reason: 'stopped' }
        }
        setPermission('granted')
        setOn(true)
        return { ok: true }
      } catch (error) {
        if (streamRef.current === acquiredStream && acquiredStream) {
          acquiredStream.getTracks().forEach((track) => track.stop())
          streamRef.current = null
        }
        if (requestId === requestIdRef.current && mountedRef.current) {
          const denied = error?.name === 'NotAllowedError' || error?.name === 'SecurityError'
          setPermission(denied ? 'denied' : 'unavailable')
        }
        return { ok: false, reason: error?.name === 'NotAllowedError' ? 'denied' : 'unavailable' }
      }
    })()
    requestRef.current = request
    try {
      return await request
    } finally {
      if (requestRef.current === request) requestRef.current = null
    }
  }, [width, height])

  // Always release the camera when the component unmounts. A late permission
  // result is stopped by the request-id check instead of being attached.
  useEffect(() => {
    mountedRef.current = true
    return () => {
      mountedRef.current = false
      requestIdRef.current += 1
      streamRef.current?.getTracks().forEach((track) => track.stop())
      streamRef.current = null
      requestRef.current = null
    }
  }, [])

  return { videoRef, streamRef, on, permission, error, setError, start, stop }
}
