import { useThemeStore } from '../State/themeStore.js'

/**
 * Compact light/dark switch for the app chrome.
 *
 * Reads `resolvedMode` (the *effective* theme) so the icon always matches what
 * is on screen, and writes through `toggleDarkMode()` which pins the explicit
 * `light`/`dark` choice in the theme store (leaving `system` mode to Settings).
 *
 * Accessibility: a real `<button>` with `aria-pressed` for the toggle state and
 * an explicit `aria-label` that describes the *action*, not the current icon.
 * Icons are `aria-hidden` since the label carries the meaning.
 *
 * @param {{className?: string}} props
 * @returns {JSX.Element}
 */
export default function ThemeToggle({ className = '' }) {
  const resolvedMode = useThemeStore((s) => s.resolvedMode)
  const toggleDarkMode = useThemeStore((s) => s.toggleDarkMode)
  const isDark = resolvedMode === 'dark'

  return (
    <button
      type="button"
      onClick={toggleDarkMode}
      aria-pressed={isDark}
      aria-label={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      title={isDark ? 'Switch to light theme' : 'Switch to dark theme'}
      className={`inline-flex h-10 w-10 items-center justify-center rounded-md2 text-brand-100 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none ${className}`}
    >
      {isDark ? (
        // Sun — shown when dark is active, i.e. the action is "go light".
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="4" />
          <path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M19.1 4.9l-1.4 1.4M6.3 17.7l-1.4 1.4" />
        </svg>
      ) : (
        // Moon — shown when light is active, i.e. the action is "go dark".
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M20.5 14.4A8.5 8.5 0 0 1 9.6 3.5a8.5 8.5 0 1 0 10.9 10.9z" />
        </svg>
      )}
    </button>
  )
}
