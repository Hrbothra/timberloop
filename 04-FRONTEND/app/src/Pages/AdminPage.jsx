import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../State/api.js'
import { useToast } from '../Components/ui/Toast.jsx'

const fmtMinutes = (m) => {
  const n = Number(m) || 0
  return n >= 60 ? `${Math.floor(n / 60)}h ${n % 60}m` : `${n}m`
}
const fmtDate = (iso) => {
  if (!iso) return '—'
  const d = new Date(iso)
  return Number.isNaN(d.getTime()) ? '—' : d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' })
}

function StatCard({ label, value, hint }) {
  return (
    <div className="rounded-lg2 border border-line bg-surface p-4">
      <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-muted">{label}</p>
      <p className="mt-1 font-display text-2xl font-semibold text-ink">{value}</p>
      {hint && <p className="mt-0.5 text-xs text-faint">{hint}</p>}
    </div>
  )
}

export default function AdminPage() {
  const toast = useToast()
  const [overview, setOverview] = useState(null)
  const [users, setUsers] = useState([])
  const [activity, setActivity] = useState(null)
  const [me, setMe] = useState(null)
  const [forbidden, setForbidden] = useState(false)
  const [loading, setLoading] = useState(true)
  const [busyId, setBusyId] = useState(null)
  const [search, setSearch] = useState('')

  const load = useCallback(async (query = '') => {
    setLoading(true)
    const [ov, list, act, who] = await Promise.all([
      api.admin.overview(),
      api.admin.users({ limit: 50, search: query }),
      api.admin.activity(12),
      api.me(),
    ])
    if (ov.status === 403 || list.status === 403) {
      setForbidden(true)
    } else {
      setForbidden(false)
      setOverview(ov.ok ? ov.data : null)
      setUsers(list.ok ? list.data.users : [])
      setActivity(act.ok ? act.data : null)
    }
    setMe(who.ok ? who.data.user : null)
    setLoading(false)
  }, [])

  useEffect(() => { load() }, [load])

  async function changeRole(user, role) {
    setBusyId(user.id)
    const res = await api.admin.updateUser(user.id, { role })
    setBusyId(null)
    if (res.ok) {
      toast.success({ title: role === 'admin' ? `${user.email} is now an admin` : `${user.email} is now a regular user` })
      load(search)
    } else {
      toast.error({ title: 'Could not update role', description: res.message })
    }
  }

  function onSearch(e) {
    e.preventDefault()
    load(search.trim())
  }

  if (loading && !overview && !forbidden) {
    return (
      <div className="mx-auto w-[90vw] max-w-none py-10">
        <div className="h-8 w-56 animate-pulse rounded bg-surface2" />
        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => <div key={i} className="h-24 animate-pulse rounded-lg2 bg-surface2" />)}
        </div>
      </div>
    )
  }

  if (forbidden) {
    return (
      <div className="mx-auto max-w-xl px-4 py-16 text-center sm:px-6">
        <p className="eyebrow mb-2">Admin</p>
        <h1 className="font-display text-3xl font-semibold text-ink">Admins only</h1>
        <p className="mt-2 text-sm text-muted">Your account does not have admin access. Sign in with the admin account to view this panel.</p>
        <Link to="/dashboard" className="btn btn--primary mt-6 inline-flex">Back to dashboard</Link>
      </div>
    )
  }

  const t = overview?.totals || {}
  const maxMinutes = Math.max(1, ...(overview?.daily || []).map((d) => d.minutes))
  const nodePct = t.roadmapNodes ? Math.round(((t.roadmapNodesDone || 0) / t.roadmapNodes) * 100) : 0

  return (
    <div className="min-h-screen bg-canvas">
      <div className="mx-auto w-[90vw] max-w-none py-6">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="eyebrow mb-1">Admin</p>
            <h1 className="font-display text-2xl font-bold text-ink sm:text-3xl">Operations overview</h1>
            <p className="mt-1 text-sm text-muted">Signed in as {me?.email || 'admin'} · live data from the seeded workspace.</p>
          </div>
          <button type="button" className="btn btn--secondary btn--sm" onClick={() => load(search.trim())}>Refresh</button>
        </div>

        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard label="Users" value={t.users ?? 0} hint={`${t.admins ?? 0} admin${t.admins === 1 ? '' : 's'}`} />
          <StatCard label="Focus time" value={fmtMinutes(t.focusMinutes)} hint={`${t.completedSessions ?? 0} completed sessions`} />
          <StatCard label="Trees planted" value={t.trees ?? 0} hint={`${t.activeSessions ?? 0} session in progress`} />
          <StatCard label="Goals" value={t.goals ?? 0} hint={`${t.roadmaps ?? 0} roadmaps · ${nodePct}% steps done`} />
          <StatCard label="Roadmap steps" value={`${t.roadmapNodesDone ?? 0}/${t.roadmapNodes ?? 0}`} hint="completed / total" />
          <StatCard label="Coach messages" value={t.messages ?? 0} hint="chat history" />
          <StatCard label="Shop purchases" value={t.purchases ?? 0} hint="unlocked items" />
          <StatCard label="Total sessions" value={t.sessions ?? 0} hint="including partial and failed" />
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1.4fr,1fr]">
          <section className="min-w-0 rounded-lg2 border border-line bg-surface p-4 sm:p-5">
            <div className="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <h2 className="font-display text-lg font-semibold text-ink">Focus minutes · last 7 days</h2>
              <span className="text-xs text-muted">all users</span>
            </div>
            <div className="flex h-40 items-end gap-1.5 sm:gap-3" role="img" aria-label="Focus minutes over the last 7 days">
              {(overview?.daily || []).map((d) => (
                <div key={d.day} className="flex min-w-0 flex-1 flex-col items-center gap-1.5">
                  <span className="text-[9px] font-semibold text-muted sm:text-[10px]">{d.minutes}m</span>
                  <div className="flex w-full items-end justify-center" style={{ height: '100px' }}>
                    <div
                      className="w-4 max-w-full rounded-t-md bg-brand-600/80 transition-all sm:w-7"
                      style={{ height: `${Math.max(4, (d.minutes / maxMinutes) * 100)}%` }}
                      title={`${d.day}: ${d.minutes} min across ${d.sessions} sessions`}
                    />
                  </div>
                  <span className="text-[9px] text-faint sm:text-[10px]">{new Date(`${d.day}T00:00:00Z`).toLocaleDateString(undefined, { weekday: 'short', timeZone: 'UTC' })}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 border-t border-line pt-4">
              <h3 className="mb-2 text-xs font-semibold uppercase tracking-[0.1em] text-muted">Top users by XP</h3>
              <ul className="space-y-1.5">
                {(overview?.topUsers || []).map((u, i) => (
                  <li key={u.id} className="flex items-center justify-between gap-3 text-sm">
                    <span className="flex min-w-0 items-center gap-1.5">
                      <span className="shrink-0 text-xs font-semibold text-faint">#{i + 1}</span>
                      <span className="truncate text-ink">{u.email}</span>
                      {u.role === 'admin' && <span className="chip chip--accent shrink-0 text-[10px]">admin</span>}
                    </span>
                    <span className="shrink-0 text-xs text-muted">{u.xp} XP · {u.sessions} sessions</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="min-w-0 rounded-lg2 border border-line bg-surface p-4 sm:p-5">
            <h2 className="mb-3 font-display text-lg font-semibold text-ink">Recent admin activity</h2>
            <ul className="space-y-2.5">
              {(activity?.events || []).slice(0, 8).map((ev) => (
                <li key={ev.id} className="flex items-start justify-between gap-3 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-medium text-ink">{ev.event_type.replace(/[._]/g, ' ')}</p>
                    <p className="truncate text-faint">{ev.email || 'system'}</p>
                  </div>
                  <span className="shrink-0 text-faint">{fmtDate(ev.created_at)}</span>
                </li>
              ))}
              {(!activity?.events || activity.events.length === 0) && <li className="text-xs text-muted">No audit events yet.</li>}
            </ul>
          </section>
        </div>

        <section className="mt-6 min-w-0 rounded-lg2 border border-line bg-surface p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold text-ink">Users</h2>
            <form onSubmit={onSearch} className="flex w-full items-center gap-2 sm:w-auto">
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search email or username"
                aria-label="Search users"
                className="w-full min-w-0 flex-1 rounded-full border border-control-border bg-surface2/60 px-3 py-1.5 text-xs text-ink placeholder:text-faint focus:outline-none focus:ring-2 focus:ring-brand-500 sm:w-56 sm:flex-none"
              />
              <button type="submit" className="btn btn--secondary btn--sm shrink-0">Search</button>
            </form>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-[11px] uppercase tracking-[0.08em] text-muted">
                  <th className="py-2 pr-3 font-semibold">User</th>
                  <th className="py-2 pr-3 font-semibold">Role</th>
                  <th className="py-2 pr-3 font-semibold">XP</th>
                  <th className="py-2 pr-3 font-semibold">Sessions</th>
                  <th className="py-2 pr-3 font-semibold">Focus</th>
                  <th className="py-2 pr-3 font-semibold">Trees</th>
                  <th className="py-2 pr-3 font-semibold">Goals</th>
                  <th className="py-2 pr-3 font-semibold">Last active</th>
                  <th className="py-2 font-semibold">Action</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => (
                  <tr key={u.id} className="border-b border-line/60 last:border-0">
                    <td className="py-2.5 pr-3">
                      <p className="font-medium text-ink">{u.email}</p>
                      <p className="text-xs text-faint">{u.username}</p>
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className={`chip ${u.role === 'admin' ? 'chip--accent' : 'chip--muted'}`}>{u.role}</span>
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums text-ink">{u.xp}</td>
                    <td className="py-2.5 pr-3 tabular-nums text-muted">{u.completedSessions}/{u.sessions}</td>
                    <td className="py-2.5 pr-3 text-muted">{fmtMinutes(u.focusMinutes)}</td>
                    <td className="py-2.5 pr-3 tabular-nums text-muted">{u.trees}</td>
                    <td className="py-2.5 pr-3 tabular-nums text-muted">{u.goals}</td>
                    <td className="py-2.5 pr-3 text-xs text-muted">{fmtDate(u.lastSessionAt)}</td>
                    <td className="py-2.5">
                      {me?.id === u.id ? (
                        <span className="text-xs text-faint">You</span>
                      ) : (
                        <button
                          type="button"
                          disabled={busyId === u.id}
                          onClick={() => changeRole(u, u.role === 'admin' ? 'user' : 'admin')}
                          className="btn btn--secondary btn--sm"
                        >
                          {busyId === u.id ? 'Saving…' : u.role === 'admin' ? 'Make user' : 'Make admin'}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
                {users.length === 0 && (
                  <tr><td colSpan={9} className="py-6 text-center text-sm text-muted">No users match that search.</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </section>

        <section className="mt-6 rounded-lg2 border border-line bg-surface p-5">
          <h2 className="mb-3 font-display text-lg font-semibold text-ink">Recent focus sessions</h2>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead>
                <tr className="border-b border-line text-[11px] uppercase tracking-[0.08em] text-muted">
                  <th className="py-2 pr-3 font-semibold">User</th>
                  <th className="py-2 pr-3 font-semibold">Intent</th>
                  <th className="py-2 pr-3 font-semibold">Minutes</th>
                  <th className="py-2 pr-3 font-semibold">Outcome</th>
                  <th className="py-2 pr-3 font-semibold">XP</th>
                  <th className="py-2 font-semibold">Ended</th>
                </tr>
              </thead>
              <tbody>
                {(activity?.sessions || []).slice(0, 10).map((s) => (
                  <tr key={s.id} className="border-b border-line/60 last:border-0">
                    <td className="py-2 pr-3 text-ink">{s.email}</td>
                    <td className="py-2 pr-3 text-muted">{s.intent || s.mode}</td>
                    <td className="py-2 pr-3 tabular-nums text-muted">{s.activeMinutes}/{s.requestedMinutes}</td>
                    <td className="py-2 pr-3">
                      <span className={`chip ${s.outcome === 'completed' ? 'chip--success' : s.outcome ? 'chip--muted' : 'chip--accent'}`}>{s.outcome || s.status}</span>
                    </td>
                    <td className="py-2 pr-3 tabular-nums text-muted">{s.xpAwarded}</td>
                    <td className="py-2 text-xs text-muted">{fmtDate(s.endedAt || s.startedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  )
}
