/**
 * SessionTimeline.jsx — Recent session history with outcome status.
 *
 * Lists the latest sessions with completion status, duration, and tree
 * outcome. Data from statsStore.sessions. No fabricated entries.
 *
 * // ui-ux-pro-max skill: timeline / list pattern, §DataDisplay
 */
import { useMemo } from 'react'
import { formatDate, DATE_MEDIUM } from '../../Utils/time.js'

const OUTCOME = {
  completed: { label: 'Completed', className: 'badge--online' },
  failed: { label: 'Left early', className: 'badge--offline' },
  partial: { label: 'Partial', className: 'badge--accent' },
}

function buildTimeline(sessions) {
  return sessions
    .slice()
    .sort((a, b) => new Date(b.startedAt) - new Date(a.startedAt))
    .slice(0, 8)
}

export default function SessionTimeline({ sessions, className = '' }) {
  const recent = useMemo(() => buildTimeline(sessions), [sessions])

  return (
    <section aria-label="Session history" className={className}>
      <h2 className="eyebrow mb-4">Recent sessions</h2>

      {recent.length === 0 ? (
        <div className="empty-state">
          <div className="empty-state__icon" aria-hidden="true">
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="12" cy="12" r="10" />
              <path d="M12 6v6l4 2" />
            </svg>
          </div>
          <p className="empty-state__title">No sessions yet</p>
          <p className="empty-state__body">
            Start a focus session to begin building your record. Each completed
            session plants a tree and adds to your history here.
          </p>
        </div>
      ) : (
        <div className="panel panel--padded divide-y divide-line">
          {recent.map((s) => {
            const oc = OUTCOME[s.outcome] || OUTCOME.failed
            return (
              <div key={s.id} className="py-3 first:pt-0 last:pb-0">
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    {oc.className === 'badge--online' ? (
                      <svg className="shrink-0 text-success" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d="M12 3c-4 3.2-6 7-6 10a6 6 0 0 0 12 0c0-2.4-1.3-4.9-3.4-6.8" />
                      </svg>
                    ) : (
                      <svg className="shrink-0 text-muted" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <circle cx="12" cy="12" r="10" />
                        <path d="M9 9l6 6M15 9l-6 6" />
                      </svg>
                    )}
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-ink truncate">
                        {s.durationMinutes || s.minutes}m focus session
                      </p>
                      <p className="text-xs text-muted">
                        {formatDate(s.startedAt, DATE_MEDIUM)}
                      </p>
                    </div>
                  </div>
                  <span className={`badge ${oc.className}`}>{oc.label}</span>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}