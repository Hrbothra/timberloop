import { useState } from 'react'

export default function SessionTasks({
  tasks,
  pinnedTaskId,
  onPinTask,
  onAdd,
  onToggle,
  onRemove,
  onClearCompleted,
  dark,
  faintClass,
}) {
  const [newTaskText, setNewTaskText] = useState('')

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!newTaskText.trim()) return
    onAdd(newTaskText)
    setNewTaskText('')
  }

  return (
    <div className="w-full rounded-xl border border-line/80 bg-surface/90 p-4 sm:p-5 shadow-card backdrop-blur-sm">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-semibold text-ink">Focus intention</h2>
          <p className="text-xs text-muted">Pin one task to display inside your mini window &amp; Zen view.</p>
        </div>
        <button
          type="button"
          onClick={onClearCompleted}
          disabled={!tasks.some((t) => t.completed)}
          className="text-xs font-medium text-muted hover:text-ink disabled:opacity-40 disabled:cursor-not-allowed"
        >
          Clear done
        </button>
      </div>

      <form onSubmit={handleSubmit} className="mb-3 flex items-center gap-2">
        <input
          type="text"
          value={newTaskText}
          onChange={(e) => setNewTaskText(e.target.value)}
          placeholder="What are you finishing in this block?"
          aria-label="Add a task"
          className="field flex-1"
        />
        <button type="submit" className="btn btn--primary btn--sm shrink-0">
          Add
        </button>
      </form>

      {tasks.length === 0 ? (
        <p className={`py-4 text-center text-xs ${dark ? faintClass : 'text-muted'}`}>
          No tasks queued yet. Add one above or pick a roadmap step.
        </p>
      ) : (
        <ul className="space-y-2">
          {tasks.map((task) => {
            const isPinned = pinnedTaskId === task.id && !task.completed
            return (
              <li
                key={task.id}
                className={`flex items-center gap-2 rounded-lg2 border px-3 py-2 transition-colors ${
                  isPinned
                    ? 'border-primary-400 bg-primary-50/50 dark:border-primary-600/60 dark:bg-primary-900/20'
                    : 'border-line bg-surface2/50 hover:border-control-border'
                }`}
              >
                <label className="check-wrap min-w-0 flex-1">
                  <input
                    type="checkbox"
                    checked={task.completed}
                    onChange={() => onToggle(task.id)}
                    aria-label={`${task.completed ? 'Mark as incomplete' : 'Mark as complete'}: ${task.text}`}
                  />
                  <span className="check-box shrink-0" aria-hidden="true" />
                  <span className={`truncate text-sm ${task.completed ? 'line-through text-faint' : 'text-ink'}`}>
                    {task.text}
                  </span>
                </label>

                {onPinTask && !task.completed && (
                  <button
                    type="button"
                    onClick={() => onPinTask(isPinned ? null : task.id)}
                    aria-pressed={isPinned}
                    title={isPinned ? 'Unpin active task' : 'Pin as current focus'}
                    className={`rounded-md px-2 py-1 text-[11px] font-semibold transition-colors ${
                      isPinned
                        ? 'bg-primary-600 text-white'
                        : 'text-muted hover:bg-surface hover:text-ink'
                    }`}
                  >
                    {isPinned ? 'Pinned' : 'Pin'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => onRemove(task.id)}
                  aria-label={`Remove ${task.text}`}
                  className="btn-icon h-8 w-8 shrink-0 text-muted hover:text-danger"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                    <path d="M18 6L6 18M6 6l12 12" />
                  </svg>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
