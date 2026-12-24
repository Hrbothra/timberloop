/**
 * cosmetics.js — cosmetic titles bought with cosmetic currency.
 *
 * Source of truth for both the frontend shop and the backend shop routes
 * (the server imports this file, like it imports species.js). Titles are
 * display-only flair and never change game balance.
 */
export const COSMETIC_ITEMS = Object.freeze([
  {
    id: 'title-sprout',
    name: 'Seedling',
    kind: 'title',
    cost: 20,
    blurb: 'A small green start for new forest keepers.',
  },
  {
    id: 'title-ranger',
    name: 'Forest Ranger',
    kind: 'title',
    cost: 40,
    blurb: 'You know every trail and every tree.',
  },
  {
    id: 'title-owl',
    name: 'Night Owl',
    kind: 'title',
    cost: 60,
    blurb: 'Your best focus hours come after dark.',
  },
  {
    id: 'title-architect',
    name: 'Mind Architect',
    kind: 'title',
    cost: 80,
    blurb: 'You build deep work systems that last.',
  },
])

export const COSMETIC_BY_ID = new Map(COSMETIC_ITEMS.map((item) => [item.id, item]))

export function getCosmetic(id) {
  return COSMETIC_BY_ID.get(id) || null
}

export function cosmeticTitle(id) {
  return getCosmetic(id)?.name || null
}
