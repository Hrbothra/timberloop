import { useEffect, useState } from 'react'
import { NavLink, Link, useLocation } from 'react-router-dom'
import { useSessionStore } from '../State/sessionStore.js'
import { useForestStore } from '../State/forestStore.js'
import { useUserStore } from '../State/userStore.js'
import ThemeToggle from './ThemeToggle.jsx'
import BrandMark from './BrandMark.jsx'
import NotificationBell from './NotificationBell.jsx'

// Primary navigation. Labels are deliberately short so the chrome stays
// quiet; the routes and every feature behind them are unchanged.
export const NAV_LINKS = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/session', label: 'Focus' },
  { to: '/goals', label: 'Goals' },
  { to: '/forest', label: 'Forest' },
  { to: '/shop', label: 'Shop' },
  { to: '/statistics', label: 'Insights' },
  { to: '/ranked', label: 'Ranked' },
  { to: '/chat', label: 'Coach' },
]

const pillClass = ({ isActive }) =>
  `relative inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-[13px] font-semibold transition-colors duration-150 ${
    isActive
      ? 'bg-brand-600/10 text-brand-700 dark:bg-white/10 dark:text-white'
      : 'text-muted hover:bg-surface2 hover:text-ink'
  }`

const drawerClass = ({ isActive }) =>
  `flex items-center justify-between rounded-lg2 px-3 py-2.5 text-[15px] font-semibold transition-colors ${
    isActive
      ? 'bg-brand-600/10 text-brand-700 dark:bg-white/10 dark:text-white'
      : 'text-muted hover:bg-surface2 hover:text-ink'
  }`

function Brand() {
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2.5" aria-label="Timberloop home">
      <span className="grid h-9 w-9 place-items-center rounded-[10px] bg-brand-600 text-white shadow-sm" aria-hidden="true">
        <BrandMark className="h-[24px] w-[24px]" />
      </span>
      <span className="font-display text-[19px] font-semibold tracking-[-0.015em] text-ink">Timberloop</span>
    </Link>
  )
}

function NavPills({ horizontal }) {
  const status = useSessionStore((s) => s.status)
  const isTimerActive = status === 'running' || status === 'paused'
  const role = useUserStore((s) => s.role)
  const links = role === 'admin' ? [...NAV_LINKS, { to: '/admin', label: 'Admin' }] : NAV_LINKS

  return (
    <ul className={horizontal ? 'flex items-center gap-0.5' : 'flex flex-col gap-0.5'}>
      {links.map(({ to, label }) => (
        <li key={to}>
          <NavLink to={to} className={horizontal ? pillClass : drawerClass}>
            {label}
            {to === '/session' && isTimerActive && (
              <span className="h-1.5 w-1.5 rounded-full bg-accent-500" aria-label="Session active" />
            )}
          </NavLink>
        </li>
      ))}
    </ul>
  )
}

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const treeCount = useForestStore((s) => s.trees.length)
  const location = useLocation()

  // A navigation always dismisses the mobile drawer.
  useEffect(() => {
    setOpen(false)
  }, [location.pathname])

  return (
    <header className="sticky top-0 z-50 border-b border-line/80 bg-surface/85 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Brand />

        {/* Desktop nav */}
        <nav aria-label="Primary" className="hidden lg:block">
          <NavPills horizontal />
        </nav>

        {/* Right cluster */}
        <div className="flex items-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={() => window.dispatchEvent(new CustomEvent('timberloop:command'))}
            className="hidden items-center gap-2 rounded-full border border-line bg-surface2/60 px-3 py-1.5 text-xs font-medium text-muted transition-colors hover:border-control-border hover:text-ink sm:inline-flex"
            aria-label="Open command palette"
            aria-keyshortcuts="Meta+K Control+K"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              <circle cx="11" cy="11" r="7" />
              <path d="m20 20-3.5-3.5" />
            </svg>
            <span className="hidden xl:inline">Search</span>
            <span className="kbd hidden xl:inline-flex" aria-hidden="true">⌘K</span>
          </button>

          <ThemeToggle />

          <span className="hidden lg:inline-flex">
            <NotificationBell />
          </span>

          <Link
            to="/forest"
            className="hidden items-center gap-1.5 rounded-full border border-line bg-surface2/60 px-3 py-1.5 text-xs font-semibold text-muted transition-colors hover:border-control-border hover:text-ink xl:inline-flex"
          >
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M12 3c-4 3.2-6 7-6 10a6 6 0 0 0 12 0c0-2.4-1.3-4.9-3.4-6.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            {treeCount} {treeCount === 1 ? 'tree' : 'trees'}
          </Link>

          <button
            type="button"
            className="inline-flex h-11 w-11 items-center justify-center rounded-md2 text-muted transition-colors hover:bg-surface2 hover:text-ink lg:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? 'Close navigation' : 'Open navigation'}
            onClick={() => setOpen(!open)}
          >
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
              {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>

      {/* Mobile drawer */}
      {open && (
        <>
          <div
            className="fixed inset-0 z-40 bg-ink/30 backdrop-blur-sm lg:hidden"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <nav
            id="mobile-nav"
            aria-label="Primary"
            className="fixed inset-y-0 right-0 z-50 flex w-full max-w-xs flex-col border-l border-line bg-surface px-4 py-4 shadow-pop lg:hidden animate-slide-down"
          >
            <div className="mb-5 flex items-center justify-between">
              <Brand />
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="inline-flex h-11 w-11 items-center justify-center rounded-md2 text-muted hover:bg-surface2 hover:text-ink"
                aria-label="Close navigation"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <path d="M6 6l12 12M18 6L6 18" />
                </svg>
              </button>
            </div>

            <NavPills horizontal={false} />

            <div className="mt-auto border-t border-line pt-4">
              <Link
                to="/forest"
                className="flex items-center justify-between rounded-lg2 px-3 py-2.5 text-[15px] font-semibold text-muted hover:bg-surface2 hover:text-ink"
              >
                My forest
                <span className="chip chip--muted">{treeCount} {treeCount === 1 ? 'tree' : 'trees'}</span>
              </Link>
              <button
                type="button"
                onClick={() => {
                  setOpen(false)
                  window.dispatchEvent(new CustomEvent('timberloop:command'))
                }}
                className="mt-2 flex w-full items-center justify-between rounded-lg2 px-3 py-2.5 text-left text-sm font-medium text-faint hover:bg-surface2 hover:text-ink"
              >
                Jump to…
                <span className="kbd">⌘K</span>
              </button>
            </div>
          </nav>
        </>
      )}
    </header>
  )
}
