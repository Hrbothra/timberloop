/**
 * perf.js — device capability detection + adaptive quality.
 *
 * Low-end phones, old laptops and battery-saver tabs all share the same
 * problem: expensive effects (backdrop blur, large shadows, high DPR, HDR
 * environments) dominate frame time. Rather than dropping features globally,
 * we classify the device once and let CSS/3D read the tier.
 *
 * Tiers:
 *   low    — 1 CSS pixel per device pixel, no shadows/blur, static scenery
 *   medium — reduced DPR, small shadow maps, light effects
 *   high   — full quality
 *
 * Detection never throws: missing APIs simply score as "unknown".
 */

const TIER_KEY = 'ff-perf-tier'
let cachedTier = null

function readMemory() {
  // deviceMemory is Chromium-only; absent elsewhere.
  const mem = typeof navigator !== 'undefined' ? Number(navigator.deviceMemory) : NaN
  return Number.isFinite(mem) && mem > 0 ? mem : null
}

function readCores() {
  const cores = typeof navigator !== 'undefined' ? Number(navigator.hardwareConcurrency) : NaN
  return Number.isFinite(cores) && cores > 0 ? cores : null
}

function prefersReducedMotion() {
  try {
    return typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  } catch {
    return false
  }
}

/**
 * Classify the current device.
 * @returns {'low' | 'medium' | 'high'}
 */
export function detectPerfTier() {
  if (cachedTier) return cachedTier
  if (typeof window === 'undefined' || typeof navigator === 'undefined') {
    cachedTier = 'medium'
    return cachedTier
  }

  // Explicit user override wins (Settings → performance).
  try {
    const saved = window.localStorage?.getItem(TIER_KEY)
    if (saved === 'low' || saved === 'medium' || saved === 'high') {
      cachedTier = saved
      return cachedTier
    }
  } catch {
    /* private mode — detection still works */
  }

  const cores = readCores()
  const memory = readMemory()
  const reduced = prefersReducedMotion()
  const saveData = navigator.connection?.saveData === true
  const slowNetwork = ['slow-2g', '2g'].includes(navigator.connection?.effectiveType)

  let score = 0
  if (cores !== null && cores <= 2) score += 3
  else if (cores !== null && cores <= 4) score += 1
  if (memory !== null && memory <= 2) score += 3
  else if (memory !== null && memory <= 4) score += 1
  if (reduced) score += 2
  if (saveData) score += 2
  if (slowNetwork) score += 2

  cachedTier = score >= 4 ? 'low' : score >= 2 ? 'medium' : 'high'
  return cachedTier
}

/** Persist an explicit quality choice (used by Settings). */
export function setPerfTier(tier) {
  if (!['low', 'medium', 'high'].includes(tier)) return false
  cachedTier = tier
  try {
    window.localStorage?.setItem(TIER_KEY, tier)
  } catch {
    /* ignore quota/private-mode errors */
  }
  applyPerfTier()
  return true
}

/**
 * Expose the tier to CSS (`html[data-perf="low"]`) so expensive effects can be
 * switched off without any JS re-render cost.
 * @param {Document} [doc]
 * @returns {'low' | 'medium' | 'high'}
 */
export function applyPerfTier(doc = typeof document !== 'undefined' ? document : null) {
  const tier = detectPerfTier()
  if (doc?.documentElement) {
    doc.documentElement.dataset.perf = tier
    doc.documentElement.style.setProperty(
      '--perf-shadow-scale',
      tier === 'low' ? '0.45' : tier === 'medium' ? '0.75' : '1',
    )
  }
  return tier
}

/**
 * Watch real frame times and downgrade once if the device cannot hold a
 * usable frame rate. Runs at most ~90 frames, then stops for good.
 * @param {(tier: 'low' | 'medium' | 'high') => void} [onChange]
 * @returns {() => void} cancel function
 */
export function watchFrameRate(onChange) {
  if (typeof window === 'undefined' || typeof window.requestAnimationFrame !== 'function') {
    return () => {}
  }
  const startTier = detectPerfTier()
  if (startTier === 'low') return () => {}

  let frames = 0
  let total = 0
  const nowMs = () => globalThis.performance?.now?.() ?? Date.now()
  let last = nowMs()
  let raf = 0
  let stopped = false

  const tick = (now) => {
    if (stopped) return
    const delta = (Number.isFinite(now) ? now : nowMs()) - last
    last = Number.isFinite(now) ? now : nowMs()
    // Ignore tab-switch gaps and the first frame.
    if (frames > 0 && delta > 0 && delta < 500) {
      total += delta
      frames += 1
    } else {
      frames += 1
    }
    if (frames >= 90) {
      const avg = total / Math.max(1, frames - 1)
      if (avg > 26) {
        // Below ~38fps: drop one tier.
        const next = startTier === 'high' ? 'medium' : 'low'
        cachedTier = next
        applyPerfTier()
        onChange?.(next)
      }
      stopped = true
      return
    }
    raf = window.requestAnimationFrame(tick)
  }
  raf = window.requestAnimationFrame(tick)

  return () => {
    stopped = true
    if (raf) window.cancelAnimationFrame(raf)
  }
}
