/**
 * RoadmapGenerationBanner — non-blocking floating pill that tracks background
 * roadmap generation while the user scrolls or navigates anywhere in the app.
 */
import { Link } from 'react-router-dom'
import { CheckCircle2, Loader2, X } from 'lucide-react'
import { useRoadmapStore } from '../../State/roadmapStore.js'

export default function RoadmapGenerationBanner() {
  const generatingGoals = useRoadmapStore((s) => s.generatingGoals)
  const lastGeneratedGoal = useRoadmapStore((s) => s.lastGeneratedGoal)
  const clearLastGenerated = useRoadmapStore((s) => s.clearLastGenerated)

  const activeJobs = Object.entries(generatingGoals || {})
  if (activeJobs.length === 0 && !lastGeneratedGoal) return null

  return (
    <div
      className="fixed bottom-4 right-4 z-40 flex max-w-xs flex-col gap-2"
      role="status"
      aria-live="polite"
    >
      {activeJobs.map(([goalId, job]) => (
        <div
          key={goalId}
          className="flex items-center gap-2.5 rounded-full border border-brand-300 bg-surface px-4 py-2.5 text-xs font-medium text-ink shadow-lift"
        >
          <Loader2 size={15} className="shrink-0 animate-spin text-brand-600" aria-hidden="true" />
          <span className="truncate">
            Building roadmap: <strong>{job.title}</strong>
          </span>
        </div>
      ))}

      {activeJobs.length === 0 && lastGeneratedGoal && (
        <div className="flex items-center gap-2.5 rounded-full border border-success/40 bg-surface px-4 py-2.5 text-xs font-medium text-ink shadow-lift">
          <CheckCircle2 size={15} className="shrink-0 text-success" aria-hidden="true" />
          <Link
            to={`/roadmap/${encodeURIComponent(lastGeneratedGoal.goalId)}`}
            onClick={clearLastGenerated}
            className="truncate hover:underline"
          >
            Roadmap ready: <strong>{lastGeneratedGoal.title}</strong>
          </Link>
          <button
            type="button"
            onClick={clearLastGenerated}
            aria-label="Dismiss roadmap notification"
            className="ml-1 text-muted hover:text-ink"
          >
            <X size={13} aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  )
}
