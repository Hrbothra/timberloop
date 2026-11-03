/**
 * ShopPage.jsx — The species collection.
 *
 * Not a generic ecommerce grid: it is the unlock layer of the forest
 * ecosystem. Every species is earned with XP for real, completed focus
 * sessions. All data below is live store state ââ‚¬” nothing fabricated.
 *
 * Redesigned to feel like a botanical collection/gallery, not an e-commerce store.
 */
import React, { useState } from 'react'
import { Link } from 'react-router-dom'
import TreeArt from '../Components/TreeArt.jsx'
import { useAppStore } from '../State/useAppStore.js'
import { SHOP_ITEMS, useShopStore } from '../State/shopStore.js'
import { useServerStore } from '../State/serverStore.js'
import { purchaseSpeciesOnServer } from '../State/serverSync.js'
import { useToast } from '../Components/ui/Toast.jsx'

/* Species for TreeArt thumbnails — SHOP_ITEMS ids already match TreeArt ids. */
const RARITY_CHIP = {
  starter: 'chip--muted',
  common: 'chip bg-teal-50 text-teal-700',
  rare: 'chip--accent',
  legendary: 'chip bg-brand-100 text-brand-700',
}

const FILTERS = [
  ['all', 'All'],
  ['owned', 'Owned'],
  ['locked', 'Locked'],
]

export default function ShopPage() {
  const shopFilter = useAppStore((s) => s.shopFilter)
  const setShopFilter = useAppStore((s) => s.setShopFilter)
  const xp = useShopStore((s) => s.xp)
  const cosmetics = useShopStore((s) => s.cosmetics)
  const ownedSpecies = useShopStore((s) => s.ownedSpecies)
  const buySpecies = useShopStore((s) => s.buySpecies)
  const toast = useToast()

  const [justUnlocked, setJustUnlocked] = useState(null)
  const [query, setQuery] = useState('')
  const [purchasing, setPurchasing] = useState(null)
  	const getSpeciesPrice = useShopStore((s) => s.getSpeciesPrice);
  // When linked to the backend the server catalog is authoritative for prices,
  // so the number shown is exactly what a purchase will charge.
  const linked = useServerStore((s) => s.linked)
  const catalogById = useServerStore((s) => s.catalogById)
  const priceFor = (speciesId) =>
    linked && catalogById[speciesId] != null ? catalogById[speciesId] : getSpeciesPrice(speciesId)

  const isOwnedBy = (speciesId) => ownedSpecies.includes(speciesId)

  const filtered = SHOP_ITEMS.filter((item) => {
    if (query && !item.name.toLowerCase().includes(query.toLowerCase())) return false
    return true
  })

  const total = SHOP_ITEMS.length
  const ownedCount = ownedSpecies.length
  const progress = Math.round((ownedCount / total) * 100)

  const handleUnlock = async (speciesId) => {
    // Double-purchase guard: ignore if already purchasing this species
    if (purchasing === speciesId) return
    setPurchasing(speciesId)

    try {
      if (linked) {
        // Backend purchase: authoritative balance + ownership, idempotent server-side.
        const res = await purchaseSpeciesOnServer(speciesId)
        if (!res.ok) {
          toast.error({ title: 'Purchase failed', description: res.error })
          return
        }
      } else if (!buySpecies(speciesId)) {
        return
      }
      setJustUnlocked(speciesId)
      toast.success({ title: 'Species unlocked', description: 'Added to your living forest collection.' })
      window.setTimeout(() => setJustUnlocked(null), 2200)
    } finally {
      setPurchasing(null)
    }
  }

  return (
    <main className="page">
      <header className="max-w-2xl">
        <p className="eyebrow">Collection</p>
        <h1 className="mt-2 font-display text-3xl font-bold text-ink sm:text-4xl">
          Tree Collection
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted sm:text-[15px]">
          Grow your forest by unlocking new species with the XP you earn from
          completing focus sessions. Each species is a unique addition to your
          living forest.
        </p>

        {/* Collection progress */}

        <div className="mt-6 rounded-lg2 border border-line bg-surface p-6">
          <div className="mb-4">
            <p className="text-sm font-medium text-ink">Collection progress</p>
          </div>
          <div className="flex items-center gap-4">
            <div className="flex-1">
              <div className="h-2 w-full bg-line2 rounded-full">
                <div
                  className="h-2 w-full rounded-full bg-gradient-to-r from-brand-600 to-brand-400"
                  style={{ width: `${progress}%` }}
                />
              </div>
            </div>
            <div className="text-sm font-medium text-ink">
              {ownedCount} of {total} species unlocked
            </div>
          </div>
          <p className="mt-2 text-xs text-muted">
            {progress}% of the collection discovered
          </p>
        </div>
      </header>

        {/* Balances */}

        <section
          aria-label="Your balances"
          className="mt-8 rounded-lg2 border border-line bg-surface"
        >
          <div className="grid gap-4 sm:grid-cols-2 px-4 sm:px-6">
            <div className="flex flex-col items-center p-4">
              <p className="text-sm font-medium text-ink">Focus XP</p>
              <p className="stat-value mt-1">
                {xp.toLocaleString()}
                <span className="ml-1 text-sm font-semibold text-faint">XP</span>
              </p>
            </div>
            <div className="flex flex-col items-center p-4">
              <p className="text-sm font-medium text-ink">Cosmetics</p>
              <p className="stat-value mt-1">
                {cosmetics.toLocaleString()}
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" className="ml-1 inline text-faint" aria-label="Cosmetics unit" role="img">
                  <path d="M12 4c1.2 3.4 2.4 4.6 5.8 5.8-3.4 1.2-4.6 2.4-5.8 5.8-1.2-3.4-2.4-4.6-5.8-5.8C9.6 8.6 10.8 7.4 12 4z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                </svg>
              </p>
            </div>
          </div>
          <div className="hairline px-4 sm:px-6 mt-2">
            <span className="chip chip--muted">XP earned from completed sessions</span>
          </div>
        </section>

        {/* Filters */}

        <nav
          aria-label="Filter collection"
          className="mt-6 flex flex-col sm:flex-row sm:items-center gap-3"
        >
          <div className="relative flex-1 max-w-sm">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input
              type="text"
              placeholder="Search species..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="field pl-9"
              aria-label="Search species"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {FILTERS.map(([value, label]) => {
              const active = shopFilter === value
              return (
                <button
                  key={value}
                  type="button"
                  onClick={() => setShopFilter(value)}
                  aria-pressed={active}
                  className={`btn btn--sm ${active ? 'btn--primary' : 'btn--secondary'}`}
                >
                  {label}
                </button>
              )
            })}
          </div>
        </nav>

      {/* Species gallery */}

      <section aria-label="Species collection" className="mt-8">
        {filtered.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state__icon">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className="text-brand-600" aria-hidden="true">
                <path d="M12 3c-4 3.2-6 7-6 10a6 6 0 0 0 12 0c0-2.4-1.3-4.9-3.4-6.8" />
              </svg>
            </div>
            <div className="space-y-4 text-center">
              {shopFilter === 'owned' && (
                <>
                  <p className="font-semibold text-ink">Nothing owned yet</p>
                  <p className="text-sm text-muted">
                    Spend XP to unlock your first species and begin your collection.
                  </p>
                </>
              )}
              {shopFilter === 'locked' && (
                <>
                  <p className="font-semibold text-ink">Everything unlocked</p>
                  <p className="text-sm text-muted">
                    You have discovered every species in the collection.
                  </p>
                </>
              )}
              {shopFilter === 'all' && (
                <p className="text-sm text-muted">
                  The collection is complete. Return to the forest to continue growing.
                </p>
              )}
            </div>
            {shopFilter === 'all' && (
              <Link to="/session" className="btn btn--primary btn--sm mt-4">
                Start a focus session
              </Link>
            )}
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((item) => {
              const owned = isOwnedBy(item.speciesId)
              	const speciesPrice = priceFor(item.speciesId)
              	const affordable = xp >= speciesPrice
              	const gap = speciesPrice - xp
              const starter = !!item.alreadyOwned

              return (
                <article
                  key={item.id}
                  className="flex flex-col items-center rounded-lg2 border border-line bg-surface p-6 hover:bg-surface2 transition-colors cursor-pointer"
                >
                  {/* Thumbnail */}

                  <div className="w-48 h-48 flex items-center justify-center rounded-lg2 bg-surface2 mb-4">
                    <TreeArt
                      species={item.speciesId}
                      stage="mature"
                      className="w-36 h-36"
                    />
                  </div>

                  {/* Info */}

                  <div className="text-center space-y-2">
                    <div className="flex items-center justify-between gap-2 w-full">
                      <h2 className="font-display text-lg font-bold text-ink">
                        {item.name}
                      </h2>
                      <span
                        className={`chip ${starter ? 'chip--muted' : RARITY_CHIP[item.rarity] || 'chip--accent'}`}
                      >
                        {starter ? 'Starter' : item.rarity}
                      </span>
                    </div>
                    <p className="text-xs leading-relaxed text-muted max-w-md">
                      {item.description}
                    </p>
                    <div className="mt-4">
                      {owned ? (
                        justUnlocked === item.speciesId ? (
                          <span className="chip chip--success animate-pop-in">
                            Recently added
                          </span>
                        ) : (
                          <span className="chip chip--success">In your collection</span>
                        )
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={!affordable || purchasing === item.speciesId}
                            onClick={() => handleUnlock(item.speciesId)}
                            className={`btn w-full ${affordable && !purchasing ? 'btn--primary' : 'btn--secondary'} disabled:opacity-50`}
                          >
                            {purchasing === item.speciesId
                              ? 'Unlocking…'
                              : affordable
                                ? `Add to collection (${speciesPrice} XP)`
                                : 'Add to collection'}
                          </button>
                          {!affordable && (
                            <p className="mt-2 text-center text-xs text-muted">
                              Need {gap.toLocaleString()} more XP to discover
                            </p>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </article>
              )
            })}
          </div>
        )}
      </section>

      {/* Footer */}

      <footer className="hairline mt-10 pt-6 text-center text-xs text-faint">
        The collection grows with XP from completed focus sessions.
      </footer>
    </main>
  )
}
