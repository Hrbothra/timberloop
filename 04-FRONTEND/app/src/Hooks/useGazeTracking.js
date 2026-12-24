import { useCallback, useEffect, useRef, useState } from 'react'
import {
  DEFAULT_CALIBRATION,
  gazeThresholds,
  loadGazeCalibration,
  saveGazeCalibration,
  clearGazeCalibration,
} from '../Services/gazeCalibration.js'

/**
 * useGazeTracking — local, on-device eye/head tracking for focus sessions.
 *
 * Signal:
 *  - MediaPipe FaceLandmarker iris landmarks (geometry fallback)
 *  - Trained eye-look blendshapes (eyeLookIn/Out/Up/Down), which are far more
 *    stable than raw iris ratios and are the primary signal when available
 *  - Head yaw from the facial transformation matrix
 *
 * A 5-point guided calibration (see PresenceCam) stores the neutral gaze point
 * and the span the eyes travel at the screen edges, so the away thresholds fit
 * the person instead of one fixed number.
 *
 * Nothing leaves the browser: no frames are uploaded and no images are stored.
 *
 * States: idle | loading | focused | away | noface | multiple | unavailable
 */
// Assets ship with the app (public/mediapipe, public/models): no CDN call, so
// eye tracking also works offline and inside the desktop shell.
const BASE = import.meta.env.BASE_URL || '/'
const WASM_ROOT = `${BASE}mediapipe/wasm`
const MODEL_URL = `${BASE}models/face_landmarker.task`

export const GAZE_TUNING = {
  intervalMs: 120,
  /** Sustained away time before the state flips (ms). */
  awayMs: 850,
  /** Face must be missing this long before "noface" (ms). */
  faceLostMs: 1400,
  /** Head yaw beyond this (from calibrated neutral) always counts as away. */
  yawDeg: 17,
  /** Absolute head yaw, independent of calibration. */
  yawAbsDeg: 32,
  /** Eye openness (lid gap / eye width) below which we treat it as a blink. */
  blinkOpenness: 0.13,
  /** Fallback iris thresholds when blendshapes are unavailable. */
  irisX: 0.44,
  irisY: 0.62,
}

const L_IRIS = [468, 469, 470, 471, 472]
const R_IRIS = [473, 474, 475, 476, 477]
const L_OUTER = 33
const L_INNER = 133
const R_INNER = 362
const R_OUTER = 263
const L_UPPER = 159
const L_LOWER = 145
const R_UPPER = 386
const R_LOWER = 374
const FACE_LEFT = 234
const FACE_RIGHT = 454
const NOSE_TIP = 1

const clamp = (v, min, max) => Math.min(max, Math.max(min, v))
const averagePoint = (landmarks, indices) => {
  let x = 0
  let y = 0
  for (const i of indices) {
    x += landmarks[i].x
    y += landmarks[i].y
  }
  return { x: x / indices.length, y: y / indices.length }
}
const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

const eyeSample = (landmarks, outerIdx, innerIdx, irisIdxs, upperIdx, lowerIdx) => {
  const outer = landmarks[outerIdx]
  const inner = landmarks[innerIdx]
  const upper = landmarks[upperIdx]
  const lower = landmarks[lowerIdx]
  const iris = averagePoint(landmarks, irisIdxs)
  const width = distance(outer, inner) || 1e-4
  const height = distance(upper, lower) || 1e-4
  const mid = { x: (outer.x + inner.x) / 2, y: (upper.y + lower.y) / 2 }
  return {
    dx: ((iris.x - mid.x) / width) * 2,
    dy: (iris.y - mid.y) / height,
    openness: height / width,
  }
}

/** Eye-look blendshapes → signed gaze in [-1, 1] (right/up positive). */
const gazeFromBlendshapes = (categories) => {
  if (!Array.isArray(categories) || categories.length === 0) return null
  const score = {}
  for (const category of categories) {
    if (category?.categoryName) score[category.categoryName] = category.score || 0
  }
  const hasEyeLook = Object.keys(score).some((key) => key.startsWith('eyeLook'))
  if (!hasEyeLook) return null
  // Looking left  → left eye out + right eye in.  Looking right → the mirror.
  const x =
    ((score.eyeLookOutLeft || 0) +
      (score.eyeLookInRight || 0) -
      (score.eyeLookInLeft || 0) -
      (score.eyeLookOutRight || 0)) /
    2
  // Looking up → eyeLookUp*, looking down → eyeLookDown*.
  const y =
    ((score.eyeLookUpLeft || 0) +
      (score.eyeLookUpRight || 0) -
      (score.eyeLookDownLeft || 0) -
      (score.eyeLookDownRight || 0)) /
    2
  return { x: clamp(x, -1, 1), y: clamp(y, -1, 1) }
}

/** Head yaw in degrees; uses the transformation matrix, falls back to nose. */
const headYaw = (landmarks, matrix) => {
  if (matrix && matrix.data && matrix.data.length >= 11) {
    const m = matrix.data // column-major 4x4
    const yaw = Math.atan2(-m[2], m[0]) * (180 / Math.PI)
    if (Number.isFinite(yaw) && Math.abs(yaw) < 90) return yaw
  }
  const left = landmarks[FACE_LEFT]
  const right = landmarks[FACE_RIGHT]
  const nose = landmarks[NOSE_TIP]
  const faceWidth = right.x - left.x
  if (!Number.isFinite(faceWidth) || Math.abs(faceWidth) < 1e-4) return 0
  const ratio = clamp(((nose.x - left.x) / faceWidth - 0.5) * 2, -1, 1)
  return ratio * 55
}

export default function useGazeTracking(videoRef, { enabled = false, onStateChange } = {}) {
  const [status, setStatus] = useState('idle')
  const [metrics, setMetrics] = useState(null)
  const [error, setError] = useState('')
  const [calibration, setCalibration] = useState(() => loadGazeCalibration())

  const metricsRef = useRef(null)
  const calibrationRef = useRef(calibration)
  const notifyRef = useRef(onStateChange)
  notifyRef.current = onStateChange
  const runtimeRef = useRef({
    landmarker: null,
    timer: null,
    status: 'idle',
    awaySince: 0,
    faceLostSince: 0,
    frame: 0,
  })

  const publish = useCallback((next, nextMetrics) => {
    const runtime = runtimeRef.current
    metricsRef.current = nextMetrics
    if (runtime.status !== next) {
      runtime.status = next
      setStatus(next)
      notifyRef.current?.(next, nextMetrics)
    }
    setMetrics(nextMetrics)
  }, [])

  const applyCalibration = useCallback((next) => {
    const saved = saveGazeCalibration({ ...calibrationRef.current, ...next })
    calibrationRef.current = saved
    setCalibration(saved)
    return saved
  }, [])

  const resetCalibration = useCallback(() => {
    const defaults = clearGazeCalibration()
    calibrationRef.current = defaults
    setCalibration(defaults)
    return defaults
  }, [])

  useEffect(() => {
    calibrationRef.current = calibration
  }, [calibration])

  useEffect(() => {
    if (!enabled) {
      if (runtimeRef.current.timer) {
        clearInterval(runtimeRef.current.timer)
        runtimeRef.current.timer = null
      }
      if (runtimeRef.current.status !== 'idle') {
        runtimeRef.current.status = 'idle'
        setStatus('idle')
        setMetrics(null)
        metricsRef.current = null
      }
      return undefined
    }

    const runtime = runtimeRef.current
    let disposed = false

    // One detection frame. Kept as its own function so the loop can be
    // restarted when the camera is switched off and on again.
    const tick = () => {
      const video = videoRef.current
      if (!video || video.readyState < 2 || !video.videoWidth) return
      const now = Date.now()
      let result
      try {
        result = runtime.landmarker.detectForVideo(video, now)
      } catch {
        return
      }
      runtime.frame += 1
      const faces = result?.faceLandmarks || []
      const landmarks = faces[0]
      const matrix = result?.facialTransformationMatrixes?.[0]

      if (!landmarks) {
        if (!runtime.faceLostSince) runtime.faceLostSince = now
        if (now - runtime.faceLostSince > GAZE_TUNING.faceLostMs) {
          runtime.awaySince = 0
          publish('noface', { face: false, gazeScore: 0 })
        }
        return
      }
      runtime.faceLostSince = 0
      if (faces.length > 1) {
        runtime.awaySince = 0
        publish('multiple', { face: true, faceCount: faces.length, gazeScore: 0 })
        return
      }

      const left = eyeSample(landmarks, L_OUTER, L_INNER, L_IRIS, L_UPPER, L_LOWER)
      const right = eyeSample(landmarks, R_OUTER, R_INNER, R_IRIS, R_UPPER, R_LOWER)
      const openness = (left.openness + right.openness) / 2
      const yaw = headYaw(landmarks, matrix)
      const irises = {
        x: (left.dx + right.dx) / 2,
        y: (left.dy + right.dy) / 2,
      }
      const blendshapeGaze = gazeFromBlendshapes(result?.faceBlendshapes?.[0]?.categories)
      // Blendshapes when available; iris geometry as a fallback.
      const gazeX = blendshapeGaze ? blendshapeGaze.x : clamp(irises.x * 0.5, -1, 1)
      const gazeY = blendshapeGaze ? blendshapeGaze.y : clamp(-irises.y * 0.5, -1, 1)
      const blinking = openness < GAZE_TUNING.blinkOpenness

      const cal = calibrationRef.current
      const thresholds = gazeThresholds(cal)
      const eyeAway =
        blendshapeGaze !== null
          ? Math.abs(gazeX - cal.centerX) > thresholds.x ||
            Math.abs(gazeY - cal.centerY) > thresholds.y
          : Math.abs(irises.x) > GAZE_TUNING.irisX || Math.abs(irises.y) > GAZE_TUNING.irisY
      const headAway =
        Math.abs(yaw - cal.yaw) > GAZE_TUNING.yawDeg || Math.abs(yaw) > GAZE_TUNING.yawAbsDeg
      const away = !blinking && (eyeAway || headAway)

      if (away) {
        if (!runtime.awaySince) runtime.awaySince = now
      } else {
        runtime.awaySince = 0
      }
      const sustainedAway = runtime.awaySince > 0 && now - runtime.awaySince >= GAZE_TUNING.awayMs

      const deviation = Math.max(
        Math.abs(gazeX - cal.centerX) / thresholds.x,
        Math.abs(gazeY - cal.centerY) / thresholds.y,
        Math.abs(yaw - cal.yaw) / GAZE_TUNING.yawDeg
      )
      const gazeScore = clamp(1 - Math.max(0, deviation - 0.55) * 0.55, 0.05, 1)

      // Keep re-renders bounded to ~5-6 fps.
      if (runtime.frame % 2 === 0) {
        publish(sustainedAway ? 'away' : 'focused', {
          face: true,
          faceCount: 1,
          gazeX,
          gazeY,
          irisX: irises.x,
          irisY: irises.y,
          yaw,
          openness,
          blinking,
          blendshape: Boolean(blendshapeGaze),
          gazeScore: sustainedAway ? Math.min(gazeScore, 0.3) : gazeScore,
          thresholds,
        })
      } else if (sustainedAway !== (runtime.status === 'away')) {
        publish(sustainedAway ? 'away' : 'focused', {
          face: true,
          faceCount: 1,
          gazeX,
          gazeY,
          irisX: irises.x,
          irisY: irises.y,
          yaw,
          openness,
          blinking,
          blendshape: Boolean(blendshapeGaze),
          gazeScore,
          thresholds,
        })
      }
    }

    // Restart the sampling loop against an already-loaded model. Without this
    // the tracker went silent for good after one camera off/on cycle.
    const startLoop = () => {
      if (runtime.timer) clearInterval(runtime.timer)
      runtime.timer = setInterval(tick, GAZE_TUNING.intervalMs)
    }

    if (runtime.landmarker) {
      runtime.status = 'focused'
      setStatus('focused')
      startLoop()
      return () => {
        disposed = true
        if (runtime.timer) {
          clearInterval(runtime.timer)
          runtime.timer = null
        }
      }
    }

    setError('')
    setStatus('loading')

    ;(async () => {
      try {
        const { FilesetResolver, FaceLandmarker } = await import('@mediapipe/tasks-vision')
        const vision = await FilesetResolver.forVisionTasks(WASM_ROOT)
        const options = (delegate) => ({
          baseOptions: { modelAssetPath: MODEL_URL, delegate },
          runningMode: 'VIDEO',
          numFaces: 2,
          outputFaceBlendshapes: true,
          outputFacialTransformationMatrixes: true,
        })
        let landmarker
        try {
          landmarker = await FaceLandmarker.createFromOptions(vision, options('GPU'))
        } catch {
          // Machines without a usable WebGL2 context (some laptops, remote
          // desktops, the desktop shell's first run) only work on CPU.
          landmarker = await FaceLandmarker.createFromOptions(vision, options('CPU'))
        }
        if (disposed) {
          landmarker.close?.()
          return
        }
        runtime.landmarker = landmarker
        runtime.status = 'focused'
        setStatus('focused')
        startLoop()
      } catch {
        if (disposed) return
        runtime.status = 'unavailable'
        setStatus('unavailable')
        setError('Eye tracking could not start. The face model could not be loaded.')
      }
    })()

    return () => {
      disposed = true
      if (runtime.timer) {
        clearInterval(runtime.timer)
        runtime.timer = null
      }
    }
  }, [enabled, videoRef, publish])

  useEffect(() => {
    const runtime = runtimeRef.current
    return () => {
      if (runtime.timer) clearInterval(runtime.timer)
      runtime.landmarker?.close?.()
      runtime.landmarker = null
    }
  }, [])

  return {
    status,
    metrics,
    metricsRef,
    error,
    calibration,
    applyCalibration,
    resetCalibration,
    defaults: DEFAULT_CALIBRATION,
  }
}
