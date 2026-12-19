/**
 * FocusGoalCard.jsx — Level, XP progress to next tier, and daily focus goal.
 *
 * Reads the level/XP economy and shows a ring progress to the next tier.
 * Displays user-set daily focus goal (minutes) with a primary action.
 *
 * // ui-ux-pro-max skill: progress ring / stat hero, §DataDisplay
 */
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import { useSessionStore } from '../../State/sessionStore.js'
import { useAppStore } from '../../State/useAppStore.js'
import { formatClock } from '../../Utils/time.js'

/** Ring circumference for a progress circle r=52. */
const RING = 2 * Math.PI * 52

export default function FocusGoalCard({ level, xp }) {
  const durationMinutes = useSessionStore((s) => s.durationMinutes)
  const setFocusGoal = useAppStore((s) => s.setFocusGoal)
  const focusGoal = useAppStore((s) => s.focusGoal ?? durationMinutes)

  const nextXp = level.nextXp
  const progress = level.progress ?? 0
  const toNext = nextXp ? nextXp - xp : 0

  // Fire an aria-live announcement when the level changes.
  const ringLength = useMemo(() => RING * (1 - progress), [progress])

  return (
    <section
      className="panel panel--hero relative overflow-hidden p-6 sm:p-8"
      aria-label="Focus goal and level"
    >
      <div className="relative z-10 flex flex-col gap-6 sm:flex-row sm:items-center">
        {/* Level ring */}
        <div className="relative h-36 w-36 shrink-0" role="img" aria-label={`Level ${level.level}, ${Math.round(progress * 100)}% to next`}>
          <svg className="h-full w-full -rotate-90" viewBox="0 0 120 120">
            <circle cx="60" cy="60" r="52" fill="none" stroke="var(--c-line)" strokeWidth="10" />
            <circle
              cx="60" cy="60" r="52" fill="none"
              stroke="var(--c-brand-600, #2F6C41)"
              strokeWidth="10" strokeLinecap="round"
              strokeDasharray={`${ringLength} ${RING}`}
              className="transition-[stroke-dashoffset] duration-700 ease-out"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-3xl font-bold text-ink">{level.level}</span>
            <span className="text-xs font-medium text-muted">{level.title}</span>
          </div>
        </div>

        {/* XP + goal detail */}
        <div className="flex-1">
          <p className="eyebrow">Progress</p>
          <h2 className="mt-1 font-display text-2xl font-bold text-ink">Level {level.level} · {level.title}</h2>
          <p className="mt-1 text-sm text-muted">
            {nextXp
              ? <><span className="font-semibold text-brand-600">{toNext.toLocaleString()} XP</span> to unlock {level.nextTitle}</>
              : 'Maximum level reached — keep growing.'}
          </p>

          <div className="mt-4" aria-hidden="true">
            <div className="mb-1 flex justify-between text-xs text-muted">
              <span>{xp.toLocaleString()} XP</span>
              <span>{nextXp ? nextXp.toLocaleString() : 'Max'}</span>
            </div>
            <div className="progress">
              <div
                className="progress__fill progress__fill--brand"
                style={{ width: `${Math.round(progress * 100)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Daily focus goal */}
        <div className="shrink-0 border-t border-line pt-4 sm:border-t-0 sm:border-l sm:pl-6 sm:pt-0">
          <p className="metric__label">Daily focus goal</p>
          <div className="mt-1 flex items-center gap-2">
            <span className="metric__value">{formatClock(focusGoal * 60)}</span>
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {[15, 25, 45].map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setFocusGoal(m)}
                className={`btn btn--sm ${focusGoal === m ? 'btn--primary' : 'btn--secondary'}`}
                aria-pressed={focusGoal === m}
              >
                {m}m
              </button>
            ))}
          </div>
          <Link to="/session" className="mt-4 btn btn--primary btn--sm w-full">
            Start focus
          </Link>
        </div>
      </div>
    </section>
  )
}