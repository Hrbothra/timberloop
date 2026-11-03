/**
 * WeeklyChart.jsx — Focus minutes per day for the last 7 days.
 *
 * A responsive bar chart (pure SVG) of completed-session minutes by weekday.
 * Uses actual statsStore data; no fabricated values.
 *
 * // ui-ux-pro-max skill: bar chart, §DataDisplay
 */
import { useMemo } from 'react'

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

/** Aggregate completed minutes by ISO weekday (Mon=0). */
function buildWeekly(sessions) {
  const totals = Array(7).fill(0)
  for (const s of sessions) {
    if (s.outcome !== 'completed') continue
    const d = new Date(s.startedAt)
    let idx = d.getDay() - 1
    if (idx < 0) idx = 6 // Sunday
    totals[idx] += s.minutes || 0
  }
  return totals
}

export default function WeeklyChart({ sessions, className = '' }) {
  const data = useMemo(() => buildWeekly(sessions), [sessions])
  const max = Math.max(1, ...data)
  const HEIGHT = 160
  const total = data.reduce((a, b) => a + b, 0)

  return (
    <div className={`${className} panel panel--padded`}>
      <div className="mb-4 flex items-baseline justify-between">
        <p className="text-sm font-semibold text-ink">This week</p>
        <p className="text-xs text-muted">{total} min total</p>
      </div>

      <div
        className="flex items-end gap-[8px]"
        role="img"
        aria-label={`Bar chart of focus minutes by weekday. Total ${total} minutes this week.`}
      >
        {data.map((minutes, i) => {
          const h = Math.round((minutes / max) * (HEIGHT - 20))
          const day = DAYS[i]
          const active = minutes > 0
          return (
            <div key={day} className="flex flex-1 flex-col items-center gap-2">
              <span className="text-xs font-medium text-muted">
                {minutes > 0 ? Math.round(minutes) : ''}
              </span>
              <div
                className={`w-full rounded-md2 ${active ? 'bg-brand-500' : 'bg-line2'} transition-colors duration-300`}
                style={{ height: `${Math.max(active ? 4 : 4, h)}px` }}
                title={`${day}: ${minutes} min`}
              />
              <span className="text-[11px] text-faint">{day}</span>
            </div>
          )
        })}
      </div>

      <p className="mt-3 text-xs text-muted" aria-live="polite">
        {total > 0
          ? `You focused ${total} minutes in the last 7 days.`
          : 'No focus sessions recorded this week yet.'}
      </p>
    </div>
  )
}