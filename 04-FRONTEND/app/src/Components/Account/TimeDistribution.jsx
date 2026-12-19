/**
 * TimeDistribution.jsx — What hours of day you focus (morning/afternoon/evening/night).
 *
 * Buckets completed sessions into four parts of day and shows proportional bars.
 * Pure client-side from statsStore.
 *
 * // ui-ux-pro-max skill: distribution / stacked display, §DataDisplay
 */
import { useMemo } from 'react'

const SLOTS = [
  { id: 'morning', label: 'Morning', range: '5am – 12pm', color: 'bg-accent-400' },
  { id: 'afternoon', label: 'Afternoon', range: '12pm – 5pm', color: 'bg-brand-500' },
  { id: 'evening', label: 'Evening', range: '5pm – 9pm', color: 'bg-accent-600' },
  { id: 'night', label: 'Night', range: '9pm – 5am', color: 'bg-deep-700' },
]

function buildDistribution(sessions) {
  const counts = { morning: 0, afternoon: 0, evening: 0, night: 0 }
  for (const s of sessions) {
    if (s.outcome !== 'completed') continue
    const h = new Date(s.startedAt).getHours()
    if (h >= 5 && h < 12) counts.morning++
    else if (h >= 12 && h < 17) counts.afternoon++
    else if (h >= 17 && h < 21) counts.evening++
    else counts.night++
  }
  return counts
}

export default function TimeDistribution({ sessions, className = '' }) {
  const counts = useMemo(() => buildDistribution(sessions), [sessions])
  const total = useMemo(
    () => SLOTS.reduce((sum, s) => sum + counts[s.id], 0),
    [counts]
  )

  return (
    <div className={`${className} panel panel--padded`}>
      <p className="text-sm font-semibold text-ink">When you focus</p>
      <p className="text-xs text-muted mt-1">
        {total > 0
          ? `${total} completed sessions by time of day`
          : 'No sessions recorded yet.'}
      </p>

      <div className="mt-4 space-y-3">
        {SLOTS.map((s) => {
          const count = counts[s.id]
          const pct = total > 0 ? Math.round((count / total) * 100) : 0
          return (
            <div key={s.id}>
              <div className="mb-1 flex items-center justify-between text-sm">
                <span className="font-medium text-ink">{s.label}</span>
                <span className="text-xs text-muted">
                  {count} · {pct}%
                </span>
              </div>
              <div className="progress" role="img" aria-label={`${s.label}: ${count} sessions (${pct}%)`}>
                <div
                  className={`progress__fill ${s.color}`}
                  style={{ width: `${pct}%` }}
                />
              </div>
            </div>
          )
        })}
      </div>

      <p className="mt-3 text-xs text-muted" aria-live="polite">
        {total > 0 ? 'Your most productive window is ' : ''}
        {total > 0
          ? SLOTS.reduce((best, s) => (counts[s.id] > counts[best.id] ? s : best), SLOTS[0]).label.toLowerCase() + '.'
          : ''}
      </p>
    </div>
  )
}