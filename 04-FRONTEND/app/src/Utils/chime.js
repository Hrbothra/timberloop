/**
 * Play a gentle two-note completion chime using the Web Audio API.
 * Safe no-op in headless/test environments without AudioContext.
 */
export function playCompletionChime() {
  if (typeof window === 'undefined') return
  const Ctx = window.AudioContext || window.webkitAudioContext
  if (!Ctx) return
  try {
    const ctx = new Ctx()
    const now = ctx.currentTime
    const notes = [523.25, 659.25] // C5 -> E5 warm interval

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, now + idx * 0.16)

      gain.gain.setValueAtTime(0.0001, now + idx * 0.16)
      gain.gain.exponentialRampToValueAtTime(0.14, now + idx * 0.16 + 0.03)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.16 + 0.65)

      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + idx * 0.16)
      osc.stop(now + idx * 0.16 + 0.7)
    })

    window.setTimeout(() => {
      ctx.close().catch(() => {})
    }, 1200)
  } catch {
    /* audio blocked by autoplay policy or unsupported */
  }
}
