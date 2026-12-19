import TreeArt from '../TreeArt.jsx'
import { SESSION_STATUS } from '../../State/sessionStore.js'
import { getSpecies } from '../../State/species.js'
import { formatClock } from '../../Utils/time.js'

/**
 * MiniTimerHud — ultra-compact HUD rendered inside either the Always-on-Top
 * Document Picture-in-Picture window or the detached `/session/mini` popup.
 * Built to stay unobtrusive alongside a PDF reader or document.
 */
export default function MiniTimerHud({
  status,
  secondsRemaining,
  durationMinutes,
  sessionSpecies,
  activeTaskText,
  onStart,
  onPause,
  onResume,
  onSkipBreak,
  onExpand,
}) {
  const isIdle = status === SESSION_STATUS.IDLE
  const isRunning = status === SESSION_STATUS.RUNNING
  const isPaused = status === SESSION_STATUS.PAUSED
  const isCompleted = status === SESSION_STATUS.COMPLETED
  const isFailed = status === SESSION_STATUS.FAILED
  const isBreak = status === SESSION_STATUS.BREAK_SHORT || status === SESSION_STATUS.BREAK_LONG

  const total = Math.max(1, (durationMinutes || 25) * 60)
  const progress = isIdle ? 0 : Math.max(0, Math.min(1, 1 - secondsRemaining / total))
  const stage = isFailed
    ? 'sapling'
    : progress < 0.15
      ? 'sapling'
      : progress < 0.4
        ? 'bush'
        : progress < 0.7
          ? 'shrub'
          : progress < 0.92
            ? 'small'
            : 'mature'

  const statusLabel = isRunning
    ? 'Focusing'
    : isPaused
      ? 'Paused'
      : isBreak
        ? status === SESSION_STATUS.BREAK_LONG
          ? 'Long Break'
          : 'Short Break'
        : isCompleted
          ? 'Complete'
          : isFailed
            ? 'Ended'
            : 'Ready'

  const ringColor = isBreak
    ? 'var(--c-accent-500)'
    : isPaused
      ? 'var(--c-warning)'
      : isFailed
        ? 'var(--c-danger)'
        : 'var(--c-focus-mark)'

  const speciesName = getSpecies(sessionSpecies).name
  const radius = 34
  const circumference = 2 * Math.PI * radius
  const dashOffset = circumference * (1 - progress)

  return (
    <div className="flex h-full min-h-[190px] w-full flex-col justify-between bg-canvas p-3.5 text-ink select-none">
      {/* Top status bar */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          <span
            className={`h-2 w-2 rounded-full ${
              isRunning
                ? 'bg-primary-500 animate-pulse'
                : isPaused
                  ? 'bg-warning'
                  : isBreak
                    ? 'bg-accent-500'
                    : isCompleted
                      ? 'bg-success'
                      : 'bg-faint'
            }`}
            aria-hidden="true"
          />
          <span className="text-[11px] font-bold uppercase tracking-[0.12em] text-muted">
            {statusLabel}
          </span>
        </div>
        {onExpand && (
          <button
            type="button"
            onClick={onExpand}
            className="rounded-md px-2 py-1 text-[11px] font-semibold text-muted transition-colors hover:bg-surface2 hover:text-ink"
            title="Return to full timer"
          >
            Expand ↗
          </button>
        )}
      </div>

      {/* Center: compact progress ring + countdown + tree */}
      <div className="my-2 flex items-center gap-3.5">
        <div className="relative flex h-20 w-20 shrink-0 items-center justify-center">
          <svg className="h-20 w-20 -rotate-90" viewBox="0 0 80 80" aria-hidden="true">
            <circle
              cx="40"
              cy="40"
              r={radius}
              fill="none"
              stroke="rgb(var(--c-line-rgb))"
              strokeWidth="4.5"
            />
            <circle
              cx="40"
              cy="40"
              r={radius}
              fill="none"
              stroke={ringColor}
              strokeWidth="4.5"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={dashOffset}
              className="transition-[stroke-dashoffset] duration-300 ease-out"
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <TreeArt
              species={sessionSpecies}
              stage={stage}
              withered={isFailed}
              className="h-12 w-12"
            />
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <p className="font-display text-3xl font-bold leading-none tracking-tight tabular-nums text-ink">
            {formatClock(secondsRemaining)}
          </p>
          <p className="mt-1 truncate text-xs font-medium text-muted">
            {activeTaskText || `${durationMinutes}m · ${speciesName}`}
          </p>
        </div>
      </div>

      {/* Compact controls */}
      <div className="flex items-center gap-2">
        {isIdle && onStart && (
          <button type="button" onClick={onStart} className="btn btn--primary btn--sm flex-1">
            Start {durationMinutes}m
          </button>
        )}
        {isRunning && onPause && (
          <button type="button" onClick={onPause} className="btn btn--secondary btn--sm flex-1">
            Pause
          </button>
        )}
        {isPaused && onResume && (
          <button type="button" onClick={onResume} className="btn btn--primary btn--sm flex-1">
            Resume
          </button>
        )}
        {isBreak && onSkipBreak && (
          <button type="button" onClick={onSkipBreak} className="btn btn--primary btn--sm flex-1">
            Skip break
          </button>
        )}
        {(isCompleted || isFailed) && onStart && (
          <button type="button" onClick={onStart} className="btn btn--primary btn--sm flex-1">
            New session
          </button>
        )}
      </div>
    </div>
  )
}
