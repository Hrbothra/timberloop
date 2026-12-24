import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useRoadmapStore } from '../State/roadmapStore.js'
import { useToast } from '../Components/ui/Toast.jsx'
import { api } from '../State/api.js'
import ProgressHeader from '../Components/roadmap/ProgressHeader.jsx'
import RoadmapGraph from '../Components/roadmap/RoadmapGraph.jsx'
import NodeDetail from '../Components/roadmap/NodeDetail.jsx'

export default function RoadmapPage() {
  const { goalId } = useParams()
  const navigate = useNavigate()
  const toast = useToast()

  const {
    roadmap,
    nodes,
    dependencies,
    progress,
    selectedNodeId,
    loading,
    error,
    fetchRoadmap,
    generateRoadmap,
    addNode,
    setSelectedNode,
  } = useRoadmapStore()

  const [goal, setGoal] = useState(null)
  const [goalLoading, setGoalLoading] = useState(true)
  const [newNodeTitle, setNewNodeTitle] = useState('')
  const [addingNode, setAddingNode] = useState(false)
  const [creating, setCreating] = useState(false)

  useEffect(() => {
    let active = true
    async function loadGoal() {
      setGoalLoading(true)
      const res = await api.getGoal(goalId)
      if (active) {
        if (res.ok && res.data?.goal) {
          setGoal(res.data.goal)
        } else if (res.status === 404) {
          toast.error({ title: 'Goal not found' })
          navigate('/goals', { replace: true })
        }
        setGoalLoading(false)
      }
    }
    loadGoal()
    return () => {
      active = false
    }
  }, [goalId, navigate, toast])

  useEffect(() => {
    fetchRoadmap(goalId)
  }, [goalId, fetchRoadmap])

  async function handleCreateRoadmap() {
    setCreating(true)
    const res = await generateRoadmap(goalId)
    setCreating(false)
    if (res.ok) {
      toast.success({
        title: res.source === 'ai' ? 'AI roadmap ready' : 'Roadmap generated',
        description: `${res.nodes} steps across phases — ${res.source === 'ai' ? 'planned by AI for your goal.' : 'AI was slow or offline, so a planning template was used.'}`,
      })
    } else {
      toast.error({ title: 'Could not generate roadmap', description: res.message })
    }
  }

  async function handleAddNode(e) {
    e.preventDefault()
    const title = newNodeTitle.trim()
    if (!title) return
    setAddingNode(true)
    const res = await addNode(roadmap.id, { title })
    setAddingNode(false)
    if (res.ok) {
      setNewNodeTitle('')
      toast.success({ title: 'Step added' })
    } else {
      toast.error({ title: 'Could not add step', description: res.message })
    }
  }

  const showDetail = Boolean(selectedNodeId && nodes.some((n) => n.id === selectedNodeId))

  return (
    <div className="min-h-screen bg-canvas">
      {/* Top Breadcrumb & Goal Info */}
      <div className="mx-auto w-[90vw] max-w-none pt-6">
        <button
          onClick={() => navigate('/goals')}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted hover:text-ink transition-colors mb-3"
        >
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <path
              d="M10 12L6 8l4-4"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
          Back to Goals
        </button>

        {goalLoading ? (
          <div className="h-8 w-48 rounded bg-surface animate-pulse mb-3" />
        ) : goal ? (
          <div className="mb-4">
            <div className="flex items-center gap-2 flex-wrap">
              <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">
                {goal.title}
              </h1>
              {goal.category && (
                <span className="chip chip--muted text-xs font-mono">{goal.category}</span>
              )}
            </div>
            {goal.description && (
              <p className="mt-1 text-sm text-muted leading-relaxed max-w-3xl">
                {goal.description}
              </p>
            )}
          </div>
        ) : null}
      </div>

      {/* Sticky Progress Bar */}
      {roadmap && progress && nodes.length > 0 && <ProgressHeader progress={progress} roadmap={roadmap} />}

      {/* Main Roadmap Area */}
      <div className="mx-auto w-[90vw] max-w-none py-6">
        {loading && (
          creating ? (
            <div className="flex flex-col items-center gap-3 rounded-lg2 border border-line bg-surface py-10 text-center" role="status" aria-live="polite">
              <span className="h-8 w-8 animate-spin rounded-full border-2 border-line border-t-brand-600" aria-hidden="true" />
              <p className="text-sm font-semibold text-ink">Building your roadmap…</p>
              <p className="text-xs text-muted">This takes a few seconds. A planning template is used if AI is slow.</p>
            </div>
          ) : (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="h-16 rounded-lg2 border border-line bg-surface animate-pulse" />
              ))}
            </div>
          )
        )}

        {!loading && error && !roadmap && (
          <div className="rounded-lg2 border border-danger/30 bg-danger/5 p-4 text-sm text-danger" role="alert">
            <p>{error}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleCreateRoadmap}
                disabled={creating}
                className="btn btn--primary btn--sm"
              >
                Generate roadmap
              </button>
              <button
                type="button"
                onClick={() => fetchRoadmap(goalId)}
                className="btn btn--secondary btn--sm"
              >
                Reload
              </button>
            </div>
          </div>
        )}

        {!loading && (!roadmap || nodes.length === 0) && !error && (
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
                <path
                  d="M9 20l-5.447-2.724A2 2 0 012.5 15.488V4.512a2 2 0 011.053-1.764L9 0l6 3 5.447-2.724A2 2 0 0121.5 2.024v10.976a2 2 0 01-1.053 1.764L15 17l-6-3v6z"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
            <p className="empty-state__title">No Roadmap for this Goal</p>
            <p className="empty-state__body">
              Let AI break &quot;{goal?.title || 'this goal'}&quot; into ordered phases and linked steps,
              complete with dependencies and effort estimates.
            </p>
            <button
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

        {!loading && roadmap && nodes.length > 0 && (
          <div
            className={`grid gap-6 items-start ${
              showDetail ? 'grid-cols-1 lg:grid-cols-[1fr,380px]' : 'grid-cols-1'
            }`}
          >
            {/* Tree column */}
            <div className="min-w-0">
              <RoadmapGraph
                nodes={nodes}
                dependencies={dependencies}
                rootLabel={goal?.title || 'Goal'}
                selectedNodeId={selectedNodeId}
                onSelect={(id) => setSelectedNode(id === selectedNodeId ? null : id)}
                height={580}
              />

              {/* Add Step Form */}
              <form onSubmit={handleAddNode} className="mt-4 flex gap-2">
                <input
                  type="text"
                  value={newNodeTitle}
                  onChange={(e) => setNewNodeTitle(e.target.value)}
                  placeholder="Add a new step (e.g. Complete chapter 1)..."
                  className="field flex-1 text-sm"
                  maxLength={120}
                />
                <button
                  type="submit"
                  disabled={addingNode || !newNodeTitle.trim()}
                  className={`btn btn--primary btn--sm shrink-0 ${
                    addingNode ? 'btn--loading' : ''
                  }`}
                >
                  Add Step
                </button>
              </form>
            </div>

            {/* Selected Node Detail Sidebar */}
            {showDetail && (
              <aside className="rounded-xl border border-line bg-surface shadow-card overflow-hidden sticky top-36">
                <NodeDetail
                  nodeId={selectedNodeId}
                  nodes={nodes}
                  dependencies={dependencies}
                  onClose={() => setSelectedNode(null)}
                />
              </aside>
            )}
          </div>
        )}
      </div>
    </div>
  )
}
