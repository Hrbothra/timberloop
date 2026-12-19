import { useState, useEffect, useCallback, useMemo } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import TreeArt from '../Components/TreeArt.jsx'
import { api } from '../State/api.js'
import { getSpecies, SPECIES } from '../State/species.js'
import { computeStreak, formatRating, getLevelDetails } from '../Utils/analytics.js'
import { formatDuration, formatDate, DATE_LONG } from '../Utils/time.js'

export default function UserProfilePage() {
  const { userId } = useParams()
  const navigate = useNavigate()
  const [profile, setProfile] = useState(null)
  const [trees, setTrees] = useState([])
  const [sessions, setSessions] = useState([])
  const [ranking, setRanking] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [activeTab, setActiveTab] = useState('overview')

  const fetchProfile = useCallback(async () => {
    setLoading(true)
    setError(null)
    const [profileRes, treesRes, sessionsRes, rankingRes] = await Promise.all([
      api.userProfile(userId),
      api.userTrees(userId),
      api.userSessions(userId),
      api.leaderboard({ orderBy: 'rating', limit: 100, offset: 0 }),
    ])

    if (!profileRes.ok) {
      setError(profileRes.status === 404 ? 'User not found.' : profileRes.message || 'Failed to load profile.')
      setLoading(false)
      return
    }

    setProfile(profileRes.data)
    setTrees(treesRes.ok ? treesRes.data?.trees || [] : [])
    setSessions(sessionsRes.ok ? sessionsRes.data?.sessions || [] : [])

    if (rankingRes.ok && Array.isArray(rankingRes.data?.leaderboard)) {
      const idx = rankingRes.data.leaderboard.findIndex((e) => e.userId === userId)
      if (idx >= 0) {
        setRanking({
          rank: idx + 1,
          rating: rankingRes.data.leaderboard[idx].rating,
          totalPlayers: rankingRes.data.totalPlayers || rankingRes.data.leaderboard.length,
        })
      }
    }
    setLoading(false)
  }, [userId])

  useEffect(() => {
    fetchProfile()
  }, [fetchProfile])

  const level = useMemo(() => getLevelDetails(profile?.xp || 0), [profile?.xp])
  const totalMinutes = useMemo(
    () => sessions.reduce((sum, s) => sum + (s.active_focus_seconds || 0) / 60, 0),
    [sessions],
  )
  const completedSessions = useMemo(
    () => sessions.filter((s) => s.outcome === 'completed').length,
    [sessions],
  )
  const streak = useMemo(() => computeStreak(sessions), [sessions])

  const speciesDetails = useMemo(() => {
    const counts = new Map()
    for (const t of trees) {
      const id = t.species_id || t.speciesId || 'oak'
      counts.set(id, (counts.get(id) || 0) + 1)
    }
    return Array.from(counts.entries()).map(([id, count]) => ({
      ...getSpecies(id),
      count,
    }))
  }, [trees])

  const modeBreakdown = useMemo(() => {
    const modes = {}
    for (const s of sessions) {
      if (s.outcome !== 'completed') continue
      const mode = s.mode || 'pomodoro'
      if (!modes[mode]) modes[mode] = { count: 0, totalMinutes: 0 }
      modes[mode].count += 1
      modes[mode].totalMinutes += (s.active_focus_seconds || 0) / 60
    }
    return Object.entries(modes).map(([mode, data]) => ({
      mode,
      ...data,
      avgMinutes: data.count > 0 ? Math.round(data.totalMinutes / data.count) : 0,
    }))
  }, [sessions])

  if (loading) {
    return (
      <div className="page space-y-4">
        <div className="skeleton h-20 w-72" />
        <div className="grid gap-4 sm:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="skeleton skeleton--card h-28" />
          ))}
        </div>
      </div>
    )
  }

  if (error || !profile) {
    return (
      <div className="page">
        <button type="button" onClick={() => navigate(-1)} className="btn btn--ghost btn--sm mb-6">
          ← Back
        </button>
        <div className="panel panel--padded max-w-lg text-center">
          <p className="text-sm font-semibold text-danger">{error || 'Profile unavailable'}</p>
          <button type="button" onClick={fetchProfile} className="btn btn--primary btn--sm mt-4">
            Try again
          </button>
        </div>
      </div>
    )
  }

  const ratingInfo = formatRating(ranking?.rating ?? 1000)

  return (
    <div className="page">
      <button type="button" onClick={() => navigate(-1)} className="btn btn--ghost btn--sm mb-6">
        ← Back to Leaderboard
      </button>

      <header className="mb-8 flex flex-col gap-6 sm:flex-row sm:items-start">
        <div className="flex items-center gap-4">
          <div className="flex h-20 w-20 shrink-0 items-center justify-center rounded-xl bg-primary-100 text-2xl font-bold text-primary-700 dark:bg-primary-900/40 dark:text-primary-200">
            {profile.username?.charAt(0).toUpperCase() || '?'}
          </div>
          <div className="min-w-0">
            <h1 className="truncate font-display text-3xl font-bold text-ink">{profile.username}</h1>
            <p className="mt-1 text-sm text-muted">
              {profile.joined_at ? `Joined ${formatDate(profile.joined_at, DATE_LONG)}` : 'Timberloop member'}
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <span className={`chip chip--muted ${ratingInfo.color}`}>
                {ratingInfo.icon} {ratingInfo.tier}
              </span>
              {ranking && (
                <span className="text-xs font-medium text-muted tabular-nums">
                  Rank #{ranking.rank} of {ranking.totalPlayers.toLocaleString()}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="sm:ml-auto">
          <Link to="/ranked" className="btn btn--secondary btn--sm">
            Leaderboard
          </Link>
        </div>
      </header>

      <div className="tabs mb-6 max-w-lg" role="tablist" aria-label="Profile sections">
        {[
          { id: 'overview', label: 'Overview' },
          { id: 'forest', label: 'Forest' },
          { id: 'stats', label: 'Analytics' },
          { id: 'sessions', label: 'Sessions' },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={activeTab === tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`tabs__item ${activeTab === tab.id ? 'tabs__item--active' : ''}`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {activeTab === 'overview' && (
        <div className="space-y-8">
          <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5" aria-label="Key statistics">
            {[
              { label: 'Total XP', value: (profile.xp || 0).toLocaleString() },
              { label: 'Focus Time', value: formatDuration(Math.round(totalMinutes)) },
              { label: 'Sessions', value: completedSessions.toLocaleString() },
              { label: 'Day Streak', value: `${streak}d` },
              { label: 'Species', value: `${speciesDetails.length} / ${SPECIES.length}` },
            ].map((s) => (
              <div key={s.label} className="panel panel--padded">
                <span className="metric__label">{s.label}</span>
                <p className="metric__value mt-1 tabular-nums">{s.value}</p>
              </div>
            ))}
          </section>

          <section className="panel panel--padded">
            <div className="mb-2 flex items-center justify-between">
              <h2 className="eyebrow">Level Progress</h2>
              <span className="text-sm font-semibold text-primary-700 dark:text-primary-300">
                Level {level.level} · {level.title}
              </span>
            </div>
            <div className="progress">
              <div
                className="progress__fill progress__fill--brand"
                style={{ width: `${Math.round(level.progress * 100)}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-muted">
              {(profile.xp || 0).toLocaleString()} / {level.nextXp.toLocaleString()} XP toward Level {level.nextLevel} ({level.nextTitle})
            </p>
          </section>
        </div>
      )}

      {activeTab === 'forest' && (
        <div className="space-y-6">
          {speciesDetails.length === 0 ? (
            <div className="empty-state">
              <p className="empty-state__title">No trees planted yet</p>
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {speciesDetails.map((species) => (
                <article key={species.id} className="panel panel--padded flex flex-col items-center gap-2 text-center">
                  <TreeArt species={species.id} stage="mature" className="h-20 w-20" />
                  <h3 className="text-sm font-semibold text-ink">{species.name}</h3>
                  <p className="text-xs text-muted tabular-nums">
                    {species.count} tree{species.count !== 1 ? 's' : ''}
                  </p>
                  <span className="chip chip--muted capitalize">{species.rarity}</span>
                </article>
              ))}
            </div>
          )}
        </div>
      )}

      {activeTab === 'stats' && (
        <div className="panel overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="border-b border-line bg-surface2/70">
                <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted">Mode</th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-muted">Count</th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-muted">Total</th>
                <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-muted">Avg</th>
              </tr>
            </thead>
            <tbody>
              {modeBreakdown.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center text-sm text-muted">No completed sessions yet.</td>
                </tr>
              ) : (
                modeBreakdown.map((row) => (
                  <tr key={row.mode} className="border-b border-line/70 last:border-b-0">
                    <td className="px-4 py-3 text-sm font-medium capitalize text-ink">{row.mode}</td>
                    <td className="px-4 py-3 text-right font-mono text-sm tabular-nums text-ink">{row.count}</td>
                    <td className="px-4 py-3 text-right font-mono text-sm tabular-nums text-ink">{formatDuration(Math.round(row.totalMinutes))}</td>
                    <td className="px-4 py-3 text-right font-mono text-sm tabular-nums text-muted">{formatDuration(row.avgMinutes)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {activeTab === 'sessions' && (
        <div className="panel overflow-hidden">
          {sessions.length === 0 ? (
            <div className="p-8 text-center text-sm text-muted">No sessions recorded.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-line bg-surface2/70">
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted">Date</th>
                    <th className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wider text-muted">Mode</th>
                    <th className="px-4 py-3 text-center text-xs font-semibold uppercase tracking-wider text-muted">Outcome</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-muted">Duration</th>
                    <th className="px-4 py-3 text-right text-xs font-semibold uppercase tracking-wider text-muted">XP</th>
                  </tr>
                </thead>
                <tbody>
                  {sessions.slice(0, 20).map((s) => (
                    <tr key={s.id} className="border-b border-line/70 last:border-b-0 hover:bg-surface2/40">
                      <td className="px-4 py-3 text-sm text-ink">{formatDate(s.started_at, DATE_LONG)}</td>
                      <td className="px-4 py-3 text-sm capitalize text-muted">{s.mode || 'pomodoro'}</td>
                      <td className="px-4 py-3 text-center">
                        <span className={`chip ${s.outcome === 'completed' ? 'chip--success' : 'chip--muted'}`}>
                          {s.outcome || s.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-sm tabular-nums text-ink">
                        {formatDuration(Math.round((s.active_focus_seconds || 0) / 60))}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-sm tabular-nums text-success">
                        +{s.xp_awarded || 0}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
