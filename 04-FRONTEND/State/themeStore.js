/**
 * THEME STORE — dark/light mode, accent colour, system preference detection.
 *
 * Three theme modes: 'system' (follows prefers-color-scheme), 'light', 'dark'.
 * Only user choices are persisted (`ff-theme`); `resolvedMode` is always
 * re-derived at runtime so a stale value can never win over the user's pick.
 *
 * Every entry point is defensive: corrupt storage, invalid modes, missing
 * matchMedia and SSR (no window/document) all fall back to a safe default
 * instead of throwing during boot.
 *
 * @module State/themeStore
 */
import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/** Valid theme modes — the only values `themeMode` may ever hold. */
export const THEME_MODES = Object.freeze(['system', 'light', 'dark'])

/** Preset accent colors for the swatch picker. */
export const ACCENT_COLORS = [
  { id: 'green', hex: '#2F6C41', label: 'Forest' },
  { id: 'blue', hex: '#2563EB', label: 'Sky' },
  { id: 'purple', hex: '#7C3AED', label: 'Amethyst' },
  { id: 'rose', hex: '#E11D48', label: 'Rose' },
  { id: 'amber', hex: '#D97706', label: 'Amber' },
  { id: 'teal', hex: '#0D9488', label: 'Teal' },
  { id: 'slate', hex: '#475569', label: 'Slate' },
]

const DEFAULT_ACCENT = ACCENT_COLORS[0].hex

/**
 * Validate a hex colour string. Accepts `#rgb` or `#rrggbb` only.
 * @param {unknown} hex
 * @returns {boolean}
 */
export function isValidHex(hex) {
  return typeof hex === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex)
}

/**
 * Read the OS colour preference. Safe without a DOM (defaults to light).
 * @returns {'light' | 'dark'}
 */
function getSystemPreference() {
  try {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return 'light'
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

/**
 * Apply a resolved theme to the document element.
 * @param {'light' | 'dark'} resolved
 */
export function applyTheme(resolved) {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  if (resolved === 'dark') {
    root.classList.add('dark')
    root.style.colorScheme = 'dark'
  } else {
    root.classList.remove('dark')
    root.style.colorScheme = 'light'
  }
}

/**
 * Apply accent colour as a CSS custom property + meta tag.
 * @param {string} hex - Validated hex colour.
 */
export function applyAccent(hex) {
  if (typeof document === 'undefined' || !isValidHex(hex)) return
  const root = document.documentElement
  root.style.setProperty('--accent', hex)
  root.style.setProperty('--accent-hover', hex)
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.setAttribute('content', hex)
}

export const useThemeStore = create(
  persist(
    (set, get) => ({
      /** @type {'system' | 'light' | 'dark'} */
      themeMode: 'system',
      /** @type {string} */
      accentHex: DEFAULT_ACCENT,
      /** @type {string|null} */
      accentId: 'green',
      /** @type {'light' | 'dark'} */
      resolvedMode: getSystemPreference(),

      toggleDarkMode: () => {
        const next = get().resolvedMode === 'dark' ? 'light' : 'dark'
        set({ resolvedMode: next, themeMode: next })
      },

      /**
       * Set theme mode. Invalid modes are rejected (returns false) instead of
       * silently persisting a value the rest of the app cannot resolve.
       * @param {'system' | 'light' | 'dark'} mode
       * @returns {boolean}
       */
      setThemeMode: (mode) => {
        if (!THEME_MODES.includes(mode)) return false
        set({ themeMode: mode, resolvedMode: mode === 'system' ? getSystemPreference() : mode })
        return true
      },

      /**
       * Set accent colour by hex. Invalid input is rejected.
       * @param {string} hex
       * @returns {boolean}
       */
      setAccentColor: (hex) => {
        if (!isValidHex(hex)) return false
        set({ accentHex: hex, accentId: null })
        return true
      },

      /** Set accent by preset id. Unknown ids are a no-op. */
      setAccentById: (id) => {
        const color = ACCENT_COLORS.find((c) => c.id === id)
        if (!color) return false
        set({ accentId: id, accentHex: color.hex })
        return true
      },

      /**
       * Initialize + subscribe to OS changes. Returns a cleanup function.
       * @returns {() => void}
       */
      initTheme: () => {
        const { themeMode } = get()
        const safeMode = THEME_MODES.includes(themeMode) ? themeMode : 'system'
        set({ resolvedMode: safeMode === 'system' ? getSystemPreference() : safeMode })

        if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
          return () => {}
        }
        try {
          const mq = window.matchMedia('(prefers-color-scheme: dark)')
          const handler = (e) => {
            if (get().themeMode === 'system') set({ resolvedMode: e.matches ? 'dark' : 'light' })
          }
          if (mq.addEventListener) {
            mq.addEventListener('change', handler)
            return () => mq.removeEventListener('change', handler)
          }
          if (mq.addListener) {
            mq.addListener(handler)
            return () => mq.removeListener(handler)
          }
        } catch {
          /* matchMedia unavailable — explicit modes still work */
        }
        return () => {}
      },
    }),
    {
      name: 'ff-theme',
      partialize: (s) => ({
        themeMode: THEME_MODES.includes(s.themeMode) ? s.themeMode : 'system',
        accentHex: isValidHex(s.accentHex) ? s.accentHex : DEFAULT_ACCENT,
        accentId: s.accentId ?? null,
      }),
    },
  ),
)

/**
 * Safely apply a theme mode with validation. Keeps resolvedMode in sync.
 * @param {'system' | 'light' | 'dark'} mode
 * @returns {boolean}
 */
export function safeSetThemeMode(mode) {
  return useThemeStore.getState().setThemeMode(mode)
}

/**
 * Safely set accent colour with full validation.
 * @param {string} hex
 * @returns {boolean}
 */
export function safeSetAccentColor(hex) {
  return useThemeStore.getState().setAccentColor(hex)
}
