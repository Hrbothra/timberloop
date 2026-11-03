/**
 * DashboardPage — the user's personal productivity base.
 *
 * Not an analytics dashboard. A motivational home that makes starting a
 * focus session the obvious primary action and surfaces the user's
 * living forest progression.
 *
 * Redesigned with a clear hierarchy: the most important elements dominate
 * the visual field, guiding the user toward starting a focus session.
 */
import { Link } from 'react-router-dom'
import TreeArt from '../Components/TreeArt.jsx'
import { useForestStore, SPECIES_CATALOG } from '../State/forestStore.js'
import { useShopStore } from '../State/shopStore.js'
import { useStatsStore } from '../State/statsStore.js'
import { useSessionStore } from '../State/sessionStore.js'
import { formatDuration, formatDate, DATE_MEDIUM } from '../Utils/time.js'
import { useAchievementsStore, ACHIEVEMENT_DEFS, levelFromXp } from '../State/achievementsStore.js'

function getGreeting() {
  const h = new Date().getHours()
  if (h < 12) return 'Good morning'
  if (h < 17) return 'Good afternoon'
  return 'Good evening'
}

export default function DashboardPage() {
  const trees = useForestStore((s) => s.trees)
  const wither = useForestStore((s) => s.wither)
  const ownedSpecies = useShopStore((s) => s.ownedSpecies)
  const xp = useShopStore((s) => s.xp)
  const sessions = useStatsStore((s) => s.sessions)
  const durationMinutes = useSessionStore((s) => s.durationMinutes)

  const totalMinutes = trees.reduce((sum, t) => sum + (t.focusMinutes || 0), 0)
  const previewTrees = trees.slice(-6).reverse()
  const recentSessions = sessions.slice(0, 5)
  const completedCount = sessions.length
  // Compute streak (consecutive calendar days with ≥1 completed session)
  const streak = sessions.length ? (() => {
    const days = [...new Set(sessions.map((s) => s.startedAt.slice(0, 10)))].sort().reverse();
    if (days.length === 0) return 0;
    const today = new Date().toISOString().slice(0, 10);
    const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    if (days[0] !== today && days[0] !== yesterday) return 0;
    let s = 1;
    for (let i = 1; i < days.length; i++) {
      const prev = new Date(days[i - 1]);
      const cur = new Date(days[i]);
      const diff = (prev - cur) / 86400000;
      if (Math.round(diff) === 1) s++;
      else break;
    }
    return s;
  })() : 0;

  // Find the tree with the highest stage (most mature) for display
  const stageOrder = { sapling: 0, bush: 1, shrub: 2, small: 3, mature: 4 }
  const displayTree = trees.reduce((prev, current) => {
    return stageOrder[current.stage] > stageOrder[prev.stage] ? current : prev
  }, trees[0] || { speciesId: SPECIES_CATALOG[0].id, stage: 'sapling', focusMinutes: 0 })


  return (
    <main className="min-h-screen bg-canvas">
      <div className="page">
        {/* ── SECTION: Greeting ── */}
        <header className="mb-12 text-center">
          <p className="eyebrow text-brand-600">{getGreeting()},</p>
          <h1 className="text-4xl sm:text-5xl font-bold text-ink mt-2 tracking-tight">
            Your Dashboard
          </h1>
          <p className="mt-4 text-xl text-muted max-w-xl">
            Your focus today grows your forest tomorrow.
          </p>
        </header>

        {/* ── SECTION: Primary focus area ── */}
        <section className="mb-12 relative">
          {/* Background forest illustration */}
          <div className="absolute inset-0 -z-10 pointer-events-none" aria-hidden="true">
            <svg width="100%" height="100%" viewBox="0 0 800 400" preserveAspectRatio="xMidYMid slice">
              {/* Simple abstract forest background */}
              <defs>
                <linearGradient id="forestGrad" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" style={{ stopColor: 'rgba(47,108,65,0.03)' }} />
                  <stop offset="100%" style={{ stopColor: 'rgba(47,108,65,0.01)' }} />
                </linearGradient>
              </defs>
              <rect width="100%" height="100%" fill="url(#forestGrad)" />
              {/* Some simple tree silhouettes */}
              <g fill="none" stroke="rgba(47,108,65,0.05)" strokeWidth="2">
                <path d="M50 300 Q100 150 150 300" />
                <path d="M200 300 Q250 180 300 300" />
                <path d="M400 300 Q450 160 500 300" />
                <path d="M600 300 Q650 190 700 300" />
                <path d="M750 300 Q780 170 800 300" />
              </g>
            </svg>
          </div>

          <div className="relative z-10 flex flex-col sm:flex-row lg:flex-col lg:items-center lg:justify-between gap-8 px-4 sm:px-8 lg:px-12">
            {/* Left side: Prominent tree display */}
            <div className="flex-1 sm:flex-none sm:w-64 lg:w-96">
              <div className="flex flex-col items-center">
                <TreeArt
                  species={displayTree.speciesId}
                  stage={displayTree.stage}
                  className="w-32 h-32 mb-4"
                />
                <p className="text-lg font-medium text-ink capitalize">{displayTree.stage}</p>
                <p className="text-sm text-muted mt-1">
                  {displayTree.focusMinutes}m focused
                </p>
              </div>
            </div>

            {/* Right side: Call to action and stats */}
            <div className="flex-1 sm:flex-none sm:w-64 lg:w-96 space-y-6">
              <div className="space-y-4">
                <p className="eyebrow mb-2">Ready to focus?</p>
                <h2 className="text-3xl font-bold text-ink tracking-tight">
                  Start a focus session
                </h2>
                <p className="text-muted max-w-lg">
                  Choose a duration and stay with your tree. While you work, a sapling
                  grows — complete the session to plant it in your forest and earn XP.
                  Leaving the tab ends the session.
                </p>
              </div>
              <div className="flex flex-col gap-4 lg:flex-row">
                <Link
                  to="/session"
                  className="btn btn--primary btn--lg flex-1"
                >
                  Begin Session — {durationMinutes} min
                </Link>
                <Link
                  to="/forest"
                  className="btn btn--secondary flex-1"
                >
                  View your forest
                </Link>
              </div>
            </div>
          </div>
        </section>

        {/* ── SECTION: Wither alert ── */}
        {wither > 0 && (
          <section className="mb-12 px-4 sm:px-8 lg:px-12">
            <div className="bg-warning/10 border border-warning/20 rounded-lg2 p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4" role="status">
              <div className="flex items-center gap-3">
                <div className="grid h-10 w-10 place-items-center rounded-lg bg-warning/20 text-warning">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M12 3c-4 3.2-6 7-6 10a6 6 0 0 0 12 0c0-2.4-1.3-4.9-3.4-6.8" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-semibold text-ink">Forest health needs attention — {wither}% wither</p>
                  <p className="text-xs text-muted mt-1">Complete focus sessions to restore your trees' health.</p>
                </div>
              </div>
              <Link to="/session" className="btn btn--secondary btn--sm shrink-0 sm:shrink-0">
                Focus to heal
              </Link>
            </div>
          </section>
        )}

        {/* ── SECTION: Stats and recent activity ── */}
        <section className="mb-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3 px-4 sm:px-8 lg:px-12">
          {/* Stats column */}
          <div className="col-span-1 sm:col-span-1 lg:col-span-1">
            <h2 className="text-xl font-bold text-ink mb-4">Focus Progress</h2>
            <div className="space-y-4">
              <div className="flex items-center gap-3 p-4 rounded-lg2 border border-line2 bg-surface">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="text-brand-600" aria-hidden="true">
                    <path d="M12 2a9 9 0 0 1 9 9c0 1.6-.4 3.1-1.1 4.4l-2.4 2.6a3.5 3.5 0 0 1-4.9 0l-2.4-2.6A9 9 0 0 1 3 11a9 9 0 0 1 9-9z" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-medium text-ink">Completed sessions</p>
                  <p className="text-2xl font-bold text-ink">{completedCount}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-4 rounded-lg2 border border-line2 bg-surface">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-ink/5">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="text-ink" aria-hidden="true">
                    <path d="M12 3c-4 3.2-6 7-6 10a6 6 0 0 0 12 0c0-2.4-1.3-4.9-3.4-6.8" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-medium text-ink">Total focus time</p>
                  <p className="text-2xl font-bold text-ink">{formatDuration(totalMinutes)}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-4 rounded-lg2 border border-line2 bg-surface">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent-50">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="text-accent-600" aria-hidden="true">
                    <path d="M12 2a10 10 0 0 1 10 10c-1.4 0-2.7-.4-3.8-1.1l-1.8 2a8 8 0 0 1-11.1-4.1l-.4-2.4A10.017 10.017 0 0 1 2 12a10.017 10.017 0 0 1 10 0z" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-medium text-ink">XP earned</p>
                  <p className="text-2xl font-bold text-ink">{xp.toLocaleString()}</p>
                </div>
              </div>
            </div>
          </div>

          {/* Recent activity column */}
          <div className="col-span-2 sm:col-span-1 lg:col-span-2">
            <h2 className="text-xl font-bold text-ink mb-4">Recent Sessions</h2>
            {recentSessions.length === 0 ? (
              <div className="text-center py-8">
                <p className="text-muted">Complete your first focus session to see activity here.</p>
                <Link to="/session" className="btn btn--primary btn--sm mt-4">Start a session</Link>
              </div>
            ) : (
              <ul className="space-y-4" role="list">
                {recentSessions.map((session) => (
                  <li key={session.id} className="flex items-center gap-4 p-4 rounded-lg2 border border-line2 bg-surface hover:bg-surface2 transition-colors">
                    <div className="flex items-center gap-3">
                      <span className={`h-9 w-9 flex items-center justify-center rounded-lg ${
                        session.outcome === 'completed' ? 'bg-brand-100' : 'bg-danger/10'
                      }`}>
                        {session.outcome === 'completed' ? (
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <path d="M5 12l4 4 10-10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        ) : (
                          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                            <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                          </svg>
                        )}
                      </span>
                      <div className="flex-1 min-w-0">
                        <p className="font-medium text-ink">{session.outcome}</p>
                        <p className="text-sm text-muted mt-1">
                          {session.minutes}m · {session.durationMinutes}m planned
                        </p>
                      </div>
                    </div>
                    <time className="text-xs text-muted whitespace-nowrap" dateTime={session.startedAt}>
                      {formatDate(session.startedAt, DATE_MEDIUM)}
                    </time>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Achievements & streaks column */}
          <div className="col-span-1 sm:col-span-1 lg:col-span-1">
            <h2 className="text-xl font-bold text-ink mb-4">Achievements & Streaks</h2>
            <div className="space-y-4">
              <div className="flex items-center gap-3 p-4 rounded-lg2 border border-line2 bg-surface">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-brand-50">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="text-brand-600" aria-hidden="true">
                    <path d="M12 6v6l4 2M12 22a10 10 0 100-20 10 10 0 000 20z" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-medium text-ink">Current streak</p>
                  <p className="text-3xl font-bold text-brand-600">{streak} days</p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-4 rounded-lg2 border border-line2 bg-surface">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-ink/5">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="text-ink" aria-hidden="true">
                    <path d="M5 12l4 4 10-10" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-medium text-ink">Sessions completed</p>
                  <p className="text-3xl font-bold text-ink">{completedCount}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 p-4 rounded-lg2 border border-line2 bg-surface">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-accent-50">
                  <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="text-accent-600" aria-hidden="true">
                    <path d="M12 2a10 10 0 0 1 10 10c-1.4 0-2.7-.4-3.8-1.1l-1.8 2a8 8 0 0 1-11.1-4.1l-.4-2.4A10.017 10.017 0 0 1 2 12a10.017 10.017 0 0 1 10 0z" />
                  </svg>
                </div>
                <div>
                  <p className="text-sm font-medium text-ink">Level</p>
                  <p className="text-3xl font-bold text-ink">Level {levelFromXp(xp)}</p>
                </div>
              </div>
              {/* Achievement grid */}
              <div className="grid grid-cols-2 gap-2">
                {ACHIEVEMENT_DEFS.slice(0, 6).map((ach) => (
                  <div
                    key={ach.id}
                    className={
                      `p-2 rounded-lg2 border border-line bg-surface${useAchievementsStore((s) => s.isUnlocked(ach.id)) ? ' bg-brand-100' : ''}`
                    }
                    title={
                      ach.description
                    }
                  >
                    <div className="flex h-5 w-5 items-center justify-center mx-auto">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                        <path d={ach.icon} />
                      </svg>
                    </div>
                    <p className="text-xs text-center text-faint capitalize">{ach.title}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Forest preview column */}
          <div className="col-span-1 sm:col-span-1 lg:col-span-1">
            <h2 className="text-xl font-bold text-ink mb-4">Your Forest</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {previewTrees.map((tree) => {
                const sp = SPECIES_CATALOG.find((s) => s.id === tree.speciesId) || SPECIES_CATALOG[0]
                return (
                  <Link
                    key={tree.id}
                    to="/forest"
                    className="group flex flex-col items-center justify-center aspect-square rounded-lg2 border border-line bg-surface shadow-sm transition-shadow hover:shadow-lift"
                    title={`${sp.name} — ${tree.focusMinutes}m`}
                    aria-label={`${sp.name} planted ${formatDate(tree.plantedAt, DATE_MEDIUM)}`}
                  >
                    <TreeArt
                      species={tree.speciesId}
                      stage={tree.stage}
                      className="w-10 h-10 mb-1"
                    />
                    <p className="text-xs font-medium text-ink capitalize">{tree.stage}</p>
                  </Link>
                )
              })}
              {previewTrees.length < 4 && (
                <Link
                  to="/session"
                  className="group flex flex-col items-center justify-center aspect-square rounded-lg2 border border-dashed border-line2 bg-surface2 transition-colors hover:border-brand-300 hover:bg-brand-50"
                >
                  <div className="w-10 h-10 rounded-full flex items-center justify-center mb-1" style={{ background: 'rgba(47,108,65,0.08)' }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="text-brand-600" aria-hidden="true">
                      <path d="M12 3c-4 3.2-6 7-6 10a6 6 0 0 0 12 0c0-2.4-1.3-4.9-3.4-6.8" />
                    </svg>
                  </div>
                  <p className="text-xs font-medium text-muted">Plant a tree</p>
                </Link>
              )}
            </div>
          </div>
        </section>

        {/* ── SECTION: Ranked & Shop snapshots ── */}
        <section className="mb-12 grid gap-6 sm:grid-cols-2 px-4 sm:px-8 lg:px-12">
          <article className="flex flex-col items-center p-6 rounded-lg2 border border-line2 bg-surface">
            <p className="eyebrow mb-3 text-brand-600">Ranked</p>
            <h3 className="text-lg font-bold text-ink mb-2">Monthly Focus Ladder</h3>
            <p className="text-sm text-muted mb-4 max-w-md text-center">
              The competitive ladder isn't live yet. Your focused time still builds
              your forest and earns XP for when it launches.
            </p>
            <Link to="/ranked" className="btn btn--secondary btn--sm">See what's planned</Link>
          </article>
          <article className="flex flex-col items-center p-6 rounded-lg2 border border-line2 bg-surface">
            <p className="eyebrow mb-3 text-brand-600">Tree Collection</p>
            <h3 className="text-lg font-bold text-ink mb-2">Shop Snapshot</h3>
            <p className="text-sm text-muted mb-4 max-w-md text-center">
              {ownedSpecies.length} species in your collection · {xp.toLocaleString()} XP
            </p>
            <Link to="/shop" className="btn btn--secondary btn--sm">Browse the collection</Link>
          </article>
        </section>

      </div>
    </main>
  )
}
