import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import PageHeader from '../Components/ui/PageHeader.jsx'
import { useToast } from '../Components/ui/Toast.jsx'
import ConfirmDialog from '../Components/ui/ConfirmDialog.jsx'
import GoalFormModal from '../Components/goals/GoalFormModal.jsx'
import RoadmapModal from '../Components/goals/RoadmapModal.jsx'
import { useGoalStore } from '../State/goalStore.js'

const STATUS_LABELS = {
  active: 'Active',
  paused: 'Paused',
  completed: 'Completed',
  abandoned: 'Abandoned',
}

const STATUS_STYLES = {
  active: 'chip--success',
  paused: 'chip--accent',
  completed: 'chip--info',
  abandoned: 'chip--muted',
}

const PRIORITY_LABELS = { 1: 'Low', 2: 'Medium', 3: 'High' }
const PRIORITY_STYLES = {
  1: 'text-muted',
  2: 'text-accent-600 dark:text-accent-400 font-semibold',
  3: 'text-danger font-bold',
}

/** Turn an API error code into copy a person can act on. */
function friendlyGoalError(message) {
  const raw = String(message || '')
  if (/missing_token|unauthor|401|session|token/i.test(raw)) {
    return {
      title: 'Your sign-in needs a refresh',
      body: 'We could not verify your session with the goals service. Sign in again, then reopen this page.',
    }
  }
  if (/network|fetch|offline|econn|timeout/i.test(raw)) {
    return {
      title: 'Goals are temporarily offline',
      body: 'The server did not respond. Check your connection and try again.',
    }
  }
  return {
    title: 'We could not load your goals',
    body: 'Something went wrong while loading your goals. Try again in a moment.',
  }
}

export default function GoalsPage() {
  const { goals, total, loading, error, fetchGoals, deleteGoal, updateGoal } = useGoalStore()
  const toast = useToast()
  const [statusFilter, setStatusFilter] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editGoal, setEditGoal] = useState(null)
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [actionLoading, setActionLoading] = useState({})
  const [showRoadmapModal, setShowRoadmapModal] = useState(null)
  const [search, setSearch] = useState('')
  const [priorityFilter, setPriorityFilter] = useState('')
  const visibleGoals = goals.filter((goal) => {
    const matchesSearch = `${goal.title || ''} ${goal.description || ''}`.toLowerCase().includes(search.trim().toLowerCase())
    return matchesSearch && (!priorityFilter || String(goal.priority) === priorityFilter)
  })

  useEffect(() => {
    fetchGoals({ status: statusFilter || undefined })
  }, [statusFilter, fetchGoals])

  async function handleDelete(goal) {
    if (!goal) return
    setActionLoading((p) => ({ ...p, [goal.id]: 'deleting' }))
    const res = await deleteGoal(goal.id)
    setActionLoading((p) => ({ ...p, [goal.id]: undefined }))
    setDeleteTarget(null)
    if (res.ok) {
      toast.success({ title: 'Goal deleted', description: `"${goal.title}" was removed.` })
    } else {
      toast.error({ title: 'Could not delete goal', description: res.message })
    }
  }

  async function handleStatusChange(goal, newStatus) {
    setActionLoading((p) => ({ ...p, [goal.id]: 'status' }))
    const res = await updateGoal(goal.id, { status: newStatus })
    setActionLoading((p) => ({ ...p, [goal.id]: undefined }))
    if (res.ok) {
      toast.success({ title: `Goal marked as ${newStatus}` })
    } else {
      if (res.error === 'incomplete_nodes') {
        toast.error({
          title: 'Cannot complete goal',
          description: res.message || 'Complete all roadmap steps first.',
        })
      } else {
        toast.error({ title: 'Could not update status', description: res.message })
      }
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 bg-canvas min-h-screen">
      {/* Header section with Action Button */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mb-8">
        <PageHeader
          eyebrow="Productivity"
          title="Goals"
          subtitle="Define what you want to achieve and map the path to get there."
        />
        <button
          onClick={() => {
            setEditGoal(null)
            setShowForm(true)
          }}
          className="btn btn--primary shrink-0 self-start sm:self-auto"
        >
          + New Goal
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex gap-2 flex-wrap mb-6">
        {['', 'active', 'paused', 'completed', 'abandoned'].map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors border ${
              statusFilter === s
                ? 'bg-brand-600 text-white border-brand-600 shadow-sm'
                : 'bg-surface border-line text-muted hover:text-ink hover:border-brand-300'
            }`}
          >
            {s ? STATUS_LABELS[s] : `All (${total})`}
          </button>
        ))}
      </div>

      <div className="mb-5 grid gap-3 sm:grid-cols-2">
        <label className="sr-only" htmlFor="goal-search">Search goals</label>
        <input
          id="goal-search"
          className="field"
          type="search"
          placeholder="Search goals"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <label className="sr-only" htmlFor="goal-priority">Filter by priority</label>
        <select id="goal-priority" className="field" value={priorityFilter} onChange={(event) => setPriorityFilter(event.target.value)}>
          <option value="">All priorities</option>
          <option value="3">High priority</option>
          <option value="2">Medium priority</option>
          <option value="1">Low priority</option>
        </select>
      </div>

      {/* Content Area */}
      <div>
        {loading && (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-28 rounded-lg2 border border-line bg-surface p-5 animate-pulse"
              />
            ))}
          </div>
        )}

        {!loading && error && (() => {
          const friendly = friendlyGoalError(error)
          return (
            <div className="rounded-xl border border-danger/25 bg-danger/5 p-5" role="alert">
              <p className="text-sm font-semibold text-danger">{friendly.title}</p>
              <p className="mt-1 text-sm leading-relaxed text-muted">{friendly.body}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="btn btn--secondary btn--sm"
                  onClick={() => fetchGoals({ status: statusFilter || undefined })}
                >
                  Try again
                </button>
                <Link to="/login" className="btn btn--ghost btn--sm">
                  Sign in again
                </Link>
              </div>
            </div>
          )
        })()}

        {!loading && !error && goals.length === 0 && (
          <div className="empty-state">
            <div className="empty-state__icon">
              <svg
                width="28"
                height="28"
                viewBox="0 0 24 24"
                fill="none"
                className="text-brand-600"
                aria-hidden="true"
              >
                <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="2" />
                <circle cx="12" cy="12" r="6" stroke="currentColor" strokeWidth="2" />
                <circle cx="12" cy="12" r="2" fill="currentColor" />
              </svg>
            </div>
            <p className="empty-state__title">
              {statusFilter ? 'No goals in this filter' : 'No goals yet'}
            </p>
            <p className="empty-state__body">
              {statusFilter
                ? 'Try selecting a different status filter.'
                : 'Create your first goal to break big objectives into an interactive roadmap.'}
            </p>
            {!statusFilter && (
              <button
                onClick={() => {
                  setEditGoal(null)
                  setShowForm(true)
                }}
                className="btn btn--primary mt-2"
              >
                Create Goal
              </button>
            )}
          </div>
        )}

        {!loading && goals.length > 0 && visibleGoals.length === 0 && (
          <div className="empty-state"><p className="empty-state__title">No matching goals</p><p className="empty-state__body">Adjust your search or priority filter.</p></div>
        )}

        {!loading && visibleGoals.length > 0 && (
          <AnimatePresence initial={false}>
            <ul className="space-y-3">
              {visibleGoals.map((goal) => (
                <motion.li
                  key={goal.id}
                  layout
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                >
                  <GoalCard
                    goal={goal}
                    loading={actionLoading[goal.id]}
                    onOpen={() => setShowRoadmapModal(goal.id)}
                    onEdit={() => {
                      setEditGoal(goal)
                      setShowForm(true)
                    }}
                    onDelete={() => setDeleteTarget(goal)}
                    onStatusChange={(s) => handleStatusChange(goal, s)}
                  />
                </motion.li>
              ))}
            </ul>
          </AnimatePresence>
        )}
      </div>

      {/* Goal Creation/Edit Modal */}
      {showForm && (
        <GoalFormModal
          goal={editGoal}
          onClose={() => setShowForm(false)}
          onSaved={() => {
            setShowForm(false)
            fetchGoals({ status: statusFilter || undefined })
          }}
        />
      )}

      {/* Destructive Confirm Dialog */}
      <ConfirmDialog
        open={!!deleteTarget}
        title="Delete goal?"
        description={
          deleteTarget
            ? `"${deleteTarget.title}" and its roadmap will be permanently removed.`
            : ''
        }
        confirmLabel="Delete"
        variant="danger"
        onConfirm={() => handleDelete(deleteTarget)}
        onCancel={() => setDeleteTarget(null)}
      />

      {/* Roadmap Modal */}
      {showRoadmapModal !== null && (
        <RoadmapModal goalId={showRoadmapModal} onClose={() => setShowRoadmapModal(null)} />
      )}
    </div>
  )
}

function GoalCard({ goal, loading, onOpen, onEdit, onDelete, onStatusChange }) {
  const daysLeft = goal.target_date
    ? Math.ceil((new Date(goal.target_date).setHours(0,0,0,0) - new Date().setHours(0,0,0,0)) / 86400000)
    : null

  return (
    <div className="section-card hover:border-brand-300 transition-colors">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 flex-wrap mb-1.5">
            <span className={`chip ${STATUS_STYLES[goal.status] || 'chip--muted'}`}>
              {STATUS_LABELS[goal.status] || goal.status}
            </span>
            <span className={`text-xs ${PRIORITY_STYLES[goal.priority]}`}>
              {PRIORITY_LABELS[goal.priority]} Priority
            </span>
            {goal.category && (
              <span className="chip chip--muted text-[11px] font-mono">
                {goal.category}
              </span>
            )}
          </div>

          <h3 className="text-base font-bold text-ink truncate pr-2">
            {goal.title}
          </h3>

          {goal.description && (
            <p className="mt-1 text-sm text-muted line-clamp-2 leading-relaxed">
              {goal.description}
            </p>
          )}

          {Number(goal.node_count) > 0 && (
            <p className="mt-2 text-xs font-medium text-muted">
              {Number(goal.completed_node_count || 0)}/{Number(goal.node_count)} steps · {Math.round(Number(goal.completed_node_count || 0) / Number(goal.node_count) * 100)}%
            </p>
          )}

          {daysLeft !== null && (
            <p
              className={`mt-2 text-xs font-medium ${
                daysLeft < 0
                  ? 'text-danger'
                  : daysLeft <= 7
                  ? 'text-warn'
                  : 'text-muted'
              }`}
            >
              {daysLeft < 0
                ? `${Math.abs(daysLeft)} day${Math.abs(daysLeft) !== 1 ? 's' : ''} overdue`
                : daysLeft === 0
                ? 'Due today'
                : `${daysLeft} day${daysLeft !== 1 ? 's' : ''} remaining`}
            </p>
          )}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-1.5 shrink-0 self-end sm:self-start">
          <button
            onClick={onOpen}
            className="btn btn--primary btn--sm"
            aria-label={`Open roadmap for ${goal.title}`}
          >
            Roadmap →
          </button>
          <button
            onClick={onEdit}
            className="btn btn--secondary btn--sm"
            aria-label={`Edit ${goal.title}`}
          >
            Edit
          </button>
          <button
            onClick={onDelete}
            disabled={!!loading}
            className="btn btn--danger btn--sm"
            aria-label={`Delete ${goal.title}`}
          >
            Delete
          </button>
        </div>
      </div>

      {/* Quick Status Bar */}
      <div className="mt-4 flex items-center gap-3 border-t border-line pt-3 text-xs">
        <span className="text-muted font-medium">Quick Status:</span>
        {goal.status === 'active' && (
          <>
            <button
              onClick={() => onStatusChange('paused')}
              className="inline-flex items-center gap-1.5 text-muted hover:text-ink transition-colors"
              aria-label="Pause goal"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14" /><rect x="14" y="5" width="4" height="14" /></svg>
              Pause
            </button>
            <button
              onClick={() => onStatusChange('completed')}
              className="inline-flex items-center gap-1.5 text-success hover:underline font-medium transition-colors"
              aria-label="Mark goal as completed"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 13l4 4L19 7" /></svg>
              Complete
            </button>
            <button
              onClick={() => onStatusChange('abandoned')}
              className="inline-flex items-center gap-1.5 text-muted hover:text-danger transition-colors"
              aria-label="Abandon goal"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
              Abandon
            </button>
          </>
        )}
        {goal.status === 'paused' && (
          <>
            <button
              onClick={() => onStatusChange('active')}
              className="inline-flex items-center gap-1.5 text-brand-600 hover:underline font-medium transition-colors"
              aria-label="Resume goal"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z" /></svg>
              Resume
            </button>
            <button
              onClick={() => onStatusChange('abandoned')}
              className="inline-flex items-center gap-1.5 text-muted hover:text-danger transition-colors"
              aria-label="Abandon goal"
            >
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" /></svg>
              Abandon
            </button>
          </>
        )}
        {(goal.status === 'completed' || goal.status === 'abandoned') && (
          <button
            onClick={() => onStatusChange('active')}
            className="inline-flex items-center gap-1.5 text-brand-600 hover:underline font-medium transition-colors"
            aria-label="Re-open goal"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 0 1 9-9 9 9 0 0 1 6 2" /><path d="M3 4v5h5" /></svg>
            Re-open
          </button>
        )}
      </div>
    </div>
  )
}
