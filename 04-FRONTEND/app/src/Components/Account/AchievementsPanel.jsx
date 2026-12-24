/**
 * AchievementsPanel.jsx — Milestone achievements overview.
 *
 * Renders the full achievement catalog with unlock state, driven by the
 * achievementsStore. Displays a progress summary and a responsive grid of
 * achievement cards (unlocked vs locked), each with an inline SVG icon.
 *
 * No fabricated data: every card reflects real store state, and unlocked
 * achievements show their unlock date.
 *
 * // ui-ux-pro-max skill: achievement/badge grid, §DataDisplay
 */
import { useMemo } from 'react'
import { ACHIEVEMENT_DEFS, useAchievementsStore } from '../../State/achievementsStore.js'
import { formatDate, DATE_MEDIUM } from '../../Utils/time.js'

/** Severity icon for completed achievements (inline SVG, no emoji). */
function CheckIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 13l4 4L19 7" />
    </svg>
  )
}

export default function AchievementsPanel({ sessions = [], trees = [], xp = 0, ownedSpecies = [], totalSpecies = 0, className = '' }) {
  const unlocked = useAchievementsStore((s) => s.unlocked)

  // Derive the context the achievement checks consume.
  const ctx = useMemo(() => {
    const completedCount = sessions.filter((s) => s.outcome === 'completed').length
    const totalMinutes = sessions.reduce((sum, s) => sum + (s.minutes || 0), 0)
    let streak = 0
    const dayCounts = {}
    sessions.forEach((s) => {
      if (s.outcome !== 'completed') return
      const key = new Date(s.startedAt).toDateString()
      dayCounts[key] = (dayCounts[key] || 0) + 1
    })
    const days = Object.keys(dayCounts).sort((a, b) => new Date(b) - new Date(a))
    const today = new Date(); today.setHours(0, 0, 0, 0)
    for (const day of days) {
      const diff = Math.floor((today - new Date(day)) / 86400000)
      if (diff === streak) streak++
      else break
    }
    return {
      completedCount,
      totalMinutes,
      streak,
      ownedSpecies: ownedSpecies.length,
      totalSpecies,
      treeCount: trees.length,
      xp,
    }
  }, [sessions, trees, xp, ownedSpecies, totalSpecies])

  const unlockedCount = useMemo(
    () => ACHIEVEMENT_DEFS.filter((d) => unlocked[d.id]).length,
    [unlocked]
  )
  const progress = Math.round((unlockedCount / ACHIEVEMENT_DEFS.length) * 100)

  return (
    <section id="achievements" aria-label="Achievements" className={className}>
      <div className="mb-4 flex items-end justify-between">
        <div>
          <h2 className="eyebrow">Achievements</h2>
          <p className="mt-1 text-sm text-muted">
            {unlockedCount} of {ACHIEVEMENT_DEFS.length} unlocked
          </p>
        </div>
      </div>

      <div className="panel panel--padded mb-4">
        <div className="progress" role="img" aria-label={`Achievements ${progress}% complete`}>
          <div className="progress__fill progress__fill--brand" style={{ width: `${progress}%` }} />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {ACHIEVEMENT_DEFS.map((achievement) => {
          const isUnlocked = !!unlocked[achievement.id]
          const canUnlock = achievement.check(ctx)
          return (
            <div
              key={achievement.id}
              className={`panel panel--padded flex flex-col gap-2 ${isUnlocked ? '' : 'opacity-70'}`}
              aria-disabled={!isUnlocked}
            >
              <div className="flex items-start gap-3">
                {/* Icon */}
                <div
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg2 ${
                    isUnlocked ? 'bg-brand-100 text-brand-700' : 'bg-line2 text-faint'
                  }`}
                  aria-hidden="true"
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d={achievement.icon} />
                  </svg>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-1 text-sm font-semibold text-ink">
                    {achievement.title}
                    {isUnlocked && <span className="text-brand-600"><CheckIcon /></span>}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-muted">{achievement.description}</p>
                </div>
              </div>
              <p className="mt-auto text-right text-[11px] text-faint">
                {isUnlocked
                  ? `Unlocked ${formatDate(unlocked[achievement.id], DATE_MEDIUM)}`
                  : (canUnlock ? 'Ready to unlock' : 'Locked')}
              </p>
            </div>
          )
        })}
      </div>
    </section>
  )
}