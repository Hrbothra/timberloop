/**
 * ActivityHeatmap.jsx — GitHub-style contribution grid of focus sessions.
 *
 * Renders the last ~20 weeks of days, colored by number of completed
 * sessions. Pure client-side from statsStore; no fabricated data.
 *
 * // ui-ux-pro-max skill: data density / calendar heatmap, §DataDisplay
 */
import { useMemo } from 'react'

const WEEKS = 20
const CELL = 13
const GAP = 3
const MONTH_LABEL_GAP = 16
const WIDTH = WEEKS * (CELL + GAP) + GAP
const HEIGHT = 7 * (CELL + GAP) + GAP + MONTH_LABEL_GAP

/** Intensity → brand color ramp (light to dark). */
const LEVEL_COLORS = [
  'fill-line2',        // 0
  'fill-brand-100',    // 1
  'fill-brand-200',    // 2
  'fill-brand-400',    // 3
  'fill-brand-600',    // 4
  'fill-brand-900',    // 5+
]

const pad2 = (n) => String(n).padStart(2, '0')
/** Local-time YYYY-MM-DD key. Using getMonth() raw (0-based) produced
 *  unreadable/impossible dates like "2026-4-31" in the cell tooltips. */
const dayKeyOf = (d) => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`

/** Build a map of dayKey -> completed-session count. */
function buildCounts(sessions) {
  const counts = {}
  for (const s of sessions) {
    if (s.outcome !== 'completed') continue
    const key = dayKeyOf(new Date(s.startedAt))
    counts[key] = (counts[key] || 0) + 1
  }
  return counts
}

/** Full week grid, anchored so the latest week ends today.
 * Returns { grid, startDate } so the axis labels can be drawn from the same
 * anchor the cells use (otherwise labels drift from the columns). */
function buildGrid(counts) {
  const today = new Date()

  // Start 20 weeks ago, aligned to Sunday.
  const start = new Date(today)
  start.setDate(start.getDate() - WEEKS * 7)
  start.setHours(0, 0, 0, 0)
  while (start.getDay() !== 0) start.setDate(start.getDate() - 1)

  const grid = []
  const cursor = new Date(start)
  for (let w = 0; w < WEEKS; w++) {
    const week = []
    for (let d = 0; d < 7; d++) {
      const key = dayKeyOf(cursor)
      week.push({ key, count: counts[key] || 0 })
      cursor.setDate(cursor.getDate() + 1)
    }
    grid.push(week)
  }
  return { grid, startDate: new Date(start) }
}

export default function ActivityHeatmap({ sessions, className = '' }) {
  const { grid, startDate, total, daysActive } = useMemo(() => {
    const counts = buildCounts(sessions)
    const { grid: g, startDate: start } = buildGrid(counts)
    const totalActive = Object.keys(counts).length
    const totalSessions = Object.values(counts).reduce((a, b) => a + b, 0)
    return { grid: g, startDate: start, total: totalSessions, daysActive: totalActive }
  }, [sessions])

  // Best day for the legend max.
  const max = useMemo(() => {
    let m = 1
    for (const week of grid) for (const d of week) m = Math.max(m, d.count)
    return m
  }, [grid])

  // Month labels along the horizontal axis, anchored to the same start date
  // the cells use — drawn from the first day of each month that falls inside
  // the grid, so the label always sits under its own column.
  const monthLabels = useMemo(() => {
    const labels = []
    let seenMonth = null
    const cursor = new Date(startDate)
    for (let w = 0; w < WEEKS; w++) {
      for (let d = 0; d < 7; d++) {
        const month = `${cursor.getFullYear()}-${pad2(cursor.getMonth() + 1)}`
        if (month !== seenMonth) {
          seenMonth = month
          labels.push({
            month,
            x: Math.round(w * (CELL + GAP) + GAP),
            label: cursor.toLocaleDateString(undefined, { month: 'short' }),
          })
        }
        cursor.setDate(cursor.getDate() + 1)
      }
    }
    return labels
  }, [startDate])

  const labelFor = (count) =>
    count === 0 ? 'No sessions' : `${count} session${count > 1 ? 's' : ''}`

  return (
    <div className={`${className} panel panel--padded`}>
      <div className="mb-4 flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold text-ink">Last {WEEKS} weeks</p>
          <p className="text-xs text-muted">
            {total} session{total !== 1 ? 's' : ''} · {daysActive} active day{daysActive !== 1 ? 's' : ''}
          </p>
        </div>
      </div>

      <svg
        width={WIDTH}
        height={HEIGHT}
        className="block h-auto max-w-full"
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        role="img"
        aria-label={`Activity heatmap: ${total} focus sessions across ${WEEKS} weeks. Columns are weeks, rows are Sunday through Saturday.`}
      >
        {grid.map((week, w) => {
          const x = Math.round(w * (CELL + GAP) + GAP)
          return week.map((day, d) => {
            const y = Math.round(d * (CELL + GAP) + GAP)
            const level = Math.min(5, Math.floor((day.count / Math.max(1, max)) * 6))
            return (
              <rect
                key={`${w}-${d}`}
                x={x}
                y={y}
                width={CELL}
                height={CELL}
                rx={3}
                className={LEVEL_COLORS[level]}
              >
                <title>{`${day.key} — ${labelFor(day.count)}`}</title>
              </rect>
            )
          })
        })}
        {/* Month axis labels — same anchor as the cells above. */}
        {monthLabels.map((m) => (
          <text
            key={m.month}
            x={m.x}
            y={HEIGHT - MONTH_LABEL_GAP + 11}
            className="fill-muted text-[10px]"
            textAnchor="middle"
          >
            {m.label}
          </text>
        ))}
      </svg>

      <div className="mt-3 flex items-center gap-1 text-xs text-faint">
        <span className="mr-1">Less</span>
        {LEVEL_COLORS.map((c, i) => (
          <span key={i} className={`h-3 w-3 rounded-sm2 ${c}`} aria-hidden="true" />
        ))}
        <span className="ml-1">More</span>
      </div>
    </div>
  )
}
