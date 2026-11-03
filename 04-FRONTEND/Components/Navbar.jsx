import { useState } from 'react'
import { NavLink, Link } from 'react-router-dom'
import { useSessionStore } from '../State/sessionStore.js'
import { useForestStore } from '../State/forestStore.js'
import ThemeToggle from './ThemeToggle.jsx'

// Reduced primary navigation per UX spec:
// - Home, Dashboard, Goals, Chatbot Assistance, Timer, Ranked, Shop
// - QnA and Privacy Policy are shown as clickable words in the CookieConsent popup style
export const NAV_LINKS = [
  { to: '/', label: 'Home' },
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/goals', label: 'Goals' },
  { to: '/chat', label: 'Chatbot Assistance' },
  { to: '/session', label: 'Timer' },
  { to: '/ranked', label: 'Ranked' },
  { to: '/shop', label: 'Shop' },
]

function Brand() {
  return (
    <Link to="/" className="flex items-center gap-2" aria-label="Timberloop home">
      <span className="grid h-8 w-8 place-items-center rounded-md2 bg-brand-500 text-white" aria-hidden="true">
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true">
          <path d="M12 3c-4 3.2-6 7-6 10a6 6 0 0 0 12 0c0-2.4-1.3-4.9-3.4-6.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" fill="none" />
          <circle cx="12" cy="14.5" r="1.2" fill="currentColor" />
        </svg>
      </span>
      <span className="text-\[15px\] font-bold tracking-tight text-white">Timberloop</span>
    </Link>
  )
}

function NavPills({ horizontal }) {
  const status = useSessionStore((s) => s.status)
  // Ring any link when a session is active, so the timer is never lost.
  const isTimerActive = status === 'running' || status === 'paused'

  return (
    <ul className={horizontal ? 'flex items-center gap-1' : 'flex flex-col'}>
      {NAV_LINKS.map(({ to, label }) => (
        <li key={to}>
          <NavLink
            to={to}
            className={({ isActive }) =>
              horizontal
                ? `inline-flex items-center gap-1.5 rounded-md2 px-2.5 py-2 text-sm font-semibold transition-colors ${
                    isActive
                      ? 'bg-white/15 text-white'
                      : 'text-brand-100 hover:bg-white/10 hover:text-white'
                  } ${to === '/session' && isTimerActive ? 'text-brand-200' : ''}`
                : `block rounded-md2 px-3 py-2.5 text-[15px] font-semibold transition-colors ${
                    isActive ? 'bg-white/15 text-white' : 'text-brand-100 hover:bg-white/10 hover:text-white'
                  }`
            }
          >
            {label}
            {to === '/session' && isTimerActive && (
              <span className="h-2 w-2 rounded-full bg-brand-300" aria-label="Session active" />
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

  return (
    <header className="sticky top-0 z-50 border-b border-white/10 bg-brand-900">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <Brand />

        {/* Desktop nav */}
        <nav aria-label="Primary" className="hidden md:block">
          <NavPills horizontal />
        </nav>

        {/* Right cluster — theme switch + contextual forest chip */}
        <div className="flex items-center gap-1 sm:gap-3">
          <ThemeToggle />
          <div className="hidden items-center gap-3 lg:flex">
            <NotificationBell />
            <Link
              to="/forest"
              className="inline-flex items-center gap-1.5 rounded-full border border-white/15 bg-white/10 px-3 py-1.5 text-xs font-semibold text-brand-100 transition-colors hover:bg-white/15 hover:text-white"
            >
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M12 3c-4 3.2-6 7-6 10a6 6 0 0 0 12 0c0-2.4-1.3-4.9-3.4-6.8" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
              {treeCount} {treeCount === 1 ? 'tree' : 'trees'}
            </Link>
          </div>
        </div>

        {/* Mobile toggle */}
        <button
          type="button"
          className="inline-flex h-10 w-10 items-center justify-center rounded-md2 text-brand-100 hover:bg-white/10 hover:text-white md:hidden"
          aria-expanded={open}
          aria-controls="mobile-nav"
          aria-label={open ? 'Close navigation' : 'Open navigation'}
          onClick={() => setOpen(!open)}
        >
          <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            {open ? <path d="M6 6l12 12M18 6L6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </div>

      {/* Mobile drawer */}
      {open && (
        <>
          <div
            className="fixed inset-0 z-49 bg-black/20 backdrop-blur-sm md:hidden"
            onClick={() => setOpen(false)}
            aria-hidden="true"
          />
          <nav id="mobile-nav" aria-label="Primary" className="fixed inset-y-0 right-0 z-50 w-full max-w-xs bg-brand-900 border-l border-white/10 px-4 py-3 md:hidden transform transition-transform duration-300 translate-x-0 sm:translate-x-0">
            <NavPills horizontal={false} />
            <div className="mt-2 border-t border-white/10 pt-3">
              <Link
                to="/forest"
                onClick={() => setOpen(false)}
                className="block rounded-md2 px-3 py-2.5 text-[15px] font-semibold text-brand-100 hover:bg-white/10 hover:text-white"
              >
                My Forest · {treeCount} {treeCount === 1 ? 'tree' : 'trees'}
              </Link>
            </div>
          </nav>
        </>
      )}
    </header>
  )
}
