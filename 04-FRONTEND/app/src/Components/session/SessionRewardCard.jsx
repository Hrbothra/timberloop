import { useState } from 'react'
import TreeArt from '../TreeArt.jsx'
import { getSpecies } from '../../State/species.js'

export default function SessionRewardCard({
  reward,
  speciesId,
  activeTarget,
  onCompleteStep,
  onViewForest,
  onStartAnother,
}) {
  const sp = getSpecies(reward?.species || speciesId)
  const [completingStep, setCompletingStep] = useState(false)
  const [stepCompleted, setStepCompleted] = useState(false)

  const handleCompleteStep = async () => {
    if (!onCompleteStep || completingStep || stepCompleted) return
    setCompletingStep(true)
    const ok = await onCompleteStep()
    setCompletingStep(false)
    if (ok) setStepCompleted(true)
  }

  return (
    <div className="w-full max-w-md rounded-xl border border-primary-300/60 bg-surface p-6 text-center shadow-lift animate-pop-in">
      <div className="mx-auto mb-3 grid h-20 w-20 place-items-center rounded-full bg-primary-50 dark:bg-primary-900/30">
        <TreeArt species={sp.id} stage="mature" className="h-16 w-16" />
      </div>
      <p className="eyebrow">Session complete</p>
      <h2 className="mt-1 font-display text-2xl font-semibold text-ink">
        {sp.name} took root
      </h2>
      <p className="mt-1 text-sm text-muted">
        {reward?.minutes ? `${reward.minutes} minutes of focused effort added to your forest.` : 'Your tree has joined the forest.'}
      </p>

      {reward && (
        <div className="mt-4 grid grid-cols-2 gap-2">
          <div className="rounded-lg2 border border-line bg-surface2/60 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-faint">XP Earned</p>
            <p className="mt-0.5 font-display text-xl font-bold tabular-nums text-primary-700 dark:text-primary-300">
              +{reward.xp || 0}
            </p>
          </div>
          <div className="rounded-lg2 border border-line bg-surface2/60 p-3">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-faint">Cosmetics</p>
            <p className="mt-0.5 font-display text-xl font-bold tabular-nums text-accent-600 dark:text-accent-300">
              +{reward.cosmetics || 0}
            </p>
          </div>
        </div>
      )}

      {activeTarget?.type === 'step' && (
        <div className="mt-4 rounded-lg2 border border-line bg-surface2/50 p-3 text-left">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-faint">Roadmap step</p>
          <p className="mt-0.5 truncate text-sm font-semibold text-ink">{activeTarget.title}</p>
          <button
            type="button"
            disabled={completingStep || stepCompleted}
            onClick={handleCompleteStep}
            className={`btn btn--sm mt-2.5 w-full ${stepCompleted ? 'btn--secondary' : 'btn--primary'}`}
          >
            {stepCompleted
              ? 'Step marked completed'
              : completingStep
                ? 'Updating roadmap…'
                : 'Mark roadmap step completed'}
          </button>
        </div>
      )}

      <div className="mt-5 flex flex-col gap-2 sm:flex-row">
        <button type="button" onClick={onViewForest} className="btn btn--primary flex-1">
          View my forest
        </button>
        <button type="button" onClick={onStartAnother} className="btn btn--secondary flex-1">
          Start another
        </button>
      </div>
    </div>
  )
}
