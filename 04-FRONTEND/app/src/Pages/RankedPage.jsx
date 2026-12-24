import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../State/api.js'
import { useUserStore } from '../State/userStore.js'

const ORDER_OPTIONS = [
  { id: 'rating', label: 'By rating' },
  { id: 'xp', label: 'By focus XP' },
]

const DUEL_DURATIONS = [5, 10, 15, 25, 45]

function SkeletonRows() {
  return (
    <div className="space-y-3 p-5" aria-hidden="true">
      {[1, 2, 3].map((i) => (
        <div key={i} className="h-12 rounded-lg bg-surface2 animate-pulse" />
      ))}
    </div>
  )
}

export default function RankedPage() {
  const displayName = useUserStore((s) => s.displayName)
  const email = useUserStore((s) => s.email)
  const [orderBy, setOrderBy] = useState('rating')
  const [myUserId, setMyUserId] = useState(null)
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)
  const [duels, setDuels] = useState([])
  const [duelDuration, setDuelDuration] = useState(25)
  const [duelBusy, setDuelBusy] = useState(null)
  const [duelNote, setDuelNote] = useState(null)

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    const [lb, me] = await Promise.all([api.leaderboard({ orderBy, limit: 50 }), api.me()])
    if (me.ok && me.data?.user?.id) setMyUserId(me.data.user.id)
    if (lb.ok) {
      setData(lb.data)
    } else {
      setData(null)
      setError(lb.message || 'Could not load the leaderboard.')
    }
    setLoading(false)
  }, [orderBy])

  useEffect(() => {
    load()
  }, [load])

  const loadDuels = useCallback(async () => {
    const r = await api.duels()
    if (r.ok) setDuels(Array.isArray(r.data?.duels) ? r.data.duels : [])
  }, [])

  useEffect(() => {
    loadDuels()
    const timer = window.setInterval(loadDuels, 6000)
    return () => window.clearInterval(timer)
  }, [loadDuels])

  async function runDuelAction(kind, duelId) {
    if (duelBusy) return
    setDuelBusy(duelId || 'create')
    setDuelNote(null)
    let r
    try {
      if (kind === 'create') r = await api.createDuel(duelDuration)
      else if (kind === 'join') r = await api.joinDuel(duelId)
      else if (kind === 'cancel') r = await api.cancelDuel(duelId)
      else if (kind === 'complete') r = await api.completeDuel(duelId)
      else if (kind === 'abandon') r = await api.abandonDuel(duelId)
      if (!r) return
      if (!r.ok) {
        setDuelNote({ tone: 'error', text: r.message || 'Duel action failed.' })
        return
      }
      if (kind === 'create') setDuelNote({ tone: 'success', text: 'Duel challenge created. Waiting for an opponent.' })
      else if (kind === 'join') setDuelNote({ tone: 'success', text: 'Duel started. Run a focus session for the full time, then press Submit result.' })
      else if (kind === 'cancel') setDuelNote({ tone: 'success', text: 'Duel cancelled.' })
      else if (kind === 'complete' || kind === 'abandon') {
        if (r.data?.alreadySettled) {
          setDuelNote({ tone: 'success', text: 'This duel was already settled.' })
        } else {
          const rating = r.data?.rating
          const ratingText = rating ? ` Rating ${rating.old} → ${rating.new}.` : ''
          setDuelNote({
            tone: r.data?.outcome === 'win' ? 'success' : 'error',
            text: `Duel settled: ${r.data?.outcome}. +${r.data?.xpDelta || 0} XP.${ratingText}`,
          })
        }
        load()
      }
      await loadDuels()
    } finally {
      setDuelBusy(null)
    }
  }

  const visibleDuels = duels.filter((d) => {
    if (d.status === 'open') return true
    if (d.status === 'active') return d.hostId === myUserId || d.guestId === myUserId
    return false
  })

  const rows = Array.isArray(data?.leaderboard) ? data.leaderboard : []
  const myRow = useMemo(() => {
    if (myUserId) return rows.find((row) => row.userId === myUserId) || null
    const candidates = [displayName, email, String(email || '').split('@')[0]]
      .filter(Boolean)
      .map((value) => String(value).trim().toLowerCase())
    return (
      rows.find((row) => candidates.includes(String(row.username || '').toLowerCase())) || null
    )
  }, [rows, myUserId, displayName, email])

  const myIndex = myUserId
    ? rows.findIndex((row) => row.userId === myUserId)
    : myRow
      ? rows.findIndex((row) => row.userId === myRow.userId)
      : -1
  const myRank = myIndex >= 0 ? myIndex + 1 : null
  const myRating = data ? Number(data.myRating ?? 1000) : null
  const totalPlayers = Number(data?.totalPlayers ?? rows.length)
  const myRecord = myRow
    ? `${myRow.wins}W · ${myRow.losses}L · ${myRow.draws}D`
    : 'No matches yet'

  return (
    <div className="page">
      <span className="eyebrow block">Competitive</span>
      <h1 className="mt-2 font-display text-4xl font-semibold tracking-[-0.02em] text-ink">
        Ranked Mode
      </h1>
      <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">
        See where you stand. Ratings start at 1000 and change after every verified duel.
      </p>

      {/* Your standing */}
      <section
        className="mt-6 grid gap-3 sm:grid-cols-3"
        aria-label="Your ranked standing"
      >
        <div className="panel panel--padded">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-faint">
            Your rating
          </p>
          <p className="mt-2 font-display text-3xl font-semibold tabular-nums text-ink">
            {loading && !data ? '—' : myRating ?? '—'}
          </p>
        </div>
        <div className="panel panel--padded">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-faint">
            Your rank
          </p>
          <p className="mt-2 font-display text-3xl font-semibold tabular-nums text-ink">
            {myRank ? `#${myRank}` : '—'}
          </p>
          <p className="mt-1 text-xs text-muted">
            {data ? `of ${totalPlayers} player${totalPlayers === 1 ? '' : 's'}` : '\u00A0'}
          </p>
        </div>
        <div className="panel panel--padded">
          <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-faint">
            Record
          </p>
          <p className="mt-2 text-lg font-semibold tabular-nums text-ink">{myRecord}</p>
        </div>
      </section>

      {/* Verified focus duels */}
      <section className="panel mt-5 overflow-hidden" aria-label="Focus duels">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-ink">Focus duels</h2>
            <p className="mt-0.5 text-xs text-muted">
              Both players run a real focus session for the same time. The server checks the timer before it pays XP and rating.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="duel-duration" className="text-xs text-muted">Minutes</label>
            <select
              id="duel-duration"
              value={duelDuration}
              onChange={(e) => setDuelDuration(Number(e.target.value))}
              className="field w-20 py-1.5 text-xs"
            >
              {DUEL_DURATIONS.map((minutes) => (
                <option key={minutes} value={minutes}>{minutes}</option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => runDuelAction('create')}
              disabled={duelBusy === 'create'}
              className="btn btn--primary btn--sm"
            >
              {duelBusy === 'create' ? 'Creating…' : 'Create duel'}
            </button>
          </div>
        </div>

        {duelNote && (
          <p
            role={duelNote.tone === 'error' ? 'alert' : 'status'}
            className={`border-b border-line px-5 py-3 text-xs ${duelNote.tone === 'error' ? 'text-danger' : 'text-brand-700 dark:text-brand-300'}`}
          >
            {duelNote.text}
          </p>
        )}

        {visibleDuels.length === 0 ? (
          <p className="px-5 py-4 text-xs text-muted">
            No open duels right now. Create one and wait for another player to join.
          </p>
        ) : (
          <ul className="divide-y divide-line">
            {visibleDuels.map((duel) => {
              const isHost = duel.hostId === myUserId
              const isGuest = duel.guestId === myUserId
              const isParticipant = isHost || isGuest
              const opponentName = isHost ? duel.guestName : duel.hostName
              return (
                <li key={duel.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-ink">
                      {duel.status === 'open'
                        ? `${duel.hostName} · ${duel.durationMinutes} min · rating ${duel.hostRating}`
                        : `You vs ${opponentName || 'Opponent'} · ${duel.durationMinutes} min`}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {duel.status === 'open'
                        ? isHost ? 'Your open challenge' : 'Open challenge'
                        : duel.endsAt ? `Finishes by ${new Date(duel.endsAt).toLocaleTimeString()}` : 'In progress'}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {duel.status === 'open' && isHost && (
                      <button type="button" onClick={() => runDuelAction('cancel', duel.id)} disabled={Boolean(duelBusy)} className="btn btn--secondary btn--sm">
                        Cancel
                      </button>
                    )}
                    {duel.status === 'open' && !isHost && (
                      <button type="button" onClick={() => runDuelAction('join', duel.id)} disabled={Boolean(duelBusy)} className="btn btn--primary btn--sm">
                        {duelBusy === duel.id ? 'Joining…' : 'Join duel'}
                      </button>
                    )}
                    {duel.status === 'active' && isParticipant && (
                      <>
                        <Link to="/session" className="btn btn--secondary btn--sm">
                          Open focus timer
                        </Link>
                        <button type="button" onClick={() => runDuelAction('complete', duel.id)} disabled={Boolean(duelBusy)} className="btn btn--primary btn--sm">
                          {duelBusy === duel.id ? 'Checking…' : 'Submit result'}
                        </button>
                        <button type="button" onClick={() => runDuelAction('abandon', duel.id)} disabled={Boolean(duelBusy)} className="btn btn--ghost btn--sm">
                          Forfeit
                        </button>
                      </>
                    )}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
        <p className="border-t border-line px-5 py-3 text-[11px] text-faint">
          Run a focus session of exactly the duel length during the duel, then press Submit result. The server checks your session time and outcome.
        </p>
      </section>

      {/* Leaderboard */}
      <section className="panel mt-5 overflow-hidden" aria-label="Leaderboard">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="font-display text-xl font-semibold text-ink">Leaderboard</h2>
            <p className="mt-0.5 text-xs text-muted">
              {data
                ? `${totalPlayers} player${totalPlayers === 1 ? '' : 's'} · showing ${rows.length}`
                : 'Loading players'}
            </p>
          </div>
          <div className="flex gap-1.5" role="group" aria-label="Leaderboard order">
            {ORDER_OPTIONS.map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setOrderBy(opt.id)}
                aria-pressed={orderBy === opt.id}
                className={`rounded-full border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  orderBy === opt.id
                    ? 'border-brand-600 bg-brand-600 text-white'
                    : 'border-line bg-surface text-muted hover:border-brand-300 hover:text-ink'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {loading && <SkeletonRows />}

        {!loading && error && (
          <div className="p-5" role="alert">
            <p className="text-sm font-semibold text-danger">
              We could not load the leaderboard
            </p>
            <p className="mt-1 text-sm text-muted">{error}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button type="button" onClick={load} className="btn btn--secondary btn--sm">
                Try again
              </button>
              <Link to="/login" className="btn btn--ghost btn--sm">
                Sign in again
              </Link>
            </div>
          </div>
        )}

        {!loading && !error && rows.length === 0 && (
          <div className="empty-state py-8">
            <p className="empty-state__title">No players yet</p>
            <p className="empty-state__body">
              Complete a focus session to appear on the leaderboard.
            </p>
          </div>
        )}

        {!loading && !error && rows.length > 0 && (
          <ul className="divide-y divide-line">
            {rows.map((row, index) => {
              const rank = index + 1
              const isMe = Boolean(
                (myUserId && row.userId === myUserId) ||
                  (myRow && row.userId === myRow.userId),
              )
              return (
                <li
                  key={row.userId || `${row.username}-${rank}`}
                  className={`grid grid-cols-[2.25rem_minmax(0,1fr)_auto] items-center gap-3 px-5 py-3 sm:grid-cols-[2.5rem_minmax(0,1.5fr)_minmax(0,0.7fr)_minmax(0,0.8fr)_minmax(0,0.8fr)] ${
                    isMe ? 'bg-brand-50/70 dark:bg-white/5' : ''
                  }`}
                >
                  <span
                    className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold tabular-nums ${
                      rank === 1
                        ? 'bg-accent-500/15 text-accent-600 dark:text-accent-400'
                        : 'bg-surface2 text-muted'
                    }`}
                  >
                    {rank}
                  </span>
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 truncate text-sm font-semibold text-ink">
                      <span className="truncate">{row.username || 'Player'}</span>
                      {row.equippedTitle && (
                        <span className="chip chip--muted shrink-0 text-[10px]">{row.equippedTitle}</span>
                      )}
                      {isMe && (
                        <span className="chip chip--accent shrink-0 text-[10px]">You</span>
                      )}
                    </p>
                    <p className="mt-0.5 text-xs text-muted sm:hidden">
                      Rating {row.rating} · {row.wins}W {row.losses}L {row.draws}D
                    </p>
                  </div>
                  <div className="hidden text-right sm:block">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-faint">
                      Rating
                    </p>
                    <p className="text-sm font-semibold tabular-nums text-ink">{row.rating}</p>
                  </div>
                  <div className="hidden text-right sm:block">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-faint">
                      W · L · D
                    </p>
                    <p className="text-sm font-medium tabular-nums text-muted">
                      {row.wins} · {row.losses} · {row.draws}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-semibold uppercase tracking-[0.1em] text-faint">
                      Focus XP
                    </p>
                    <p className="text-sm font-semibold tabular-nums text-ink">
                      {Number(row.xp || 0).toLocaleString()}
                    </p>
                  </div>
                </li>
              )
            })}
          </ul>
        )}
      </section>

      <p className="mt-4 max-w-2xl text-xs leading-relaxed text-muted">
        Verified duel wins raise your rating and losses lower it. Self-reported practice results
        are saved without XP or rating change. Focus XP comes from completed focus sessions.
      </p>
    </div>
  )
}
