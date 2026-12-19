import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../../State/api.js'
import { useAppStore } from '../../State/useAppStore.js'
import { useServerStore } from '../../State/serverStore.js'

/**
 * SessionGoalPicker — lets the user link an active Goal directly inside the
 * Focus Studio setup without needing to leave the timer page.
 */
export default function SessionGoalPicker() {
  const linked = useServerStore((s) => s.linked)
  const activeFocusTarget = useAppStore((s) => s.activeFocusTarget)
  const setActiveFocusTarget = useAppStore((s) => s.setActiveFocusTarget)
  const clearActiveFocusTarget = useAppStore((s) => s.clearActiveFocusTarget)

  const [goals, setGoals] = useState([])
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    if (!linked) return undefined
    let active = true
    api.listGoals({ status: 'active', limit: 15 }).then((res) => {
      if (!active) return
      if (res.ok && Array.isArray(res.data?.goals)) {
        setGoals(res.data.goals)
      }
      setLoaded(true)
    })
    return () => {
      active = false
    }
  }, [linked])

  if (!linked || (!loaded && !activeFocusTarget)) return null
  if (goals.length === 0 && !activeFocusTarget) return null

  return (
    <div className="rounded-xl border border-line/80 bg-surface/90 p-4 shadow-card backdrop-blur-sm">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wider text-faint">Linked goal / step</p>
        <Link to="/goals" className="text-xs font-semibold text-primary-700 dark:text-primary-300 hover:underline">
          Manage goals →
        </Link>
      </div>

      {activeFocusTarget ? (
        <div className="flex items-center justify-between gap-2 rounded-lg2 border border-primary-300/60 bg-primary-50/50 px-3 py-2 dark:border-primary-700/40 dark:bg-primary-900/20">
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-primary-700 dark:text-primary-300">
              {activeFocusTarget.type === 'step' ? 'Roadmap step' : activeFocusTarget.type === 'method' ? 'Method' : 'Goal'}
            </span>
            <p className="truncate text-sm font-semibold text-ink">{activeFocusTarget.title}</p>
          </div>
          <button
            type="button"
            onClick={clearActiveFocusTarget}
            className="btn btn--ghost btn--sm shrink-0"
          >
            Unlink
          </button>
        </div>
      ) : (
        <select
          value=""
          onChange={(e) => {
            const g = goals.find((item) => item.id === e.target.value)
            if (g) setActiveFocusTarget({ type: 'goal', id: g.id, title: g.title })
          }}
          className="field text-sm"
          aria-label="Link an active goal to this session"
        >
          <option value="">Attach an active goal (optional)…</option>
          {goals.map((g) => (
            <option key={g.id} value={g.id}>
              {g.title}
            </option>
          ))}
        </select>
      )}
    </div>
  )
}
