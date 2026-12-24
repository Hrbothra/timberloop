/**
 * FloatingMiniTimer — the "mini popup" focus indicator.
 *
 * A prominent floating card pinned to the bottom-centre of the window that
 * appears as soon as a focus session is running or paused. The user sees the
 * time remaining, species icon, and a link back to the full session page.
 * It pulses with a soft glow when the timer is running so it draws attention
 * without being distracting. Clicking it navigates to the full session page.
 */
import { Link, useLocation } from 'react-router-dom'
import { useSessionStore, SESSION_STATUS } from '../State/sessionStore.js'
import { useShopStore } from '../State/shopStore.js'
import { formatClock } from '../Utils/time.js'
import TreeArt from './TreeArt.jsx'

export default function FloatingMiniTimer() {
  const status = useSessionStore((s) => s.status)
  const secondsRemaining = useSessionStore((s) => s.secondsRemaining)
  const durationMinutes = useSessionStore((s) => s.durationMinutes)
  // Field is `sessionSpecies` on the store — reading `speciesId` here always
  // fell back to oak, so the mini timer ignored the species you were growing.
  const sessionSpecies = useSessionStore((s) => s.sessionSpecies)
  const ownedSpecies = useShopStore((s) => s.ownedSpecies)

  const location = useLocation()

  // Show only while a session is running or paused. The session page has its
  // own timer, and the dashboard shows an inline resume banner instead.
  const activeStatus = status === SESSION_STATUS.RUNNING || status === SESSION_STATUS.PAUSED
  if (!activeStatus || location.pathname.startsWith('/session') || location.pathname === '/dashboard') return null

  const progress = durationMinutes > 0 ? 1 - secondsRemaining / (durationMinutes * 60) : 0
  const active = status === SESSION_STATUS.RUNNING
  const species = ownedSpecies.includes(sessionSpecies) ? sessionSpecies : 'oak'

  const timeStr = formatClock(Math.abs(secondsRemaining))

  const isComplete = status === SESSION_STATUS.COMPLETED

  return (
    <Link
      to="/session"
      className="fixed bottom-6 left-1/2 z-[60] flex -translate-x-1/2 items-center gap-4 rounded-2xl border border-line bg-surface px-6 py-4 shadow-lg transition-all hover:shadow-xl hover:-translate-y-1 focus:outline-none focus:ring-2 focus:ring-brand-500/30"
    >
      {/* Pulse ring when running */}  
      {active && (
        <span className="absolute inset-0 rounded-2xl border-2 border-brand-400/30 animate-pulse pointer-events-none" />  
      )}

      {/* Circular progress and timer */}
      <div className="relative flex-1">
        <svg className="h-12 w-12" viewBox="0 0 36 36" xmlns="http://www.w3.org/2000/svg">
          {/* Background circle */}
          <circle cx="18" cy="18" r="15.5" fill="none" stroke="#e5e7eb" strokeWidth="2"/>
          {/* Progress circle */}
          <circle
            cx="18"
            cy="18"
            r="15.5"
            fill="none"
            stroke={isComplete ? '#10b981' : active ? '#3b82f6' : '#f59e0b'}
            strokeWidth="2"
            strokeDasharray={`${Math.min(100, Math.max(0, progress * 100))},100`}
            strokeDashoffset="0"
            strokeLinecap="round"
            transform="rotate(-90 18 18)"
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <span className={`font-mono text-base font-semibold tracking-wider tabular-nums ${  
            isComplete ? 'text-success' : active ? 'text-brand-700' : 'text-amber-600'  
          }`}>  
            {timeStr}  
          </span>
        </div>
      </div>

      {/* Species icon */}
      <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-xl bg-success/10">
        <TreeArt species={species} size={24} />
      </span>

      {/* Status label */}
      <span className="hidden sm:inline text-[11px] font-medium text-muted">
        {isComplete ? 'Complete' : active ? 'Focus' : 'Paused'}
      </span>

      {/* Status dot */}
      <span className={`h-2.5 w-2.5 rounded-full flex-shrink-0 ${  
        isComplete ? 'bg-success' : active ? 'bg-brand-500' : 'bg-amber-400'  
      }`} />  
    </Link>
  )
}
