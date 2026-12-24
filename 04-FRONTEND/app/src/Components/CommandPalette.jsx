/**
 * CommandPalette — keyboard-first navigation for the whole app.
 *
 * Opens with Cmd/Ctrl+K or the navbar search control. Filter by typing,
 * move with Arrow keys, open with Enter, dismiss with Escape. Navigation and
 * the theme toggle are real actions over the existing routes/store — nothing
 * here duplicates or bypasses app logic.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useThemeStore } from '../State/themeStore.js'

const ROUTE_ACTIONS = [
  { id: 'dashboard', label: 'Dashboard', hint: 'Your focus home', to: '/dashboard', keywords: 'home overview' },
  { id: 'session', label: 'Start a focus session', hint: 'Timer and growing tree', to: '/session', keywords: 'timer focus start' },
  { id: 'goals', label: 'Goals', hint: 'Objectives and roadmaps', to: '/goals', keywords: 'plan roadmap objective' },
  { id: 'forest', label: 'Forest', hint: 'Your living collection', to: '/forest', keywords: 'trees collection' },
  { id: 'shop', label: 'Tree collection', hint: 'Species and unlocks', to: '/shop', keywords: 'shop species buy unlock' },
  { id: 'statistics', label: 'Insights', hint: 'Focus statistics', to: '/statistics', keywords: 'stats statistics progress' },
  { id: 'ranked', label: 'Ranked', hint: 'Competitive focus ladder', to: '/ranked', keywords: 'leaderboard compete' },
  { id: 'chat', label: 'Coach', hint: 'AI study and focus coach', to: '/chat', keywords: 'chat ai help' },
  { id: 'meditation', label: 'Meditation Space', hint: 'Breathing & focus soundscapes', to: '/meditation', keywords: 'breath calm audio sound rain binaural' },
  { id: 'games', label: 'Mind Games', hint: 'Memory grid, Stroop & digit span', to: '/games', keywords: 'memory brain focus warm up games' },
  { id: 'account', label: 'Account', hint: 'Profile and joined date', to: '/account', keywords: 'profile user' },
  { id: 'settings', label: 'Settings', hint: 'Appearance, data, defaults', to: '/settings', keywords: 'theme preferences data export' },
  { id: 'home', label: 'Landing page', hint: 'The public overview', to: '/home', keywords: 'about marketing' },
  { id: 'about', label: 'About', hint: 'Why Timberloop exists', to: '/about', keywords: 'story project' },
  { id: 'faqs', label: 'FAQs', hint: 'Common questions', to: '/faqs', keywords: 'help questions' },
  { id: 'privacy', label: 'Privacy policy', hint: 'How data is handled', to: '/privacy', keywords: 'cookies data' },
]

export default function CommandPalette() {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [index, setIndex] = useState(0)
  const inputRef = useRef(null)
  const restoreRef = useRef(null)
  const keyboardOpenRef = useRef(false)
  const navigate = useNavigate()
  const toggleDarkMode = useThemeStore((s) => s.toggleDarkMode)

  const close = useCallback(() => {
    const target = restoreRef.current
    restoreRef.current = null
    setOpen(false)
    setQuery('')
    setIndex(0)
    if (!target) return
    if (keyboardOpenRef.current) {
      target.focus?.()
    } else if (document.activeElement === target) {
      // Pointer-opened palette: drop the focus ring from the trigger.
      target.blur?.()
    }
  }, [])

  const openPalette = useCallback((byKeyboard = false) => {
    restoreRef.current = document.activeElement
    keyboardOpenRef.current = byKeyboard
    setOpen(true)
  }, [])

  // Global shortcut + the navbar trigger.
  useEffect(() => {
    const onKey = (event) => {
      if ((event.metaKey || event.ctrlKey) && String(event.key).toLowerCase() === 'k') {
        event.preventDefault()
        if (open) close()
        else openPalette(true)
        return
      }
      if (event.key === 'Escape' && open) close()
    }
    const onCommand = () => openPalette(false)
    window.addEventListener('keydown', onKey)
    window.addEventListener('timberloop:command', onCommand)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('timberloop:command', onCommand)
    }
  }, [open, close, openPalette])

  // Focus the field, keep the page behind the dialog still.
  useEffect(() => {
    if (!open) return undefined
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.clearTimeout(timer)
      document.body.style.overflow = previous
    }
  }, [open])

  const actions = useMemo(
    () => [
      ...ROUTE_ACTIONS,
      {
        id: 'toggle-theme',
        label: 'Toggle dark mode',
        hint: 'Switch between light and dark',
        keywords: 'theme appearance contrast',
        run: () => toggleDarkMode(),
      },
    ],
    [toggleDarkMode]
  )

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return actions
    return actions.filter((action) =>
      `${action.label} ${action.hint} ${action.keywords || ''}`.toLowerCase().includes(needle)
    )
  }, [actions, query])

  useEffect(() => {
    setIndex(0)
  }, [query])

  if (!open) return null

  const select = (action) => {
    if (!action) return
    close()
    if (action.to) navigate(action.to)
    else action.run?.()
  }

  const onInputKeyDown = (event) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setIndex((i) => Math.min(i + 1, Math.max(0, filtered.length - 1)))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setIndex((i) => Math.max(i - 1, 0))
    } else if (event.key === 'Enter') {
      event.preventDefault()
      select(filtered[index])
    }
  }

  const activeAction = filtered[index]

  return (
    <div
      className="fixed inset-0 z-[80] flex items-start justify-center bg-ink/40 px-4 pt-[12vh] backdrop-blur-[2px] animate-fade-in"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) close()
      }}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Command palette"
        className="w-full max-w-lg overflow-hidden rounded-xl border border-line bg-surface shadow-pop animate-pop-in"
      >
        <div className="flex items-center gap-3 border-b border-line px-4">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0 text-faint" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
          <input
            ref={inputRef}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            onKeyDown={onInputKeyDown}
            placeholder="Jump to a page or run an action…"
            role="combobox"
            aria-expanded="true"
            aria-controls="command-list"
            aria-autocomplete="list"
            aria-activedescendant={activeAction ? `command-${activeAction.id}` : undefined}
            className="h-14 w-full bg-transparent text-sm text-ink placeholder:text-faint focus:outline-none"
          />
          <span className="kbd shrink-0">Esc</span>
        </div>

        <div id="command-list" role="listbox" aria-label="Commands" className="max-h-[min(24rem,50vh)] overflow-y-auto p-2">
          {filtered.length === 0 ? (
            <p className="px-3 py-8 text-center text-sm text-muted">No matches for “{query}”.</p>
          ) : (
            filtered.map((action, i) => (
              <div
                key={action.id}
                id={`command-${action.id}`}
                role="option"
                aria-selected={i === index}
                onMouseEnter={() => setIndex(i)}
                onClick={() => select(action)}
                className={`flex cursor-pointer items-center justify-between gap-3 rounded-lg2 px-3 py-2.5 ${
                  i === index ? 'bg-brand-600/10 dark:bg-white/10' : ''
                }`}
              >
                <span className="min-w-0">
                  <span className="block text-sm font-semibold text-ink">{action.label}</span>
                  <span className="block text-xs text-muted">{action.hint}</span>
                </span>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className="shrink-0 text-faint" aria-hidden="true">
                  <path d="m9 6 6 6-6 6" />
                </svg>
              </div>
            ))
          )}
        </div>

        <div className="flex items-center justify-between border-t border-line px-4 py-2 text-[11px] text-faint">
          <span>↑ ↓ to navigate · ↵ to open</span>
          <span className="hidden sm:inline">⌘K to close</span>
        </div>
      </div>
    </div>
  )
}
