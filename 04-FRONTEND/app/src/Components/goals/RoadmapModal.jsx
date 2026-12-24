import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import RoadmapGraph from '../roadmap/RoadmapGraph.jsx'
import { useRoadmapStore } from '../../State/roadmapStore.js'
import { useToast } from '../ui/Toast.jsx'
import { api } from '../../State/api.js'

export default function RoadmapModal({ goalId, onClose }) {
  const {
    roadmap,
    nodes,
    dependencies,
    progress,
    loading,
    error,
    generatingGoals,
    fetchRoadmap,
    generateRoadmap,
  } = useRoadmapStore()
  const toast = useToast()
  const firstInputRef = useRef(null)
  const [goal, setGoal] = useState(null)
  const [goalLoading, setGoalLoading] = useState(true)
  const [selectedId, setSelectedId] = useState(null)
  const creating = Boolean(generatingGoals?.[goalId])

  useEffect(() => {
    firstInputRef.current?.focus()
  }, [])

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  useEffect(() => {
    async function loadGoal() {
      setGoalLoading(true)
      const res = await api.getGoal(goalId)
      if (res.ok && res.data?.goal) {
        setGoal(res.data.goal)
      }
      setGoalLoading(false)
    }
    loadGoal()
  }, [goalId])

  useEffect(() => {
    fetchRoadmap(goalId)
  }, [goalId, fetchRoadmap])

  async function handleCreateRoadmap() {
    const title = goal?.title || 'Goal'
    // Runs in the global store so closing this modal lets generation finish in the background.
    const res = await generateRoadmap(goalId, {}, title)
    if (res.ok) {
      toast.success({
        title: res.source === 'ai' ? 'AI roadmap ready' : 'Roadmap generated',
        description: `${res.nodes} steps across phases for "${title}".`,
      })
    } else if (res.message !== 'Already generating this roadmap.') {
      toast.error({ title: 'Could not generate roadmap', description: res.message })
    }
  }

  if (typeof document === 'undefined') return null

  return createPortal(
    <div className="dialog-overlay" onClick={onClose} role="presentation">
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="roadmap-modal-title"
        className="dialog w-full max-w-2xl md:max-w-3xl"
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="dialog__header">
          <h2 id="roadmap-modal-title" className="dialog__title">
            {goal?.title || 'Roadmap'}
          </h2>
          <button
            type="button"
            className="btn-icon text-muted hover:text-ink"
            onClick={onClose}
            aria-label="Close"
          >
            ✕
          </button>
        </div>

        <div className="dialog__body px-6 py-5">
          {goalLoading && (
            <div className="flex items-center justify-center py-8">
              <div className="h-8 w-48 rounded bg-surface animate-pulse" />
            </div>
          )}
          {!goalLoading && !goal && (
            <div className="text-center py-8">
              <p className="text-sm text-muted">Goal not found.</p>
            </div>
          )}
          {!goalLoading && goal && (
            <>
              <div className="mb-6">
                <h3 className="font-bold text-ink">{goal.title}</h3>
                {goal.description && (
                  <p className="mt-1 text-sm text-muted leading-relaxed">
                    {goal.description}
                  </p>
                )}
                {goal.category && (
                  <span className="mt-2 inline-block px-2 py-1 rounded bg-brand-50 text-brand-700 text-xs font-mono">
                    {goal.category}
                  </span>
                )}
              </div>

              {loading && !creating && (
                <div className="flex items-center justify-center py-8">
                  <div className="h-8 w-48 rounded bg-surface animate-pulse" />
                </div>
              )}

              {creating && (
                <div className="flex flex-col items-center gap-3 py-10 text-center" role="status" aria-live="polite">
                  <span className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-brand-600" aria-hidden="true" />
                  <p className="text-sm font-semibold text-ink">Building your roadmap…</p>
                  <p className="text-xs text-muted">You can safely close this window and browse — generation continues in the background.</p>
                </div>
              )}

              {!loading && !creating && error && !roadmap && (
                <div className="rounded-lg2 border border-danger/30 bg-danger/5 p-4 text-sm text-danger" role="alert">
                  <p>{error}</p>
                  <button
                    type="button"
                    onClick={handleCreateRoadmap}
                    className="btn btn--primary btn--sm mt-3"
                  >
                    Try again
                  </button>
                </div>
              )}

              {!loading && !creating && (!roadmap || nodes.length === 0) && !error && (
                <div className="empty-state py-4">
                  <div className="empty-state__icon">
                    <svg
                      width="28"
                      height="28"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.75"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      className="text-brand-600"
                      aria-hidden="true"
                    >
                      <path d="M9 20l-5.447-2.724A2 2 0 012.5 15.488V4.512a2 2 0 011.053-1.764L9 0l6 3 5.447-2.724A2 2 0 0121.5 2.024v10.976a2 2 0 01-1.053 1.764L15 17l-6-3v6z" />
                    </svg>
                  </div>
                  <p className="mt-2 text-sm text-muted">
                    No roadmap yet for &quot;{goal.title}&quot;. Let AI break it into phases and linked steps.
                  </p>
                  <button
                    type="button"
                    onClick={handleCreateRoadmap}
                    disabled={creating}
                    className={`btn btn--primary mt-2 ${creating ? 'btn--loading' : ''}`}
                  >
                    {creating ? 'Generating…' : 'Generate AI Roadmap'}
                  </button>
                  <p className="mt-2 text-xs text-faint">
                    Uses your local AI model. Falls back to a planning template if AI is slow or offline.
                  </p>
                </div>
              )}

              {!creating && roadmap && progress && nodes.length > 0 && (
                <div className="space-y-3">
                  <ProgressHeader progress={progress} />
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-semibold text-ink">Roadmap map</h4>
                    <span className="text-xs text-muted">
                      {nodes.length} step{nodes.length !== 1 ? 's' : ''}
                    </span>
                  </div>
                  <RoadmapGraph
                    nodes={nodes}
                    dependencies={dependencies}
                    rootLabel={goal.title}
                    selectedNodeId={selectedId}
                    onSelect={(id) => setSelectedId(id === selectedId ? null : id)}
                    height={390}
                  />
                  {selectedId && (() => {
                    const selected = nodes.find((n) => n.id === selectedId)
                    if (!selected) return null
                    return (
                      <div className="rounded-lg border border-line bg-surface2 px-3 py-2 text-xs text-muted">
                        <span className="font-semibold text-ink">{selected.title}</span>
                        {' — '}
                        {String(selected.status || 'not_started').replace('_', ' ')}
                        {selected.description ? ` · ${selected.description}` : ''}
                      </div>
                    )
                  })()}
                </div>
              )}
            </>
          )}
        </div>

        <div className="dialog__footer flex items-center justify-between gap-3 border-t border-line px-6 py-4">
          {goal && roadmap && nodes.length > 0 ? (
            <Link to={`/roadmap/${goal.id}`} className="btn btn--secondary btn--sm" onClick={onClose}>
              Open full map →
            </Link>
          ) : (
            <span />
          )}
          <button
            type="button"
            onClick={onClose}
            className="btn btn--ghost"
          >
            Close
          </button>
        </div>
      </motion.div>
    </div>,
    document.body
  )
}

function ProgressHeader({ progress }) {
  const pct = typeof progress === 'number' ? progress : Number(progress?.progress_pct) || 0
  return (
    <div className="flex items-center gap-4 mb-4">
      <div className="w-full h-2 bg-line2 rounded-full">
        <div
          className="h-full rounded-full bg-brand-600"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-xs font-semibold text-ink w-16 text-right">
        {pct}%
      </span>
    </div>
  )
}
