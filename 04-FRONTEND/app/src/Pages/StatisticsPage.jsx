/**
 * StatisticsPage.jsx — Personal focus statistics.
 *
 * Everything shown is honest, live data from useStatsStore and
 * useForestStore. No fabricated numbers, no misleading charts — where a few
 * sessions would make a chart dishonest, we show plain numbers instead.
 */

import React from 'react'
import { Link } from 'react-router-dom'
import { useForestStore } from '../State/forestStore.js'
import { useStatsStore } from '../State/statsStore.js'
import { formatDuration } from '../Utils/time.js'

function formatDateRow(iso) {
  const d = new Date(iso)
  const day = d.toLocaleDateString(undefined, { weekday: 'short' })
  const time = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })
  return `${day} · ${time}`
}

/* Monday-start current week, local time. */
function startOfWeek(now) {
  const d = new Date(now)
  const day = d.getDay() // 0 = Sunday
  const diff = day === 0 ? 6 : day - 1
  d.setHours(0, 0, 0, 0)
  d.setDate(d.getDate() - diff)
  return d.getTime()
}

export default function StatisticsPage() {
  const sessions = useStatsStore((s) => s.sessions)
  const failures = useStatsStore((s) => s.failures)
  const trees = useForestStore((s) => s.trees)

  const hasAnyActivity = sessions.length > 0 || failures.length > 0

  /* Empty state — the warm explanation before there's any real data. */
  if (!hasAnyActivity) {
    return (
      <main className="page--narrow">
        <header>
          <p className="eyebrow">Progress</p>
          <h1 className="mt-2 font-display text-3xl font-bold text-ink sm:text-4xl">
            Statistics
          </h1>
        </header>
        <div className="empty-state mt-10">
          <span className="grid h-14 w-14 place-items-center rounded-2xl border border-line bg-surface text-brand-600 shadow-card">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M4 18L9 11l4 4 7-9" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              <path d="M17 6h3v3" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          <p className="font-semibold text-ink">No data yet</p>
          <p className="max-w-sm text-sm text-muted">
            Complete your first focus session to see your statistics.
          </p>
          <Link to="/session" className="btn btn--primary mt-2">
            Start a session
          </Link>
        </div>
        <footer className="mt-10 text-center text-xs text-faint">
          Statistics reflect only sessions completed in this app.
        </footer>
      </main>
    )
  }

  /* ── Computed, real stats ── */
  const completedCount = sessions.length
  const totalMinutes = sessions.reduce((sum, s) => sum + (s.minutes || 0), 0)
  const bestMinutes = sessions.reduce((best, s) => Math.max(best, s.minutes || 0), 0)

  const weekStart = startOfWeek(new Date())
  const weekMinutes = sessions.reduce(
    (sum, s) => (new Date(s.startedAt).getTime() >= weekStart ? sum + (s.minutes || 0) : sum),
    0
  )

  const allRecords = [...sessions, ...failures]
  const recent = allRecords
    .slice()
    .sort((a, b) => b.startedAt.localeCompare(a.startedAt))
    .slice(0, 6)

  const stats = [
    { label: 'Completed sessions', value: String(completedCount) },
    { label: 'Total focus time', value: formatDuration(totalMinutes) },
    { label: 'Trees grown', value: String(trees.length) },
    { label: 'Best session', value: formatDuration(bestMinutes) },
  ]

  return (
    <main className="page">
      <header className="max-w-2xl">
        <p className="eyebrow">Progress</p>
        <h1 className="mt-2 font-display text-3xl font-bold text-ink sm:text-4xl">
          Statistics
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted sm:text-[15px]">
          A plain look at the focus work you have actually completed.
        </p>
      </header>

      {/* ── Stat band ── */}
      <section
        aria-label="Summary statistics"
        className="mt-8 rounded-lg2 border border-line bg-surface"
      >
        <div className="flex flex-wrap items-stretch divide-x divide-line">
          {stats.map((stat) => (
            <div
              key={stat.label}
              className="min-w-0 flex-1 basis-1/2 px-4 py-4 sm:px-6"
            >
              <p className="stat-value">{stat.value}</p>
              <p className="stat-label mt-1">{stat.label}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ── Recent sessions ── */}
      <section aria-label="Recent sessions" className="mt-10">
        <h2 className="font-display text-lg font-bold text-ink">Recent sessions</h2>
        <div className="mt-4 rounded-lg2 border border-line bg-surface px-5 py-2">
          {recent.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">
              No sessions yet.
            </p>
          ) : (
            <ul>
              {recent.map((s, i) => {
                const completed = s.outcome === 'completed'
                return (
                  <li
                    key={s.id || i}
                    className={`flex items-center justify-between gap-4 py-3 ${i < recent.length - 1 ? 'border-b border-line' : ''}`}
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        aria-hidden="true"
                        className={`h-2.5 w-2.5 shrink-0 rounded-full ${completed ? 'bg-brand-600' : 'bg-danger'}`}
                      />
                      <div className="min-w-0">
                        <p className="text-sm font-semibold capitalize text-ink">
                          {completed ? 'Completed' : 'Failed'}
                        </p>
                        <p className="truncate text-xs text-faint">
                          {formatDateRow(s.startedAt)}
                        </p>
                      </div>
                    </div>
                    <p className="shrink-0 text-sm font-semibold text-ink">
                      {formatDuration(s.minutes)}
                    </p>
                  </li>
                )
              })}
            </ul>
          )}
        </div>
      </section>

      {/* ── This week — plain numbers, no misleading chart ── */}
      <section aria-label="This week" className="mt-8">
        <div className="flex items-center justify-between rounded-lg2 border border-line bg-surface2 px-5 py-4">
          <p className="text-sm font-semibold text-ink">This week</p>
          <p className="text-sm font-semibold text-brand-600">
            {formatDuration(weekMinutes)}
          </p>
        </div>
      </section>

      {/* ── CTA ── */}
      <div className="mt-8">
        <Link to="/session" className="btn btn--primary">
          Start another session
        </Link>
      </div>

      <footer className="hairline mt-10 pt-6 text-center text-xs text-faint">
        Statistics reflect only sessions completed in this app.
      </footer>
    </main>
  )
}
