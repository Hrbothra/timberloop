import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { SHOP_COLLECTION } from './species.js'
import { afterPurchase } from './rewardPipeline.js'

// The full species catalog, decorated for the shop.
// (oak is the starter; everything else is a real, earnable species.)
export { SHOP_COLLECTION }

// Backwards-compatible alias (older page code referenced SHOP_ITEMS).
export { SHOP_COLLECTION as SHOP_ITEMS }

// Convenience re-export of the full species list for pages.
export { SPECIES as SPECIES_LIST, speciesVisual, getSpecies } from './species.js'

export const TRAIT_DESCRIPTIONS = Object.freeze({})

/**
 * SHOP store — the species collection & the UX economy.
 *
 * Species are earned with XP from real completed focus sessions (the only
 * currency; there is no invented secondary token). The starter oak is free.
 */
export const useShopStore = create(
  persist(
    (set, get) => ({
      ownedSpecies: ['oak'], // starter always owned
      xp: 0,
      cosmetics: 0,
      ownedCosmetics: [], // cosmetic title ids bought with cosmetic currency
      equippedCosmetic: null,
      purchasedAt: {},

      // Returns the XP cost to unlock a species based on how many species are already owned.
      getSpeciesPrice: (speciesId) => {
        if (speciesId === 'oak') return 0; // starter is free
        const ownedCount = get().ownedSpecies.length; // includes oak
        // first purchased species (when ownedCount == 1) costs 500
        const base = 500;
        const exponent = ownedCount - 1; // number of purchased species so far
        const price = base * Math.pow(1.05, exponent);
        return Math.round(price); // round to nearest integer XP
      },

      buySpecies: (id) => {
        const item = SHOP_COLLECTION.find((i) => i.id === id)
        if (!item || item.alreadyOwned || get().ownedSpecies.includes(item.speciesId)) return false
        const price = get().getSpeciesPrice(id)
        if (get().xp < price) return false
        set((s) => ({
          ownedSpecies: [...s.ownedSpecies, item.speciesId],
          xp: s.xp - price,
          purchasedAt: { ...s.purchasedAt, [item.speciesId]: new Date().toISOString() },
        }))
        // Fire the coherent post-purchase cascade (achievements + notification).
        afterPurchase({ spent: price, species: item.speciesId })
        return true
      },

      hasSpecies: (id) => get().ownedSpecies.includes(id),
      addXp: (amount) => set((s) => ({ xp: Math.max(0, s.xp + (Math.round(Number(amount)) || 0)) })),
      addCosmetics: (amount) => set((s) => ({ cosmetics: Math.max(0, s.cosmetics + (Math.round(Number(amount)) || 0)) })),
      applyReward: ({ xp, cosmeticCurrency }) =>
        set((s) => ({
          xp: Math.max(0, s.xp + (Math.round(Number(xp)) || 0)),
          cosmetics: Math.max(0, s.cosmetics + (Math.round(Number(cosmeticCurrency)) || 0)),
        })),
    }),
    {
      name: 'ff-shop-v2',
      partialize: (s) => ({
        ownedSpecies: s.ownedSpecies,
        xp: s.xp,
        cosmetics: s.cosmetics,
        ownedCosmetics: s.ownedCosmetics,
        equippedCosmetic: s.equippedCosmetic,
        purchasedAt: s.purchasedAt,
      }),
    },
  ),
);
