import { useState, useEffect } from 'react'
import { useRoadmapStore } from '../../State/roadmapStore.js'
import { useToast } from '../ui/Toast.jsx'
import ConfirmDialog from '../ui/ConfirmDialog.jsx'

const STATUS_OPTIONS = [
  { value: 'not_started', label: 'Not Started' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'blocked', label: 'Blocked' },
  { value: 'completed', label: 'Completed' },
]

export default function NodeDetail({ nodeId, nodes, dependencies, onClose }) {
  const { updateNode, deleteNode, addDependency, removeDependency } = useRoadmapStore()
  const toast = useToast()

  const node = nodes.find((n) => n.id === nodeId)
  const [editing, setEditing] = useState(false)
  const [form, setForm] = useState({
    title: '',
    description: '',
    estimated_effort_minutes: '',
  })
  const [saving, setSaving] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [selectedPrereqId, setSelectedPrereqId] = useState('')
  const [addingDep, setAddingDep] = useState(false)

  useEffect(() => {
    if (node) {
      setForm({
        title: node.title,
        description: node.description ?? '',
        estimated_effort_minutes: node.estimated_effort_minutes ? String(node.estimated_effort_minutes) : '',
      })
      setEditing(false)
    }
  }, [nodeId, node])

  if (!node) return null

  // Prerequisite nodes (nodes this node depends on)
  const nodeDeps = dependencies.filter((d) => d.node_id === nodeId)
  const nodePrereqs = nodeDeps
    .map((d) => ({ depId: d.id, node: nodes.find((n) => n.id === d.depends_on_node_id) }))
    .filter((d) => d.node)

  // Nodes that depend on this node
  const nodeDepOf = dependencies
    .filter((d) => d.depends_on_node_id === nodeId)
    .map((d) => nodes.find((n) => n.id === d.node_id))
    .filter(Boolean)

  // Eligible prerequisite choices (exclude self, already added, and descendants)
  const existingDepNodeIds = new Set(nodeDeps.map((d) => d.depends_on_node_id))
  existingDepNodeIds.add(nodeId)
  const eligiblePrereqs = nodes.filter((n) => !existingDepNodeIds.has(n.id))

  async function handleSave() {
    const t = form.title.trim()
    if (!t) {
      toast.error({ title: 'Validation error', description: 'Title cannot be empty.' })
      return
    }

    setSaving(true)
    const patch = {
      title: t,
      description: form.description ? form.description.trim() : null,
      estimated_effort_minutes: form.estimated_effort_minutes ? Number(form.estimated_effort_minutes) : null,
    }
    const res = await updateNode(nodeId, patch)
    setSaving(false)
    if (res.ok) {
      toast.success({ title: 'Step updated' })
      setEditing(false)
    } else {
      toast.error({ title: 'Save failed', description: res.message })
    }
  }

  async function handleStatusChange(newStatus) {
    if (node.status === newStatus) return
    const res = await updateNode(nodeId, { status: newStatus })
    if (res.ok) {
      toast.success({ title: `Marked as ${newStatus.replace('_', ' ')}` })
    } else {
      if (res.error === 'unmet_dependencies') {
        toast.error({
          title: 'Blocked by prerequisites',
          description: 'Cannot complete this step until all prerequisite nodes are completed.',
        })
      } else {
        toast.error({ title: 'Could not update status', description: res.message })
      }
    }
  }

  async function handleDelete() {
    const res = await deleteNode(nodeId)
    setConfirmDelete(false)
    if (res.ok) {
      toast.success({ title: 'Step deleted', description: `"${node.title}" removed.` })
      onClose?.()
    } else {
      toast.error({ title: 'Delete failed', description: res.message })
    }
  }

  async function handleAddDep(e) {
    e.preventDefault()
    if (!selectedPrereqId) return
    setAddingDep(true)
    const res = await addDependency(nodeId, selectedPrereqId)
    setAddingDep(false)
    if (res.ok) {
      setSelectedPrereqId('')
      toast.success({ title: 'Prerequisite added' })
    } else {
      toast.error({
        title: 'Could not add prerequisite',
        description: res.message || 'Cycle or rule violation prevented adding this dependency.',
      })
    }
  }

  async function handleRemoveDep(depId) {
    const res = await removeDependency(depId)
    if (res.ok) {
      toast.success({ title: 'Prerequisite removed' })
    } else {
      toast.error({ title: 'Could not remove prerequisite', description: res.message })
    }
  }

  return (
    <div className="flex h-full flex-col bg-surface">
      {/* Header */}
      <div className="flex items-start justify-between gap-3 border-b border-line p-4">
        <div className="min-w-0 flex-1">
          {editing ? (
            <input
              type="text"
              value={form.title}
              onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
              className="field text-sm font-semibold"
              maxLength={120}
              placeholder="Step title"
            />
          ) : (
            <h3
              className={`text-base font-bold ${
                node.status === 'completed' ? 'line-through text-muted' : 'text-ink'
              }`}
            >
              {node.title}
            </h3>
          )}
        </div>
        <div className="flex items-center gap-1 shrink-0">
          {!editing ? (
            <button
              onClick={() => setEditing(true)}
              className="btn btn--ghost btn--sm"
              aria-label="Edit step details"
            >
              Edit
            </button>
          ) : null}
          <button
            onClick={onClose}
            className="btn-icon h-8 w-8 text-muted hover:text-ink"
            aria-label="Close details"
          >
            ✕
          </button>
        </div>
      </div>

      {/* Body content */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* Status switcher */}
        <div>
          <span className="field-label">Status</span>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
            {STATUS_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => handleStatusChange(opt.value)}
                className={`rounded-md2 border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                  node.status === opt.value
                    ? 'border-brand-600 bg-brand-600 text-white'
                    : 'border-control-border bg-surface text-muted hover:border-brand-300 hover:text-ink'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* Description */}
        <div>
          <span className="field-label">Description</span>
          {editing ? (
            <textarea
              value={form.description}
              onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
              className="field resize-none"
              rows={3}
              maxLength={2000}
              placeholder="Notes or resources for this step..."
            />
          ) : (
            <p className="text-sm text-muted leading-relaxed">
              {node.description || 'No description provided.'}
            </p>
          )}
        </div>

        {/* Estimated Effort */}
        <div>
          <span className="field-label">Estimated Effort</span>
          {editing ? (
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={0}
                max={10080}
                value={form.estimated_effort_minutes}
                onChange={(e) => setForm((f) => ({ ...f, estimated_effort_minutes: e.target.value }))}
                className="field w-28 text-sm"
                placeholder="Minutes"
              />
              <span className="text-xs text-muted">minutes</span>
            </div>
          ) : (
            <p className="text-sm text-muted">
              {node.estimated_effort_minutes ? `${node.estimated_effort_minutes} minutes` : 'None specified'}
            </p>
          )}
        </div>

        {/* Prerequisites */}
        <div>
          <span className="field-label">Prerequisites (Must complete first)</span>
          {nodePrereqs.length === 0 ? (
            <p className="text-xs text-muted italic">No prerequisites. This step can be started anytime.</p>
          ) : (
            <ul className="space-y-1.5">
              {nodePrereqs.map(({ depId, node: prereq }) => (
                <li
                  key={depId}
                  className="flex items-center justify-between gap-2 rounded-md2 border border-line bg-surface2 px-3 py-2 text-xs"
                >
                  <span
                    className={`truncate font-medium ${
                      prereq.status === 'completed' ? 'line-through text-muted' : 'text-ink'
                    }`}
                  >
                    {prereq.title}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveDep(depId)}
                    className="text-danger hover:underline shrink-0 text-[11px]"
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}

          {eligiblePrereqs.length > 0 && (
            <form onSubmit={handleAddDep} className="mt-3 flex gap-2">
              <select
                value={selectedPrereqId}
                onChange={(e) => setSelectedPrereqId(e.target.value)}
                className="field text-xs flex-1"
              >
                <option value="">Select a prerequisite step...</option>
                {eligiblePrereqs.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={addingDep || !selectedPrereqId}
                className="btn btn--secondary btn--sm shrink-0"
              >
                {addingDep ? '…' : 'Add'}
              </button>
            </form>
          )}
        </div>

        {/* Required by */}
        {nodeDepOf.length > 0 && (
          <div>
            <span className="field-label">Blocks other steps</span>
            <ul className="space-y-1">
              {nodeDepOf.map((n) => (
                <li key={n.id} className="text-xs text-muted flex items-center gap-1.5">
                  <span className="h-1.5 w-1.5 rounded-full bg-accent-500" />
                  <span className="truncate">{n.title}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>

      {/* Footer */}
      <div className="border-t border-line p-4 flex items-center justify-between gap-2">
        {editing ? (
          <>
            <button
              type="button"
              onClick={() => setEditing(false)}
              className="btn btn--ghost btn--sm"
              disabled={saving}
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className={`btn btn--primary btn--sm ${saving ? 'btn--loading' : ''}`}
              disabled={saving}
            >
              Save Changes
            </button>
          </>
        ) : (
          <button
            type="button"
            onClick={() => setConfirmDelete(true)}
            className="btn btn--danger btn--sm ml-auto"
          >
            Delete Step
          </button>
        )}
      </div>

      <ConfirmDialog
        open={confirmDelete}
        title="Delete step?"
        description={`"${node.title}" will be removed. Child steps will be kept and re-parented.`}
        confirmLabel="Delete"
        variant="danger"
        onConfirm={handleDelete}
        onCancel={() => setConfirmDelete(false)}
      />
    </div>
  )
}
