/**
 * AccountPage.jsx — Personal space, fully featured.
 *
 * Profile management, session analytics, species collection, activity
 * heatmap, focus goals, and session history — all backed by real stores.
 * No fabricated data.
 *
 * // ui-ux-pro-max skill: account/profile layout, §Layout
 * // framer-motion-react skill: motion not used here (accessibility-first)
 */
import React, { useState, useMemo, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { api } from '../State/api.js'
import { unlinkServer } from '../State/serverSync.js'
import { useServerStore } from '../State/serverStore.js'
import { useUserStore } from '../State/userStore.js'
import { useForestStore, SPECIES_CATALOG } from '../State/forestStore.js'
import { useShopStore } from '../State/shopStore.js'
import { cosmeticTitle } from '../State/cosmetics.js'
import { useStatsStore } from '../State/statsStore.js'
import { formatDuration, formatDate, DATE_LONG } from '../Utils/time.js'
import ActivityHeatmap from '../Components/Account/ActivityHeatmap.jsx'
import WeeklyChart from '../Components/Account/WeeklyChart.jsx'
import SessionTimeline from '../Components/Account/SessionTimeline.jsx'
import SpeciesShowcase from '../Components/Account/SpeciesShowcase.jsx'
import TimeDistribution from '../Components/Account/TimeDistribution.jsx'
import FocusGoalCard from '../Components/Account/FocusGoalCard.jsx'
import AchievementsPanel from '../Components/Account/AchievementsPanel.jsx'

/* ── Streak calculation ────────────────────────────────────────────────────── */
function computeStreak(sessions) {
  if (!sessions.length) return 0
  const dayCounts = {}
  sessions.forEach((s) => {
    if (s.outcome !== 'completed') return
    const d = new Date(s.startedAt).toDateString()
    dayCounts[d] = (dayCounts[d] || 0) + 1
  })
  const days = Object.keys(dayCounts).sort((a, b) => new Date(b) - new Date(a))
  let streak = 0
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  for (const day of days) {
    const diff = Math.floor((today - new Date(day)) / 86400000)
    if (diff === streak) streak++
    else break
  }
  return streak
}

/* ── Level system ──────────────────────────────────────────────────────────── */
const LEVELS = [
  { level: 1, xp: 0, title: 'Seedling' },
  { level: 2, xp: 200, title: 'Sprout' },
  { level: 3, xp: 600, title: 'Sapling' },
  { level: 4, xp: 1200, title: 'Young Tree' },
  { level: 5, xp: 2000, title: 'Mature Tree' },
  { level: 6, xp: 3000, title: 'Ancient Oak' },
  { level: 7, xp: 4500, title: 'Forest Elder' },
]

function getLevel(xp) {
  let current = LEVELS[0]
  for (const l of LEVELS) {
    if (xp >= l.xp) current = l
    else break
  }
  const next = LEVELS.find((l) => l.xp > xp) || null
  return {
    ...current,
    nextXp: next?.xp || null,
    nextTitle: next?.title || null,
    progress: next ? (xp - current.xp) / (next.xp - current.xp) : 1,
  }
}

/* ── Emoji-free inline SVG icons ─────────────────────────────────────────── */
const Icons = {
  tree: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3c-4 3.2-6 7-6 10a6 6 0 0 0 12 0c0-2.4-1.3-4.9-3.4-6.8" />
      <path d="M12 21v-4" />
    </svg>
  ),
  clock: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <path d="M12 6v6l4 2" />
    </svg>
  ),
  streak: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M13 2 3 14h9l-1 8 10-12h-9l1-8" />
    </svg>
  ),
  sparkle: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 2l2.4 7.2L22 12l-7.6 2.8L12 22l-2.4-7.2L2 12l7.6-2.8z" />
    </svg>
  ),
  target: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="10" />
      <circle cx="12" cy="12" r="6" />
      <circle cx="12" cy="12" r="2" />
    </svg>
  ),
  leaf: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 20A7 7 0 0 1 9.8 6.9C15.5 4.9 17 3.5 19 2c1 2 2 4.5 1 8-1 3.5-4 5.5-7 6.5" />
      <path d="M10.7 20.7c2.8-1.2 4.3-4.5 4.3-7.7" />
    </svg>
  ),
  check: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 13l4 4L19 7" />
    </svg>
  ),
  signOut: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
      <polyline points="16 17 21 12 16 7" />
      <line x1="21" y1="12" x2="9" y2="12" />
    </svg>
  ),
  edit: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
    </svg>
  ),
  cancel: (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 6L6 18M6 6l12 12" />
    </svg>
  ),
  barChart: (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="12" width="4" height="9" rx="1" />
      <rect x="10" y="7" width="4" height="14" rx="1" />
      <rect x="17" y="3" width="4" height="18" rx="1" />
    </svg>
  ),
}

/* ── Profile inline edit ──────────────────────────────────────────────────── */
function ProfileSection() {
  const displayName = useUserStore((s) => s.displayName)
  const avatarInitial = useUserStore((s) => s.avatarInitial)
  const joinedAt = useUserStore((s) => s.joinedAt)
  const setDisplayName = useUserStore((s) => s.setDisplayName)
  const setAvatarInitial = useUserStore((s) => s.setAvatarInitial)
  const signOut = useUserStore((s) => s.signOut)
  const equippedCosmetic = useShopStore((s) => s.equippedCosmetic) || null
  const equippedTitle = cosmeticTitle(equippedCosmetic)
  const navigate = useNavigate()

  // Sign out for real: revoke the server session (best-effort), forget the
  // server-derived state, clear the local identity, then leave the protected
  // area. Previously sign-out left the user stranded on /account.
  const handleSignOut = useCallback(async () => {
    if (!window.confirm('Sign out of this account?')) return
    try {
      await api.logout()
    } catch {
      /* offline — still sign out locally */
    }
    unlinkServer()
    signOut()
    navigate('/login', { replace: true })
  }, [signOut, navigate])

  const [editing, setEditing] = useState(false)
  const [editName, setEditName] = useState(displayName || '')
  const [editInitial, setEditInitial] = useState(avatarInitial || '')
  const [error, setError] = useState('')

  const handleSave = useCallback(() => {
    const name = editName.trim()
    if (!name) {
      setError('Display name cannot be empty')
      return
    }
    if (name.length > 30) {
      setError('Display name must be 30 characters or fewer')
      return
    }
    setDisplayName(name)
    if (editInitial.trim()) setAvatarInitial(editInitial.trim().slice(0, 2).toUpperCase())
    setEditing(false)
    setError('')
  }, [editName, editInitial, setDisplayName, setAvatarInitial])

  const handleCancel = useCallback(() => {
    setEditName(displayName || '')
    setEditInitial(avatarInitial || '')
    setEditing(false)
    setError('')
  }, [displayName, avatarInitial])

  return (
    <header className="flex flex-col sm:flex-row sm:items-start gap-6 mb-8">
      <div className="flex items-center gap-4">
        <div
          className="flex h-16 w-16 items-center justify-center rounded-xl bg-brand-200 text-brand-700 text-xl font-bold shrink-0"
          aria-hidden="true"
        >
          {editing ? (editInitial || '??') : (avatarInitial || '??')}
        </div>
        <div className="min-w-0">
          {editing ? (
            <div className="space-y-2" role="group" aria-label="Edit profile">
              <input
                type="text"
                value={editName}
                onChange={(e) => { setEditName(e.target.value); setError('') }}
                className="field w-full sm:w-64"
                placeholder="Your display name"
                maxLength={30}
                aria-label="Display name"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  value={editInitial}
                  onChange={(e) => setEditInitial(e.target.value.slice(0, 2))}
                  className="field w-20"
                  placeholder="Initials"
                  maxLength={2}
                  aria-label="Avatar initials"
                />
                <button
                  onClick={handleSave}
                  className="btn btn--primary btn--sm"
                  aria-label="Save profile"
                >
                  {Icons.check} Save
                </button>
                <button
                  onClick={handleCancel}
                  className="btn btn--ghost btn--sm"
                  aria-label="Cancel editing"
                >
                  {Icons.cancel} Cancel
                </button>
              </div>
              {error && <p className="field-error">{error}</p>}
            </div>
          ) : (
            <>
              <h1 className="text-3xl font-bold text-ink flex items-center gap-2">
                {displayName || 'Traveler'}
              </h1>
              {equippedTitle && (
                <span className="chip chip--accent mt-1 inline-block text-[11px]">{equippedTitle}</span>
              )}
              <p className="mt-1 text-sm text-muted">
                {joinedAt ? `Joined ${formatDate(joinedAt, DATE_LONG)}` : 'New account'}
              </p>
            </>
          )}
        </div>
      </div>

      <div className="sm:ml-auto flex items-center gap-2">
        {!editing && (
          <button
            onClick={() => setEditing(true)}
            className="btn btn--ghost btn--sm"
            aria-label="Edit profile"
          >
            {Icons.edit} Edit
          </button>
        )}
        <button
          onClick={handleSignOut}
          className="btn btn--ghost btn--sm"
          aria-label="Sign out"
        >
          {Icons.signOut} Sign out
        </button>
      </div>
    </header>
  )
}

/* ── Stats Overview ───────────────────────────────────────────────────────── */
function StatsOverview({ xp, streak, completedCount, totalMinutes, ownedSpeciesCount, totalSpecies }) {
  const stats = [
    { label: 'Total XP', value: xp.toLocaleString(), icon: Icons.sparkle, color: 'text-accent-600' },
    { label: 'Focus time', value: formatDuration(totalMinutes), icon: Icons.clock, color: 'text-brand-600' },
    { label: 'Sessions', value: completedCount.toLocaleString(), icon: Icons.tree, color: 'text-success' },
    { label: 'Day streak', value: streak.toString(), icon: Icons.streak, color: 'text-accent-600' },
    { label: 'Species', value: `${ownedSpeciesCount} / ${totalSpecies}`, icon: Icons.leaf, color: 'text-brand-600' },
  ]

  return (
    <section aria-label="Key statistics" className="mb-8">
      <h2 className="eyebrow mb-4">Overview</h2>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {stats.map((s) => (
          <div
            key={s.label}
            className="panel panel--padded flex flex-col gap-1"
          >
            <div className="flex items-center gap-1.5">
              <span className={s.color}>{s.icon}</span>
              <span className="metric__label">{s.label}</span>
            </div>
            <span className="metric__value">{s.value}</span>
          </div>
        ))}
      </div>
    </section>
  )
}

/* ── Data & privacy: export or delete the account ─────────────────────────── */
function DataPrivacySection() {
  const navigate = useNavigate()
  const signOut = useUserStore((s) => s.signOut)
  const [busy, setBusy] = useState(null)
  const [error, setError] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [confirmText, setConfirmText] = useState('')

  const handleExport = useCallback(async () => {
    if (busy) return
    setBusy('export')
    setError('')
    try {
      const r = await api.exportAccount()
      if (!r.ok) {
        setError(r.message || 'Could not export your data.')
        return
      }
      const blob = new Blob([JSON.stringify(r.data, null, 2)], { type: 'application/json' })
      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = url
      link.download = `timberloop-export-${new Date().toISOString().slice(0, 10)}.json`
      document.body.appendChild(link)
      link.click()
      link.remove()
      URL.revokeObjectURL(url)
    } catch {
      setError('Could not export your data.')
    } finally {
      setBusy(null)
    }
  }, [busy])

  const handleDelete = useCallback(async () => {
    if (busy) return
    if (confirmText.trim().toUpperCase() !== 'DELETE') {
      setError('Type DELETE to confirm account deletion.')
      return
    }
    setBusy('delete')
    setError('')
    try {
      const r = await api.deleteAccount()
      if (!r.ok) {
        setError(r.message || 'Could not delete the account.')
        return
      }
      unlinkServer()
      signOut()
      navigate('/login', { replace: true })
    } catch {
      setError('Could not delete the account.')
    } finally {
      setBusy(null)
    }
  }, [busy, confirmText, navigate, signOut])

  return (
    <section aria-label="Data and privacy">
      <h2 className="eyebrow mb-4">Data &amp; privacy</h2>
      <div className="panel panel--padded space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-ink">Download my data</p>
            <p className="text-xs text-muted">Get one JSON file with your sessions, forest, goals, chats and ranked history.</p>
          </div>
          <button type="button" onClick={handleExport} disabled={Boolean(busy)} className="btn btn--secondary btn--sm">
            {busy === 'export' ? 'Preparing…' : 'Download JSON'}
          </button>
        </div>
        <div className="hairline" />
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-sm font-semibold text-ink">Delete my account</p>
            <p className="text-xs text-muted">This removes your account and all saved data. It cannot be undone.</p>
          </div>
          {!confirmOpen ? (
            <button type="button" onClick={() => setConfirmOpen(true)} className="btn btn--ghost btn--sm text-danger">
              Delete account…
            </button>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={confirmText}
                onChange={(e) => { setConfirmText(e.target.value); setError('') }}
                placeholder="Type DELETE"
                aria-label="Type DELETE to confirm"
                className="field w-36 text-sm"
              />
              <button type="button" onClick={handleDelete} disabled={Boolean(busy)} className="btn btn--primary btn--sm bg-danger">
                {busy === 'delete' ? 'Deleting…' : 'Confirm delete'}
              </button>
              <button type="button" onClick={() => { setConfirmOpen(false); setConfirmText(''); setError('') }} className="btn btn--ghost btn--sm">
                Cancel
              </button>
            </div>
          )}
        </div>
        {error && <p role="alert" className="text-xs text-danger">{error}</p>}
      </div>
    </section>
  )
}

/* ── Main AccountPage ─────────────────────────────────────────────────────── */
export default function AccountPage() {
  const xp = useShopStore((s) => s.xp)
  const ownedSpecies = useShopStore((s) => s.ownedSpecies)
  const trees = useForestStore((s) => s.trees)
  const sessions = useStatsStore((s) => s.sessions)
  const linked = useServerStore((s) => s.linked)
  const summary = useServerStore((s) => s.summary)

  // Server totals are authoritative when linked; the local history is the
  // offline cache and still drives the per-session charts below.
  const completedCount = linked && summary?.totals?.completed != null
    ? summary.totals.completed
    : sessions.filter((s) => s.outcome === 'completed').length
  const localMinutes = useMemo(
    () => sessions.reduce((sum, s) => sum + (s.minutes || 0), 0),
    [sessions]
  )
  const totalMinutes = linked && summary?.totals?.focusMinutes != null
    ? summary.totals.focusMinutes
    : localMinutes
  const localStreak = useMemo(() => computeStreak(sessions), [sessions])
  const streak = linked && summary?.currentStreak != null ? summary.currentStreak : localStreak
  const level = useMemo(() => getLevel(xp), [xp])
  const totalSpecies = SPECIES_CATALOG.length
  const ownedSpeciesCount = ownedSpecies.length

  return (
    <main className="min-h-screen bg-canvas">
      <div className="page">
        {/* ── Profile ── */}
        <ProfileSection />
        <div className="hairline mb-8" />

        {/* ── Stats Overview ── */}
        <StatsOverview
          sessions={sessions}
          xp={xp}
          streak={streak}
          completedCount={completedCount}
          totalMinutes={totalMinutes}
          ownedSpeciesCount={ownedSpeciesCount}
          totalSpecies={totalSpecies}
        />
        <div className="hairline mb-8" />

        {/* ── Focus Goal / Level ── */}
        <FocusGoalCard level={level} xp={xp} />
        <div className="hairline mb-8" />

        {/* ── Activity Heatmap ── */}
        <section aria-label="Activity history">
          <h2 className="eyebrow mb-4">Activity</h2>
          <ActivityHeatmap sessions={sessions} />
        </section>
        <div className="hairline mb-8" />

        {/* ── Weekly Chart + Time Distribution side-by-side ── */}
        <section className="grid gap-6 lg:grid-cols-2" aria-label="Analytics">
          <div>
            <h2 className="eyebrow mb-4">Weekly focus</h2>
            <WeeklyChart sessions={sessions} />
          </div>
          <div>
            <h2 className="eyebrow mb-4">Time of day</h2>
            <TimeDistribution sessions={sessions} />
          </div>
        </section>
        <div className="hairline my-8" />

        {/* ── Species Collection ── */}
        <SpeciesShowcase
          ownedSpecies={ownedSpecies}
          totalSpecies={totalSpecies}
        />
        <div className="hairline my-8" />

        {/* ── Session History ── */}
        <SessionTimeline sessions={sessions} />
        <div className="hairline my-8" />

        {/* ── Data & privacy ── */}
        <DataPrivacySection />
        <div className="hairline my-8" />

        {/* ── Achievements ── */}
        <AchievementsPanel
          className="mt-8"
          sessions={sessions}
          trees={trees}
          xp={xp}
          ownedSpecies={ownedSpecies}
          totalSpecies={totalSpecies}
        />
      </div>
    </main>
  )
}