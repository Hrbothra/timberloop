import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { motion } from 'framer-motion'
import { useGoalStore } from '../../State/goalStore.js'
import { useToast } from '../ui/Toast.jsx'

const PRIORITY_OPTIONS = [
  { value: 1, label: 'Low' },
  { value: 2, label: 'Medium' },
  { value: 3, label: 'High' },
]

export default function GoalFormModal({ goal, onClose, onSaved }) {
  const { createGoal, updateGoal } = useGoalStore()
  const toast = useToast()
  const firstInputRef = useRef(null)
  const isEditing = !!goal

  const [form, setForm] = useState({
    title: goal?.title ?? '',
    description: goal?.description ?? '',
    category: goal?.category ?? '',
    target_date: goal?.target_date ?? '',
    priority: goal?.priority ?? 1,
  })
  const [errors, setErrors] = useState({})
  const [saving, setSaving] = useState(false)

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

  function validate() {
    const errs = {}
    const t = form.title.trim()
    if (!t) {
      errs.title = 'Title is required'
    } else if (t.length > 120) {
      errs.title = 'Title must be 120 characters or fewer'
    }

    if (form.description && form.description.length > 2000) {
      errs.description = 'Description must be 2000 characters or fewer'
    }

    if (form.category && form.category.length > 40) {
      errs.category = 'Category must be 40 characters or fewer'
    }

    if (form.target_date) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(form.target_date)) {
        errs.target_date = 'Use YYYY-MM-DD format'
      } else if (!isEditing) {
        const today = new Date().toISOString().slice(0, 10)
        if (form.target_date < today) {
          errs.target_date = 'Target date must be today or in the future'
        }
      }
    }

    return errs
  }

  async function handleSubmit(e) {
    e.preventDefault()
    const errs = validate()
    if (Object.keys(errs).length > 0) {
      setErrors(errs)
      return
    }

    setSaving(true)
    const payload = {
      title: form.title.trim(),
      description: form.description ? form.description.trim() : null,
      category: form.category ? form.category.trim() : null,
      target_date: form.target_date || null,
      priority: Number(form.priority),
    }

    const res = isEditing
      ? await updateGoal(goal.id, payload)
      : await createGoal(payload)

    setSaving(false)
    if (res.ok) {
      toast.success({
        title: isEditing ? 'Goal updated' : 'Goal created!',
        description: `"${payload.title}" has been saved.`,
      })
      onSaved?.()
    } else {
      toast.error({
        title: 'Could not save goal',
        description: res.message,
      })
    }
  }

  if (typeof document === 'undefined') return null

  return createPortal(
    <div className="dialog-overlay" onClick={onClose} role="presentation">
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="goal-form-title"
        className="dialog w-full max-w-lg"
        onClick={(e) => e.stopPropagation()}
        initial={{ opacity: 0, scale: 0.96, y: 8 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 8 }}
        transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      >
        <div className="dialog__header">
          <h2 id="goal-form-title" className="dialog__title">
            {isEditing ? 'Edit Goal' : 'New Goal'}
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

        <div className="dialog__body">
          <form id="goal-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
            <div>
              <label htmlFor="goal-title" className="field-label">
                Title <span className="text-danger">*</span>
              </label>
              <input
                id="goal-title"
                ref={firstInputRef}
                type="text"
                value={form.title}
                onChange={(e) => {
                  setForm((f) => ({ ...f, title: e.target.value }))
                  setErrors((p) => ({ ...p, title: undefined }))
                }}
                maxLength={120}
                className={`field ${errors.title ? 'field--invalid' : ''}`}
                placeholder="What do you want to achieve?"
              />
              {errors.title && <p className="field-error">{errors.title}</p>}
            </div>

            <div>
              <label htmlFor="goal-description" className="field-label">
                Description
              </label>
              <textarea
                id="goal-description"
                value={form.description}
                onChange={(e) => {
                  setForm((f) => ({ ...f, description: e.target.value }))
                  setErrors((p) => ({ ...p, description: undefined }))
                }}
                maxLength={2000}
                rows={3}
                className={`field resize-none ${errors.description ? 'field--invalid' : ''}`}
                placeholder="Why is this goal important? What are the success metrics?"
              />
              {errors.description && <p className="field-error">{errors.description}</p>}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="goal-category" className="field-label">
                  Category
                </label>
                <input
                  id="goal-category"
                  type="text"
                  value={form.category}
                  onChange={(e) => {
                    setForm((f) => ({ ...f, category: e.target.value }))
                    setErrors((p) => ({ ...p, category: undefined }))
                  }}
                  maxLength={40}
                  className={`field ${errors.category ? 'field--invalid' : ''}`}
                  placeholder="e.g. Learning, Career"
                />
                {errors.category && <p className="field-error">{errors.category}</p>}
              </div>

              <div>
                <label htmlFor="goal-target-date" className="field-label">
                  Target Date
                </label>
                <input
                  id="goal-target-date"
                  type="date"
                  value={form.target_date}
                  onChange={(e) => {
                    setForm((f) => ({ ...f, target_date: e.target.value }))
                    setErrors((p) => ({ ...p, target_date: undefined }))
                  }}
                  className={`field ${errors.target_date ? 'field--invalid' : ''}`}
                />
                {errors.target_date && <p className="field-error">{errors.target_date}</p>}
              </div>
            </div>

            <div>
              <span className="field-label">Priority</span>
              <div className="grid grid-cols-3 gap-2">
                {PRIORITY_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, priority: opt.value }))}
                    className={`rounded-md2 border py-2 text-xs font-semibold transition-colors ${
                      form.priority === opt.value
                        ? 'border-brand-600 bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-300'
                        : 'border-control-border bg-surface text-muted hover:border-brand-300 hover:text-ink'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </form>
        </div>

        <div className="dialog__footer">
          <button
            type="button"
            className="btn btn--ghost"
            onClick={onClose}
            disabled={saving}
          >
            Cancel
          </button>
          <button
            form="goal-form"
            type="submit"
            className={`btn btn--primary ${saving ? 'btn--loading' : ''}`}
            disabled={saving}
          >
            {isEditing ? 'Save Changes' : 'Create Goal'}
          </button>
        </div>
      </motion.div>
    </div>,
    document.body
  )
}
