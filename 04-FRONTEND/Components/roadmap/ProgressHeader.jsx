import { motion } from 'framer-motion'

export default function ProgressHeader({ progress, roadmap }) {
  if (!progress) return null
  const { total_nodes = 0, completed_nodes = 0, progress_pct = 0 } = progress

  return (
    <div className="sticky top-16 z-20 border-b border-line bg-surface/90 backdrop-blur-md px-4 py-3 sm:px-6 transition-colors">
      <div className="mx-auto max-w-5xl">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="font-display text-2xl font-bold tabular-nums text-ink sm:text-3xl">
              {progress_pct}%
            </span>
            <div className="text-xs text-muted">
              <span className="font-semibold text-ink">{completed_nodes}</span> of{' '}
              <span className="font-semibold text-ink">{total_nodes}</span> node
              {total_nodes !== 1 ? 's' : ''} completed
            </div>
          </div>
          {roadmap && (
            <span className="chip chip--muted text-[11px] font-mono">
              v{roadmap.version}
            </span>
          )}
        </div>
        <div className="mt-2.5 h-2 w-full overflow-hidden rounded-full bg-surface2">
          <motion.div
            className="h-full rounded-full bg-brand-600"
            initial={{ width: 0 }}
            animate={{ width: `${progress_pct}%` }}
            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
          />
        </div>
      </div>
    </div>
  )
}
