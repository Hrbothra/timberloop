/**
 * OnboardingTour — a short, skippable, keyboard-accessible first-run tour of
 * the dashboard. Targets are marked with `data-tour` attributes, so the copy
 * stays decoupled from the layout.
 *
 * Completion is stored locally (`ff-tour-seen-v1`); the dashboard also offers
 * a replay action.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

export const TOUR_SEEN_KEY = 'ff-tour-seen-v1'

const STEPS = [
  {
    target: '[data-tour="duration"]',
    title: 'Pick a session length',
    body: 'This is how long your tree grows. Start with 25 minutes — short enough to begin, long enough to settle in.',
  },
  {
    target: '[data-tour="begin"]',
    title: 'Plant the seed',
    body: 'Start when you are ready. The timer is wall-clock accurate, so switching tabs will not make it drift.',
  },
  {
    target: '[data-tour="forest"]',
    title: 'Watch your forest grow',
    body: 'Every finished session plants a tree. Ending early costs the tree, never the focus time you already logged.',
  },
]

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max)
}

export default function OnboardingTour({ open, onClose }) {
  const [index, setIndex] = useState(0)
  const [rect, setRect] = useState(null)
  const nextRef = useRef(null)
  const dialogRef = useRef(null)

  const step = STEPS[index]
  const isLast = index === STEPS.length - 1
  const total = STEPS.length

  const finish = useCallback(() => {
    try {
      localStorage.setItem(TOUR_SEEN_KEY, '1')
    } catch {
      /* storage may be unavailable in private mode — never block the UI */
    }
    onClose?.()
  }, [onClose])

  // Measure the highlighted element; this also re-runs on scroll/resize.
  useEffect(() => {
    if (!open) return undefined
    const measure = () => {
      const el = document.querySelector(step.target)
      if (!el) {
        setRect(null)
        return
      }
      el.scrollIntoView({ block: 'center', behavior: 'smooth' })
      const r = el.getBoundingClientRect()
      setRect({ left: r.left, top: r.top, width: r.width, height: r.height })
    }
    measure()
    const raf = requestAnimationFrame(measure)
    window.addEventListener('resize', measure)
    window.addEventListener('scroll', measure, true)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', measure)
      window.removeEventListener('scroll', measure, true)
    }
  }, [open, step.target])

  useEffect(() => {
    if (open) setIndex(0)
  }, [open])

  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        finish()
      }
      if (e.key === 'Tab') {
        const focusables = dialogRef.current?.querySelectorAll('button')
        if (!focusables?.length) return
        const first = focusables[0]
        const last = focusables[focusables.length - 1]
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault()
          last.focus()
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault()
          first.focus()
        }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, finish])

  useEffect(() => {
    if (open && rect) nextRef.current?.focus({ preventScroll: true })
  }, [open, index, rect])

  const tooltipStyle = useMemo(() => {
    if (typeof window === 'undefined') return { left: 24, top: 120 }
    const width = Math.min(340, window.innerWidth - 32)
    if (!rect) {
      return { left: (window.innerWidth - width) / 2, top: Math.max(80, window.innerHeight * 0.25), width }
    }
    const left = clamp(rect.left + rect.width / 2 - width / 2, 16, window.innerWidth - width - 16)
    const below = rect.top + rect.height + 18
    const fitsBelow = below + 210 < window.innerHeight
    return {
      left,
      top: fitsBelow ? below : Math.max(16, rect.top - 208),
      width,
    }
  }, [rect])

  if (!open) return null

  return (
    <div className="fixed inset-0 z-[70]" aria-hidden={false}>
      {rect ? (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed rounded-[22px] border border-white/50 transition-all duration-300 ease-out"
          style={{
            left: rect.left - 8,
            top: rect.top - 8,
            width: rect.width + 16,
            height: rect.height + 16,
            boxShadow: '0 0 0 9999px rgba(8, 16, 11, 0.62)',
          }}
        />
      ) : (
        <div aria-hidden="true" className="fixed inset-0 bg-[rgba(8,16,11,0.62)]" />
      )}

      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="tour-title"
        className="fixed rounded-2xl border border-line bg-surface p-5 shadow-pop"
        style={tooltipStyle}
      >
        <div className="flex items-center gap-2">
          <span className="grid h-7 w-7 place-items-center rounded-full bg-primary-600 text-[11px] font-bold text-white">
            {index + 1}
          </span>
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
            Step {index + 1} of {total}
          </p>
          <button
            type="button"
            onClick={finish}
            className="ml-auto inline-flex min-h-11 items-center rounded-md px-2 py-1 text-xs text-muted transition-colors hover:bg-surface2 hover:text-ink"
          >
            Skip
          </button>
        </div>

        <h2 id="tour-title" className="mt-3 font-display text-xl font-semibold text-ink">
          {step.title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-muted">{step.body}</p>

        <div className="mt-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5" aria-hidden="true">
            {STEPS.map((_, i) => (
              <span
                key={i}
                className={`h-1.5 rounded-full transition-all ${
                  i === index ? 'w-5 bg-primary-600' : 'w-1.5 bg-line'
                }`}
              />
            ))}
          </div>
          <div className="flex items-center gap-2">
            {index > 0 && (
              <button type="button" onClick={() => setIndex((i) => i - 1)} className="btn btn--ghost btn--sm">
                Back
              </button>
            )}
            <button
              ref={nextRef}
              type="button"
              onClick={() => (isLast ? finish() : setIndex((i) => i + 1))}
              className="btn btn--primary btn--sm"
            >
              {isLast ? 'Start focusing' : 'Next'}
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
