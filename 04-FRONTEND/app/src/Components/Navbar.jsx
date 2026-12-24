import { useEffect, useState } from 'react'
import { NavLink, Link, useLocation } from 'react-router-dom'
import { motion } from 'framer-motion'
import {
  BarChart3,
  Brain,
  BookOpen,
  LayoutDashboard,
  Menu,
  PanelLeftClose,
  PanelLeftOpen,
  MessageCircle,
  Play,
  Search,
  Settings,
  ShieldCheck,
  ShoppingBag,
  Target,
  Timer,
  Trees,
  Trophy,
  User,
  Wind,
  X,
} from 'lucide-react'
import { useSessionStore } from '../State/sessionStore.js'
import { useForestStore } from '../State/forestStore.js'
import { useUserStore } from '../State/userStore.js'
import ThemeToggle from './ThemeToggle.jsx'
import BrandMark from './BrandMark.jsx'
import NotificationBell from './NotificationBell.jsx'
import { Sheet, SheetContent, SheetClose } from './ui/sheet.jsx'

// Primary navigation. Labels are deliberately short so the chrome stays quiet.
export const NAV_LINKS = [
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/session', label: 'Focus' },
  { to: '/goals', label: 'Goals' },
  { to: '/forest', label: 'Forest' },
  { to: '/shop', label: 'Shop' },
  { to: '/statistics', label: 'Insights' },
  { to: '/ranked', label: 'Ranked' },
  { to: '/chat', label: 'Coach' },
  { to: '/meditation', label: 'Meditation' },
  { to: '/games', label: 'Mind Games' },
  { to: '/learn', label: 'Learn' },
]

// Desktop keeps the core four links for older surfaces that import this list.
export const PRIMARY_NAV_LINKS = NAV_LINKS.slice(0, 4)

const NAV_ICONS = {
  '/dashboard': LayoutDashboard,
  '/session': Timer,
  '/goals': Target,
  '/forest': Trees,
  '/shop': ShoppingBag,
  '/statistics': BarChart3,
  '/ranked': Trophy,
  '/chat': MessageCircle,
  '/meditation': Wind,
  '/games': Brain,
  '/learn': BookOpen,
  '/admin': ShieldCheck,
  '/account': User,
  '/settings': Settings,
}

const PRACTICE_ROUTES = ['/dashboard', '/session', '/goals', '/forest', '/chat', '/meditation', '/games', '/learn']
const COLLECT_ROUTES = ['/shop', '/statistics', '/ranked']

function Brand({ onNavigate }) {
  return (
    <Link
      to="/dashboard"
      onClick={onNavigate}
      className="tl-rail__brand"
      aria-label="Timberloop dashboard"
    >
      <span className="tl-rail__mark" aria-hidden="true">
        <BrandMark className="h-[23px] w-[23px]" />
      </span>
      <span className="tl-rail__word">Timberloop</span>
    </Link>
  )
}

function RailBody({ layoutId, onNavigate, closeButton, collapsed = false, onToggleCollapse }) {
  const status = useSessionStore((s) => s.status)
  const isTimerActive = status === 'running' || status === 'paused'
  const role = useUserStore((s) => s.role)
  const isAuthenticated = useUserStore((s) => s.isAuthenticated)
  const displayName = useUserStore((s) => s.displayName)
  const avatarInitial = useUserStore((s) => s.avatarInitial)
  const treeCount = useForestStore((s) => s.trees.length)

  const collectItems = NAV_LINKS.filter((link) => COLLECT_ROUTES.includes(link.to))
  if (role === 'admin') collectItems.push({ to: '/admin', label: 'Admin' })
  const sections = [
    { label: 'Practice', items: NAV_LINKS.filter((link) => PRACTICE_ROUTES.includes(link.to)) },
    { label: 'Collect', items: collectItems },
  ]

  const linkClass = ({ isActive }) => `tl-rail__link${isActive ? ' is-active' : ''}`

  return (
    <>
      <div className={closeButton ? 'tl-sheet__head' : undefined}>
        <Brand onNavigate={onNavigate} />
        {onToggleCollapse && (
          <button type="button" className="tl-rail__collapse" onClick={onToggleCollapse}
            aria-label={collapsed ? 'Expand navigation' : 'Collapse navigation'}
            aria-expanded={!collapsed} title={collapsed ? 'Expand navigation' : 'Collapse navigation'}>
            {collapsed ? <PanelLeftOpen size={17} aria-hidden="true" /> : <PanelLeftClose size={17} aria-hidden="true" />}
          </button>
        )}
        {closeButton}
      </div>

      <Link to="/session" onClick={onNavigate} className="tl-rail__cta">
        <Play size={14} strokeWidth={2.4} aria-hidden="true" />
        Start a focus session
      </Link>

      <nav aria-label="Primary" className="tl-rail__nav">
        {sections.map((section) => (
          <div key={section.label}>
            <p className="tl-rail__label">{section.label}</p>
            <ul className="tl-rail__group" style={{ listStyle: 'none', margin: 0, padding: 0 }}>
              {section.items.map(({ to, label }) => {
                const Icon = NAV_ICONS[to] || Trees
                return (
                  <li key={to}>
                    <NavLink to={to} onClick={onNavigate} className={linkClass}>
                      {({ isActive }) => (
                        <>
                          {isActive && (
                            <motion.span
                              layoutId={layoutId}
                              className="tl-rail__pill"
                              transition={{ type: 'spring', stiffness: 520, damping: 42, mass: 0.7 }}
                              aria-hidden="true"
                            />
                          )}
                          <Icon size={17} strokeWidth={1.9} className="tl-rail__icon" aria-hidden="true" />
                          <span className="tl-rail__text">{label}</span>
                          {to === '/session' && isTimerActive && (
                            <span className="tl-rail__dot" aria-label="Session active" />
                          )}
                        </>
                      )}
                    </NavLink>
                  </li>
                )
              })}
            </ul>
          </div>
        ))}
      </nav>

      <div className="tl-rail__foot">
        <Link to="/forest" onClick={onNavigate} className="tl-rail__forest">
          <Trees size={14} aria-hidden="true" />
          <span>
            {treeCount} {treeCount === 1 ? 'tree' : 'trees'} in your forest
          </span>
        </Link>
        <NavLink to="/account" onClick={onNavigate} className={linkClass}>
          {({ isActive }) => (
            <>
              {isActive && (
                <motion.span
                  layoutId={layoutId}
                  className="tl-rail__pill"
                  transition={{ type: 'spring', stiffness: 520, damping: 42, mass: 0.7 }}
                  aria-hidden="true"
                />
              )}
              <User size={17} strokeWidth={1.9} className="tl-rail__icon" aria-hidden="true" />
              <span className="tl-rail__text">Account</span>
            </>
          )}
        </NavLink>
        <NavLink to="/settings" onClick={onNavigate} className={linkClass}>
          {({ isActive }) => (
            <>
              {isActive && (
                <motion.span
                  layoutId={layoutId}
                  className="tl-rail__pill"
                  transition={{ type: 'spring', stiffness: 520, damping: 42, mass: 0.7 }}
                  aria-hidden="true"
                />
              )}
              <Settings size={17} strokeWidth={1.9} className="tl-rail__icon" aria-hidden="true" />
              <span className="tl-rail__text">Settings</span>
            </>
          )}
        </NavLink>

        {isAuthenticated && (
          <Link to="/account" onClick={onNavigate} className="tl-rail__user">
            <span className="tl-rail__avatar" aria-hidden="true">
              {avatarInitial || displayName?.[0]?.toUpperCase() || 'U'}
            </span>
            <span className="tl-rail__user-meta">
              <span className="tl-rail__user-name">{displayName || 'Your account'}</span>
              <span className="tl-rail__user-sub">
                {role === 'admin' ? 'Admin' : 'Signed in'}
              </span>
            </span>
          </Link>
        )}
      </div>
    </>
  )
}

export default function Navbar() {
  const [open, setOpen] = useState(false)
  const [collapsed, setCollapsed] = useState(() => {
    try { return localStorage.getItem('timberloop-nav-collapsed') === 'true' } catch { return false }
  })
  const treeCount = useForestStore((s) => s.trees.length)
  const isAuthenticated = useUserStore((s) => s.isAuthenticated)
  const displayName = useUserStore((s) => s.displayName)
  const avatarInitial = useUserStore((s) => s.avatarInitial)
  const location = useLocation()

  // A navigation always dismisses the mobile sheet.
  useEffect(() => {
    setOpen(false)
  }, [location.pathname])

  const openCommand = () => window.dispatchEvent(new CustomEvent('timberloop:command'))
  const toggleCollapsed = () => setCollapsed((value) => {
    const next = !value
    try { localStorage.setItem('timberloop-nav-collapsed', String(next)) } catch { /* preference is optional */ }
    return next
  })

  return (
    <>
      <aside className={`tl-sidebar${collapsed ? ' is-collapsed' : ''}`} aria-label="Sidebar">
        <RailBody layoutId="rail-active" collapsed={collapsed} onToggleCollapse={toggleCollapsed} />
      </aside>

      <header className="tl-topbar">
        <div className="tl-topbar__inner">
          <button
            type="button"
            className="tl-topbar__menu"
            aria-label="Open navigation"
            aria-haspopup="dialog"
            aria-expanded={open}
            aria-controls="mobile-nav"
            onClick={() => setOpen(true)}
          >
            <Menu size={20} aria-hidden="true" />
          </button>
          <button
            type="button"
            className="tl-topbar__search-mobile"
            aria-label="Search pages and actions"
            onClick={openCommand}
          >
            <Search size={18} aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={openCommand}
            className="tl-topbar__search"
            aria-label="Search pages and actions"
            aria-keyshortcuts="Meta+K Control+K"
          >
            <Search size={15} strokeWidth={2} aria-hidden="true" />
            <span className="tl-topbar__search-text">Search or jump to…</span>
            <span className="kbd" aria-hidden="true">
              ⌘K
            </span>
          </button>

          <span className="tl-topbar__spacer" />

          <Link
            to="/forest"
            className="tl-topbar__tree"
            aria-label={`Your forest: ${treeCount} ${treeCount === 1 ? 'tree' : 'trees'}`}
          >
            <Trees size={14} aria-hidden="true" />
            <span>
              {treeCount} {treeCount === 1 ? 'tree' : 'trees'}
            </span>
          </Link>
          <NotificationBell />
          <ThemeToggle className="tl-topbar__icon" />
          {isAuthenticated && (
            <Link
              to="/account"
              aria-label={`Profile${displayName ? `: ${displayName}` : ''}`}
              title="Your profile"
              className="tl-topbar__profile"
            >
              {avatarInitial || displayName?.[0]?.toUpperCase() || 'U'}
            </Link>
          )}
        </div>
      </header>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          id="mobile-nav"
          side="left"
          title="Navigation"
          description="Move between pages in Timberloop."
        >
          <RailBody
            layoutId="sheet-nav-active"
            onNavigate={() => setOpen(false)}
            closeButton={
              <SheetClose asChild>
                <button type="button" className="tl-sheet__close" aria-label="Close navigation">
                  <X size={19} aria-hidden="true" />
                </button>
              </SheetClose>
            }
          />
        </SheetContent>
      </Sheet>
    </>
  )
}
