/**
 * NotificationBell.jsx — Unread indicator + dropdown notification center.
 *
 * Shows a persistent unread badge and opens a panel listing recent
 * notifications from the notificationStore. Users can mark individual or all
 * notifications as read, or clear them. Accessible: the button is labeled,
 * the panel is focus-managed, and Escape closes it.
 *
 * // ui-ux-pro-max skill: notification bell / dropdown, §Patterns
 */
import { useEffect, useRef, useState } from 'react'
import { useNotificationStore } from '../State/notificationStore.js'
import { formatDate, DATE_MEDIUM } from '../Utils/time.js'

const TYPE_ICON = {
  info: {
    cls: 'text-brand-500',
    path: 'M12 8v4M12 16h.01M12 3v0a9 9 0 1 0 0 18 9 9 0 0 0 0-18Z',
  },
  success: {
    cls: 'text-success',
    path: 'M9 12l2 2 4-4M12 3v0a9 9 0 1 1-.001 18A9 9 0 0 1 12 3Z',
  },
  warning: {
    cls: 'text-warn',
    path: 'M12 9v4M12 17h.01M10.3 3.9L1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z',
  },
}

export default function NotificationBell() {
  const notifications = useNotificationStore((s) => s.notifications)
  const markRead = useNotificationStore((s) => s.markRead)
  const markAllRead = useNotificationStore((s) => s.markAllRead)
  const clearAll = useNotificationStore((s) => s.clearAll)

  const unread = notifications.filter((n) => !n.read).length
  const [open, setOpen] = useState(false)
  const panelRef = useRef(null)
  const triggerRef = useRef(null)
  const firstItemRef = useRef(null)
  const keyboardOpenRef = useRef(false)

  // Move focus into the panel on open. On close, return focus to the bell only
  // for keyboard users; a pointer-opened panel should not leave a focus ring.
  useEffect(() => {
    if (open) {
      // Focus the first actionable item after a paint.
      const t = setTimeout(() => {
        (firstItemRef.current || panelRef.current)?.focus()
      }, 30)
      return () => clearTimeout(t)
    }
    const trigger = triggerRef.current
    if (!trigger) return undefined
    if (keyboardOpenRef.current) {
      trigger.focus()
    } else if (document.activeElement === trigger) {
      trigger.blur()
    }
    return undefined
  }, [open])

  // Close on Escape or outside click.
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') setOpen(false)
    }
    const onDoc = (e) => {
      if (panelRef.current && !panelRef.current.contains(e.target)) {
        setOpen(false)
      }
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onDoc)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onDoc)
    }
  }, [open])

  // Track item count so the panel re-clamps its aria state correctly.
  const shown = notifications.slice(0, 20)

  return (
    <div className="relative" ref={panelRef}>
      <button
        ref={triggerRef}
        type="button"
        onClick={(event) => {
          if (!open) keyboardOpenRef.current = event.detail === 0
          setOpen((o) => !o)
        }}
        className="relative inline-flex h-11 w-11 items-center justify-center rounded-md2 text-muted hover:bg-surface2 hover:text-ink"
        aria-label={`Notifications${unread ? `, ${unread} unread` : ''}`}
        aria-expanded={open}
        aria-haspopup="true"
        aria-controls="notification-panel"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
          <path d="M13.7 21a2 2 0 0 1-3.4 0" />
        </svg>
        {unread > 0 && (
          <span className="absolute right-1 top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent-500 px-1 text-[10px] font-bold text-white">
            {unread > 99 ? '99+' : unread}
          </span>
        )}
      </button>

      {open && (
        <div
          id="notification-panel"
          tabIndex={-1}
          className="absolute right-0 top-12 z-50 w-80 max-w-[calc(100vw-1.5rem)] overflow-hidden rounded-lg2 border border-line bg-surface shadow-xl outline-none"
          role="dialog"
          aria-label="Notifications"
        >
          <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
            <p className="text-sm font-semibold text-ink">Notifications</p>
            {notifications.length > 0 && (
              <button
                className="text-xs font-medium text-brand-600 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-brand-500"
                onClick={markAllRead}
              >
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto">
            {shown.length === 0 ? (
              <div className="px-4 py-10 text-center text-sm text-muted">
                You're all caught up.
              </div>
            ) : (
              shown.map((n) => {
                const type = TYPE_ICON[n.type] || TYPE_ICON.info
                return (
                  <button
                    key={n.id}
                    ref={shown[0].id === n.id ? firstItemRef : undefined}
                    type="button"
                    onClick={() => markRead(n.id)}
                    className={`flex w-full gap-3 px-4 py-3 text-left hover:bg-canvas transition-colors ${n.read ? '' : 'bg-brand-50/40'}`}
                  >
                    <span className={`mt-0.5 shrink-0 ${type.cls}`} aria-hidden="true">
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d={type.path} />
                      </svg>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-sm font-medium text-ink">{n.title}</span>
                      {n.body && <span className="mt-0.5 block text-xs leading-snug text-muted">{n.body}</span>}
                      <span className="mt-1 block text-[11px] text-faint">
                        {formatDate(n.createdAt, DATE_MEDIUM)}
                      </span>
                    </span>
                  </button>
                )
              })
            )}
          </div>

          {notifications.length > 0 && (
            <div className="border-t border-line px-4 py-2">
              <button
                className="text-xs font-medium text-muted hover:text-danger"
                onClick={clearAll}
              >
                Clear all
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}