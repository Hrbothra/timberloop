import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/**
 * APPEARANCE — user-selected background colour for the focus experience.
 *
 * The timer page uses a light, warm surface (matching the rest of the app)
 * rather than a stark dark screen. The user can pick from a few curated
 * backgrounds or set any custom colour, stored persistently.
 */

// Preset swatches.
export const BACKGROUND_OPTIONS = Object.freeze([
  { id: 'cream', label: 'Cream', bg: '#f7f2e3' },
  { id: 'forest', label: 'Forest', bg: '#e6efe4' },
  { id: 'charcoal', label: 'Charcoal', bg: '#232a24' },
  { id: 'clay', label: 'Clay', bg: '#f0e3d2' },
  { id: 'sage', label: 'Sage', bg: '#e3ece2' },
])

// A custom background is stored as a literal `#rrggbb` (or `#rgb`) value in the
// same `background` field. These helpers tell preset vs custom apart.
export const isPresetBackground = (id) => BACKGROUND_OPTIONS.some((o) => o.id === id)
export function backgroundColor(background) {
  if (background && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(background)) return background
  const preset = BACKGROUND_OPTIONS.find((o) => o.id === background)
  return preset ? preset.bg : BACKGROUND_OPTIONS[0].bg
}

export const useAppearanceStore = create(
  persist(
    (set) => ({
      background: 'cream', // preset id OR a hex like '#a3c2b1'
      setBackground: (id) => set({ background: isPresetBackground(id) ? id : '#f7f2e3' }),
      setCustomBackground: (hex) => set({ background: /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex) ? hex : 'cream' }),
    }),
    { name: 'ff-appearance-v1', partialize: (s) => ({ background: s.background }) },
  ),
)