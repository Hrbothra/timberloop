/**
 * Per-user gaze calibration.
 *
 * Neutral eye-look values and comfortable head yaw differ between people,
 * cameras and seating positions. A guided calibration stores the neutral point
 * plus how far the eyes travel when looking at the edges of the screen, so the
 * away-test can scale to the individual instead of using one fixed number.
 */
const STORAGE_KEY = 'ff-gaze-calibration'

export const DEFAULT_CALIBRATION = Object.freeze({
  centerX: 0,
  centerY: 0,
  yaw: 0,
  spanX: 0.32,
  spanY: 0.26,
  /** Fraction of the calibrated span that counts as "away". Lower = stricter. */
  sensitivity: 0.7,
  calibratedAt: null,
})

const isFiniteNumber = (value) => typeof value === 'number' && Number.isFinite(value)

export function loadGazeCalibration() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return { ...DEFAULT_CALIBRATION }
    const parsed = JSON.parse(raw)
    const next = { ...DEFAULT_CALIBRATION }
    for (const key of ['centerX', 'centerY', 'yaw', 'spanX', 'spanY', 'sensitivity']) {
      if (isFiniteNumber(parsed?.[key])) next[key] = parsed[key]
    }
    next.spanX = Math.max(0.18, Math.min(1, next.spanX))
    next.spanY = Math.max(0.16, Math.min(1, next.spanY))
    next.sensitivity = Math.max(0.35, Math.min(1, next.sensitivity))
    next.calibratedAt = isFiniteNumber(parsed?.calibratedAt) ? parsed.calibratedAt : null
    return next
  } catch {
    return { ...DEFAULT_CALIBRATION }
  }
}

export function saveGazeCalibration(calibration) {
  const next = { ...DEFAULT_CALIBRATION, ...calibration }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
  } catch {
    /* private mode / quota — calibration still applies for this page */
  }
  return next
}

export function clearGazeCalibration() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    /* ignore */
  }
  return { ...DEFAULT_CALIBRATION }
}

/** Thresholds derived from the stored calibration. */
export function gazeThresholds(calibration) {
  const cal = calibration || DEFAULT_CALIBRATION
  return {
    x: Math.max(0.16, cal.spanX * cal.sensitivity),
    y: Math.max(0.14, cal.spanY * cal.sensitivity),
  }
}
