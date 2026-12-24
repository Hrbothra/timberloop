/**
 * DashboardPage — the user's personal productivity base.
 *
 * Redesigned hierarchy: one clear next action (start a focus session with a
 * chosen length), the forest progress that gives it meaning, then the
 * supporting record. All data comes from the same stores as before; only the
 * composition and presentation changed.
 */
import { Link, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import TreeArt from '../Components/TreeArt.jsx'
import { useForestStore, SPECIES_CATALOG } from '../State/forestStore.js'
import { useShopStore } from '../State/shopStore.js'
import { useStatsStore } from '../State/statsStore.js'
import { useSessionStore } from '../State/sessionStore.js'
import { useUserStore } from '../State/userStore.js'
import { formatDuration, formatDate, formatClock, DATE_MEDIUM } from '../Utils/time.js'
import { useAchievementsStore, ACHIEVEMENT_DEFS, levelFromXp } from '../State/achievementsStore.js'

const QUICK_DURATIONS = [15, 25, 45, 60]

function getGreeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

function StatCard({ label, value, detail, tone = 'ink' }) {
  const toneClass =
    tone === 'brand' ? 'text-brand-700 dark:text-brand-300' : tone === 'accent' ? 'text-accent-600' : 'text-ink'
  return (
    <div className="panel flex min-h-[108px] flex-col justify-between p-4">
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-faint">{label}</p>
      <div className="mt-2">
        <p className={`font-display text-[1.75rem] font-semibold leading-none tracking-[-0.01em] ${toneClass}`}>
          {value}
        </p>
        {detail && <p className="mt-1.5 text-xs text-muted">{detail}</p>}
      </div>
    </div>
  )
}

export default function DashboardPage() {
  const navigate = useNavigate()
  const trees = useForestStore((s) => s.trees)
  const wither = useForestStore((s) => s.wither)
  const ownedSpecies = useShopStore((s) => s.ownedSpecies)
  const xp = useShopStore((s) => s.xp)
  const sessions = useStatsStore((s) => s.sessions)
  const durationMinutes = useSessionStore((s) => s.durationMinutes)
  const setDuration = useSessionStore((s) => s.setDuration)
  const sessionStatus = useSessionStore((s) => s.status)
  const secondsRemaining = useSessionStore((s) => s.secondsRemaining)
  const sessionActive = sessionStatus === 'running' || sessionStatus === 'paused'
  const displayName = useUserStore((s) => s.displayName)
  const unlocked = useAchievementsStore((s) => s.unlocked)
  const [showStatsModal, setShowStatsModal] = useState(false)
  const [selectedMilestone, setSelectedMilestone] = useState(null)

  const totalMinutes = trees.reduce((sum, t) => sum + (t.focusMinutes || 0), 0)
  const previewTrees = trees.slice(-6).reverse()
  const recentSessions = sessions.slice(0, 5)
  const completedCount = sessions.length
  const level = levelFromXp(xp)
  const firstName = (displayName || '').trim().split(/\s+/)[0]

  // Consecutive calendar days with at least one completed session.
  const streak = sessions.length
    ? (() => {
        const days = [...new Set(sessions.map((s) => s.startedAt.slice(0, 10)))].sort().reverse()
        if (days.length === 0) return 0
        const today = new Date().toISOString().slice(0, 10)
        const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10)
        if (days[0] !== today && days[0] !== yesterday) return 0
        let s = 1
        for (let i = 1; i < days.length; i++) {
          if (Math.round((new Date(days[i - 1]) - new Date(days[i])) / 86400000) === 1) s++
          else break
        }
        return s
      })()
    : 0

  // The most mature tree, used as the hero specimen.
  const stageOrder = { sapling: 0, bush: 1, shrub: 2, small: 3, mature: 4 }
  const displayTree = trees.reduce(
    (prev, current) => (stageOrder[current.stage] > stageOrder[prev.stage] ? current : prev),
    trees[0] || { speciesId: SPECIES_CATALOG[0].id, stage: 'sapling', focusMinutes: 0 }
  )
  const unlockedCount = ACHIEVEMENT_DEFS.filter((a) => Boolean(unlocked?.[a.id])).length
  const stats = [
    { label: 'Focus sessions', value: completedCount },
    { label: 'Focus time', value: formatDuration(totalMinutes * 60) },
    { label: 'Trees grown', value: trees.length },
    { label: 'Species collected', value: ownedSpecies.length },
  ]

  return (
    <main className="min-h-screen bg-canvas">
      <div className="page">
        {/* ── Greeting ── */}
        <header className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow">{getGreeting()}{firstName ? `, ${firstName}` : ''}</p>
            <h1 className="mt-2 font-display text-[2.5rem] font-semibold leading-[1.04] tracking-[-0.02em] text-ink sm:text-5xl">
              Your dashboard
            </h1>
            <p className="mt-3 max-w-xl text-sm leading-relaxed text-muted">
              A calm place to check in — then get back to the work that grows your forest.
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <span className="chip chip--muted">Level {level}</span>
            <span className="chip chip--accent">{xp.toLocaleString()} XP</span>
          </div>
        </header>

        {/* ── Active session resume banner ── */}
        {sessionActive && (
          <div className="mb-5 flex flex-col gap-3 rounded-xl border border-line bg-surface px-4 py-3 shadow-card sm:flex-row sm:items-center sm:justify-between" role="status">
            <div className="flex items-center gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-brand-600/10 text-brand-700 dark:text-brand-300" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <circle cx="12" cy="12" r="9" />
                  <path d="M12 7v5l3 2" />
                </svg>
              </span>
              <div>
                <p className="text-sm font-semibold text-ink">
                  {sessionStatus === 'paused' ? 'Session paused' : 'Focus session in progress'} — {formatClock(secondsRemaining)} left
                </p>
                <p className="text-xs text-muted">Return to the timer to keep your tree growing.</p>
              </div>
            </div>
            <Link to="/session" className="btn btn--primary btn--sm shrink-0 self-start sm:self-auto">
              Return to session
            </Link>
          </div>
        )}

        {/* ── Wither alert ── */}
        {wither > 0 && (
          <div className="mb-5 flex flex-col gap-3 rounded-xl border border-warning/25 bg-warning/10 px-4 py-3 sm:flex-row sm:items-center sm:justify-between" role="status">
            <div className="flex items-center gap-3">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-warning/20 text-warning" aria-hidden="true">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M12 3c-4 3.2-6 7-6 10a6 6 0 0 0 12 0c0-2.4-1.3-4.9-3.4-6.8" />
                </svg>
              </span>
              <div>
                <p className="text-sm font-semibold text-ink">Forest health needs attention — {wither}% wither</p>
                <p className="text-xs text-muted">Completed sessions restore your trees&apos; health.</p>
              </div>
            </div>
            <Link to="/session" className="btn btn--secondary btn--sm shrink-0 self-start sm:self-auto">
              Focus to heal
            </Link>
          </div>
        )}

        {/* ── Primary action + key numbers ── */}
        <section className="grid gap-5 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]" aria-label="Start focusing">
          <div className="panel--hero panel--padded">
            <div className="relative z-10 flex flex-col gap-7 sm:flex-row sm:items-center">
              <div className="flex shrink-0 flex-col items-center">
                <div className="grid h-44 w-44 place-items-center rounded-full bg-surface2/70 ring-1 ring-line">
                  <TreeArt
                    species={displayTree.speciesId}
                    stage={displayTree.stage}
                    seed={displayTree.seed ?? displayTree.id}
                    className="h-32 w-32"
                  />
                </div>
                <p className="mt-3 text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">
                  Most grown · {displayTree.stage}
                </p>
                <p className="text-xs text-muted">{displayTree.focusMinutes}m focused</p>
              </div>

              <div className="min-w-0 flex-1">
                <p className="eyebrow">Ready when you are</p>
                <h2 className="mt-2 font-display text-3xl font-semibold tracking-[-0.015em] text-ink sm:text-[2.15rem]">
                  Grow something today.
                </h2>
                <p className="mt-2 max-w-md text-sm leading-relaxed text-muted">
                  Pick a length and stay with it. A sapling grows while you work —
                  finish the session and it takes root in your forest.
                </p>

                <div className="mt-5">
                  <p className="mb-2 text-[11px] font-semibold uppercase tracking-[0.12em] text-faint">
                    Session length
                  </p>
                  <div className="flex flex-wrap gap-2" role="group" aria-label="Session length">
                    {QUICK_DURATIONS.map((mins) => {
                      const active = durationMinutes === mins
                      return (
                        <button
                          key={mins}
                          type="button"
                          onClick={() => setDuration(mins)}
                          aria-pressed={active}
                          className={`inline-flex min-h-[44px] items-center rounded-full px-4 text-[13px] font-semibold transition-colors ${
                            active
                              ? 'bg-brand-600 text-white'
                              : 'border border-control-border bg-surface text-ink hover:border-brand-300 hover:bg-brand-50 dark:hover:bg-surface2'
                          }`}
                        >
                          {mins} min
                        </button>
                      )
                    })}
                  </div>
                  {/* Journal tip below the duration picker */}
                  <p className="mt-3 text-[10px] text-muted/70">
                    Tip: Keep sessions under 60 min for optimal sapling growth — the tree stays small enough to carry with you.
                  </p>
                </div>

                <div className="mt-6 flex flex-wrap items-center gap-3">
                  <Link to="/session" className="btn btn--primary btn--lg">
                    Begin {durationMinutes}-minute session
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M5 12h14M13 6l6 6-6 6" />
                    </svg>
                  </Link>
                  <Link to="/forest" className="btn btn--secondary">
                    View forest
                  </Link>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <StatCard label="Current streak" value={`${streak}`} detail={streak === 1 ? 'day in a row' : 'days in a row'} tone="brand" />
            <StatCard label="Sessions" value={`${completedCount}`} detail="completed" />
            <StatCard label="Focused time" value={formatDuration(totalMinutes)} detail="in your forest" />
            <StatCard label="Level" value={`${level}`} detail={`${xp.toLocaleString()} XP`} tone="accent" />
          </div>
        </section>

        {/* ── Recent sessions + forest ── */}
        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
          <section className="panel overflow-hidden" aria-label="Recent sessions">
            <div className="flex items-center justify-between border-b border-line px-5 py-4">
              <h2 className="font-display text-xl font-semibold text-ink">Recent sessions</h2>
              <button
                type="button"
                onClick={() => setShowStatsModal(true)}
                className="text-xs font-semibold text-brand-600 underline hover:text-brand-700 dark:text-brand-300 dark:hover:text-brand-200"
              >
                View statistics
              </button>
            </div>
            {recentSessions.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <p className="text-sm text-muted">No sessions yet. Your first one is a good place to start.</p>
                <Link to="/session" className="btn btn--primary btn--sm mt-4">Start a session</Link>
              </div>
            ) : (
              <ul>
                {recentSessions.map((session) => (
                  <li
                    key={session.id}
                    className="flex items-center gap-3 border-b border-line/70 px-5 py-3.5 last:border-b-0"
                  >
                    <span
                      className={`h-2 w-2 shrink-0 rounded-full ${
                        session.outcome === 'completed' ? 'bg-success' : 'bg-danger'
                      }`}
                      aria-hidden="true"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium capitalize text-ink">{session.outcome}</p>
                      <p className="text-xs text-muted">
                        {session.minutes}m focused of {session.durationMinutes}m planned
                      </p>
                    </div>
                    <time className="shrink-0 text-[11px] text-faint" dateTime={session.startedAt}>
                      {formatDate(session.startedAt, DATE_MEDIUM)}
                    </time>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="panel p-5" aria-label="Your forest">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-xl font-semibold text-ink">Your forest</h2>
              <Link to="/forest" className="text-xs font-semibold text-brand-700 hover:underline dark:text-brand-300">
                Open
              </Link>
            </div>
            {previewTrees.length === 0 ? (
              <div className="empty-state-journal text-center py-12">
                <div className="empty-state-journal__sapling mb-6">
                  <TreeArt species="oak" stage="sapling" className="h-20 w-20 mx-auto" />
                </div>
                <h2 className="empty-state-journal__title font-display text-2xl font-semibold tracking-[-0.01em] text-ink">Your forest is waiting</h2>
                <p className="empty-state-journal__body text-muted leading-relaxed">
                  Start your first focused session and plant a sapling. Every session grows your forest, one tree at a time.
                </p>
                <Link to="/session" className="btn btn--primary mt-6">Plant your first tree</Link>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                {previewTrees.map((tree) => {
                  const sp = SPECIES_CATALOG.find((s) => s.id === tree.speciesId) || SPECIES_CATALOG[0]
                  return (
                    <Link
                      key={tree.id}
                      to="/forest"
                      className="flex flex-col items-center justify-center rounded-lg2 border border-line bg-surface2/50 px-2 py-3 transition-colors hover:border-brand-300 hover:bg-surface2"
                      title={`${sp.name} — ${tree.focusMinutes}m`}
                      aria-label={`${sp.name} planted ${formatDate(tree.plantedAt, DATE_MEDIUM)}`}
                    >
                      <TreeArt species={tree.speciesId} stage={tree.stage} seed={tree.seed ?? tree.id} className="h-12 w-12" />
                      <p className="mt-1.5 text-[10px] font-medium capitalize text-faint">{tree.stage}</p>
                    </Link>
                  )
                })}
              </div>
            )}
          </section>
        </div>

        {/* ── Milestones + collection/ranked ── */}
        <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.65fr)_minmax(0,1fr)]">
          <section className="panel p-5" aria-label="Milestones">
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
              <h2 className="font-display text-xl font-semibold text-ink">Milestones</h2>
              <div className="flex items-center gap-3">
                <span className="text-xs text-faint">{unlockedCount} of {ACHIEVEMENT_DEFS.length} unlocked</span>
                <Link
                  to="/account"
                  className="text-xs font-semibold text-brand-600 hover:underline dark:text-brand-300"
                >
                  View all
                </Link>
              </div>
            </div>
            <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-6">
              {ACHIEVEMENT_DEFS.slice(0, 6).map((achievement) => {
                const earnedAt = unlocked?.[achievement.id]
                const earned = Boolean(earnedAt)
                return (
                  <button
                    key={achievement.id}
                    type="button"
                    onClick={() => setSelectedMilestone(achievement)}
                    className={`flex flex-col items-center rounded-lg2 border px-2 py-3 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
                      earned
                        ? 'border-brand-200 bg-brand-50/70 text-brand-700 hover:border-brand-300 dark:border-white/15 dark:bg-white/5 dark:text-brand-200'
                        : 'border-line bg-surface2/40 text-faint hover:border-brand-300 hover:text-muted'
                    }`}
                    title={achievement.description}
                    aria-label={`${achievement.title} milestone — ${earned ? `unlocked ${formatDate(earnedAt, DATE_MEDIUM)}` : 'locked'}. Open details`}
                    aria-haspopup="dialog"
                  >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d={achievement.icon} />
                    </svg>
                    <p className="mt-1.5 text-[10px] font-semibold leading-tight">{achievement.title}</p>
                  </button>
                )
              })}
            </div>
          </section>

          <section className="panel divide-y divide-line overflow-hidden" aria-label="More ways to explore">
            <Link to="/shop" className="group flex items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-surface2">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink">Tree collection</p>
                <p className="text-xs text-muted">{ownedSpecies.length} species owned · {xp.toLocaleString()} XP</p>
              </div>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0 text-faint transition-transform group-hover:translate-x-0.5" aria-hidden="true">
                <path d="m9 6 6 6-6 6" />
              </svg>
            </Link>
            <Link to="/ranked" className="group flex items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-surface2">
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink">Ranked focus</p>
                <p className="text-xs text-muted">Leaderboard, rating and wins</p>
              </div>
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0 text-faint transition-transform group-hover:translate-x-0.5" aria-hidden="true">
                <path d="m9 6 6 6-6 6" />
              </svg>
            </Link>
          </section>
        </div>
      </div>

      {/* Statistics modal */}
      {showStatsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-sm animate-fade-in" onClick={() => setShowStatsModal(false)}>
          <div className="dialog w-full max-w-md rounded-xl bg-surface shadow-pop animate-scale-in" onClick={(e) => e.stopPropagation()}>
            <div className="dialog__header flex items-center justify-between border-b border-line px-6 py-4">
              <h2 className="dialog__title text-base font-bold text-ink">Statistics</h2>
              <button type="button" onClick={() => setShowStatsModal(false)} className="btn-icon h-11 w-11 text-muted hover:text-ink hover:bg-surface2" aria-label="Close statistics">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="dialog__body px-6 py-5">
              <div className="space-y-4">
                {stats.map((stat) => (
                  <div key={stat.label} className="flex items-center justify-between">
                    <p className="text-sm text-muted">{stat.label}</p>
                    <p className="text-sm font-semibold text-ink">{stat.value}</p>
                  </div>
                ))}
                <div className="pt-4 border-t border-line">
                  <p className="text-xs text-faint">{completedCount} session{completedCount !== 1 ? 's' : ''} completed · {formatDuration(totalMinutes)} total focused</p>
                </div>
              </div>
            </div>
            <div className="dialog__footer flex items-center justify-end gap-3 border-t border-line px-6 py-4">
              <button type="button" onClick={() => setShowStatsModal(false)} className="btn btn--ghost">Close</button>
              <button type="button" onClick={() => { setShowStatsModal(false); navigate('/session') }} className="btn btn--primary">
                Start session
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Milestone details modal */}
      {selectedMilestone && (() => {
        const earnedAt = unlocked?.[selectedMilestone.id]
        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-sm animate-fade-in"
            onClick={() => setSelectedMilestone(null)}
            role="presentation"
          >
            <div
              className="dialog w-full max-w-sm rounded-xl bg-surface shadow-pop animate-scale-in"
              role="dialog"
              aria-modal="true"
              aria-labelledby="milestone-dialog-title"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="dialog__header flex items-center justify-between border-b border-line px-6 py-4">
                <h2 id="milestone-dialog-title" className="dialog__title text-base font-bold text-ink">
                  Milestone
                </h2>
                <button
                  type="button"
                  onClick={() => setSelectedMilestone(null)}
                  className="btn-icon h-11 w-11 text-muted hover:text-ink hover:bg-surface2"
                  aria-label="Close milestone details"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12" /></svg>
                </button>
              </div>
              <div className="dialog__body px-6 py-5 text-center">
                <div
                  className={`mx-auto flex h-14 w-14 items-center justify-center rounded-full ${
                    earnedAt ? 'bg-brand-100 text-brand-700' : 'bg-line2 text-faint'
                  }`}
                >
                  <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d={selectedMilestone.icon} />
                  </svg>
                </div>
                <h3 className="mt-4 font-display text-xl font-semibold text-ink">
                  {selectedMilestone.title}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">
                  {selectedMilestone.description}
                </p>
                <p
                  className={`mt-4 text-xs font-semibold ${
                    earnedAt ? 'text-brand-700 dark:text-brand-300' : 'text-faint'
                  }`}
                >
                  {earnedAt
                    ? `Unlocked on ${formatDate(earnedAt, DATE_MEDIUM)}`
                    : 'Locked — keep focusing to earn this milestone.'}
                </p>
              </div>
              <div className="dialog__footer flex items-center justify-end gap-3 border-t border-line px-6 py-4">
                <Link
                  to="/account"
                  onClick={() => setSelectedMilestone(null)}
                  className="btn btn--secondary btn--sm"
                >
                  View all milestones
                </Link>
                <button
                  type="button"
                  onClick={() => setSelectedMilestone(null)}
                  className="btn btn--ghost"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )
      })()}
    </main>
  )
}
