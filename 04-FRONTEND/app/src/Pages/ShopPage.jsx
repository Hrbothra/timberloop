/**
 * ShopPage.jsx — The species collection.
 *
 * Not a generic ecommerce grid: it is the unlock layer of the forest
 * ecosystem. Every species is earned with XP for real, completed focus
 * sessions. All data below is live store state — nothing fabricated.
 *
 * Redesigned to feel like a botanical collection/gallery, not an e-commerce store.
 */
import React, { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'framer-motion'
import TreeArt from '../Components/TreeArt.jsx'
import { useAppStore } from '../State/useAppStore.js'
import { SHOP_ITEMS, useShopStore } from '../State/shopStore.js'
import { useServerStore } from '../State/serverStore.js'
import { purchaseSpeciesOnServer, purchaseCosmeticOnServer, equipCosmeticOnServer } from '../State/serverSync.js'
import { COSMETIC_ITEMS, cosmeticTitle } from '../State/cosmetics.js'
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
  const navigate = useNavigate()
  const shopFilter = useAppStore((s) => s.shopFilter)
  const setShopFilter = useAppStore((s) => s.setShopFilter)
  const xp = useShopStore((s) => s.xp)
  const cosmetics = useShopStore((s) => s.cosmetics)
  const ownedSpecies = useShopStore((s) => s.ownedSpecies)
  const ownedCosmetics = useShopStore((s) => s.ownedCosmetics) || []
  const equippedCosmetic = useShopStore((s) => s.equippedCosmetic) || null
  const buySpecies = useShopStore((s) => s.buySpecies)
  const [cosmeticBusy, setCosmeticBusy] = useState(null)
  const toast = useToast()

const [justUnlocked, setJustUnlocked] = useState(null)
  const [unlockReveal, setUnlockReveal] = useState(null)
  const [query, setQuery] = useState('')
  const [purchasing, setPurchasing] = useState(null)
   	const getSpeciesPrice = useShopStore((s) => s.getSpeciesPrice);
  const [showStartSessionModal, setShowStartSessionModal] = useState(false)
  const [sessionDuration, setSessionDuration] = useState(25)
  // When linked to the backend the server catalog is authoritative for prices,
  // so the number shown is exactly what a purchase will charge.
  const linked = useServerStore((s) => s.linked)
  const catalogById = useServerStore((s) => s.catalogById)
  const priceFor = (speciesId) =>
    linked && catalogById[speciesId] != null ? catalogById[speciesId] : getSpeciesPrice(speciesId)

  const isOwnedBy = (speciesId) => ownedSpecies.includes(speciesId)

  const filtered = SHOP_ITEMS.filter((item) => {
    if (query && !item.name.toLowerCase().includes(query.toLowerCase())) return false
    const owned = ownedSpecies.includes(item.speciesId)
    if (shopFilter === 'owned' && !owned) return false
    if (shopFilter === 'locked' && owned) return false
    return true
  })

  const total = SHOP_ITEMS.length
  const ownedCount = ownedSpecies.length
  const progress = Math.round((ownedCount / total) * 100)

  const handleCosmeticBuy = async (item) => {
    if (!linked) {
      toast.error({ title: 'Sign in to buy', description: 'Cosmetic titles are saved on your account.' })
      return
    }
    if (cosmeticBusy) return
    setCosmeticBusy(item.id)
    try {
      const res = await purchaseCosmeticOnServer(item.id)
      if (!res.ok) {
        toast.error({ title: 'Purchase failed', description: res.error })
        return
      }
      toast.success({ title: 'Title unlocked', description: `${item.name} is in your collection.` })
    } finally {
      setCosmeticBusy(null)
    }
  }

  const handleCosmeticEquip = async (itemId) => {
    if (cosmeticBusy) return
    setCosmeticBusy(itemId || 'unequip')
    try {
      const res = await equipCosmeticOnServer(itemId)
      if (!res.ok) {
        toast.error({ title: 'Could not update title', description: res.error })
        return
      }
      toast.success({
        title: itemId ? 'Title equipped' : 'Title removed',
        description: itemId ? `${cosmeticTitle(itemId) || 'Title'} now shows on your profile.` : 'Your profile shows no title now.',
      })
    } finally {
      setCosmeticBusy(null)
    }
  }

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
      const item = SHOP_ITEMS.find((i) => i.speciesId === speciesId) || null
      setJustUnlocked(speciesId)
      setUnlockReveal(item)
      toast.success({ title: 'Tree unlocked', description: `${item?.name || 'New tree'} is in your collection.` })
      window.setTimeout(() => setJustUnlocked(null), 2600)
    } finally {
      setPurchasing(null)
    }
  }

  return (
    <main className="page">
      <header className="max-w-2xl">
        <p className="eyebrow">Collection</p>
        <h1 className="mt-2 font-display text-4xl font-semibold tracking-[-0.02em] text-ink sm:text-[2.75rem]">
          Tree Collection
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-muted sm:text-[15px]">
          Unlock trees with XP from focus sessions.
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
            {progress}% complete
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
                    Unlock your first tree with XP from focus sessions.
                  </p>
                </>
              )}
              {shopFilter === 'locked' && (
                <>
                  <p className="font-semibold text-ink">Everything unlocked</p>
                  <p className="text-sm text-muted">
                    You own every tree.
                  </p>
                </>
              )}
              {shopFilter === 'all' && (
                <p className="text-sm text-muted">
                  Every tree is unlocked.
                </p>
              )}
            </div>
{shopFilter === 'all' && (
  <button
    type="button"
    onClick={() => setShowStartSessionModal(true)}
    className="btn btn--primary btn--sm mt-4"
  >
    Start a focus session
  </button>
)}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {filtered.map((item) => {
              const owned = isOwnedBy(item.speciesId)
              	const speciesPrice = priceFor(item.speciesId)
              	const affordable = xp >= speciesPrice
              	const gap = speciesPrice - xp
              const starter = !!item.alreadyOwned

              return (
                <article
                  key={item.id}
                  className="flex flex-col items-center rounded-lg2 border border-line bg-surface p-5 transition-colors hover:border-brand-300"
                >
                  {/* Thumbnail */}
                  <div className="mb-4 flex h-40 w-full items-center justify-center rounded-lg2 bg-surface2">
                    <TreeArt
                      species={item.speciesId}
                      stage="mature"
                      seed={item.speciesId}
                      className="h-32 w-32"
                    />
                  </div>

                  {/* Info */}
                  <div className="text-center space-y-2">
                    <div className="flex items-center justify-between gap-2 w-full">
                      <h2 className="font-display text-lg font-semibold text-ink">
                        {item.name}
                      </h2>
                      <span
                        className={`chip ${starter ? 'chip--muted' : RARITY_CHIP[item.rarity] || 'chip--accent'}`}
                      >
                        {starter ? 'Starter' : item.rarity}
                      </span>
                    </div>
                    <p className="w-full truncate whitespace-nowrap text-xs text-muted" title={item.description}>
                      {item.description}
                    </p>
                    <div className="mt-4">
                      {owned ? (
                        justUnlocked === item.speciesId ? (
                          <span className="chip chip--success animate-pop-in">
                            Just unlocked
                          </span>
                        ) : (
                          <span className="chip chip--success">Owned</span>
                        )
                      ) : (
                        <>
                          <button
                            type="button"
                            disabled={!affordable || purchasing === item.speciesId}
                            onClick={() => handleUnlock(item.speciesId)}
                            className={`btn w-full ${affordable && !purchasing ? 'btn--primary' : 'btn--secondary'} disabled:opacity-60`}
                          >
                            {purchasing === item.speciesId
                              ? 'Unlocking…'
                              : `Unlock (${speciesPrice} XP)`}
                          </button>
                          {!affordable && (
                            <p className="mt-2 text-center text-xs text-muted">
                              Need {gap.toLocaleString()} more XP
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

      {/* Cosmetic titles (spend cosmetic points) */}
      <section aria-label="Cosmetic titles" className="mt-10">
        <div className="max-w-2xl">
          <p className="eyebrow">Cosmetics</p>
          <h2 className="mt-1 font-display text-2xl font-semibold text-ink">Profile titles</h2>
          <p className="mt-2 text-sm text-muted">
            Spend cosmetic points from completed sessions on display titles for your profile and the leaderboard. You have {cosmetics.toLocaleString()} cosmetic points.
          </p>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {COSMETIC_ITEMS.map((item) => {
            const owned = ownedCosmetics.includes(item.id)
            const equipped = equippedCosmetic === item.id
            const affordable = cosmetics >= item.cost
            return (
              <article key={item.id} className="flex flex-col rounded-lg2 border border-line bg-surface p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-semibold text-ink">{item.name}</h3>
                  {equipped ? (
                    <span className="chip chip--success">Equipped</span>
                  ) : owned ? (
                    <span className="chip chip--muted">Owned</span>
                  ) : null}
                </div>
                <p className="mt-2 flex-1 text-xs leading-relaxed text-muted">{item.blurb}</p>
                <div className="mt-4 space-y-2">
                  {!owned && (
                    <button
                      type="button"
                      disabled={!affordable || Boolean(cosmeticBusy)}
                      onClick={() => handleCosmeticBuy(item)}
                      className={`btn w-full ${affordable ? 'btn--primary' : 'btn--secondary'} disabled:opacity-60`}
                    >
                      {cosmeticBusy === item.id ? 'Unlocking…' : `Unlock (${item.cost} cosmetic points)`}
                    </button>
                  )}
                  {owned && !equipped && (
                    <button
                      type="button"
                      disabled={Boolean(cosmeticBusy)}
                      onClick={() => handleCosmeticEquip(item.id)}
                      className="btn btn--secondary w-full"
                    >
                      Equip title
                    </button>
                  )}
                  {equipped && (
                    <button
                      type="button"
                      disabled={Boolean(cosmeticBusy)}
                      onClick={() => handleCosmeticEquip(null)}
                      className="btn btn--ghost w-full"
                    >
                      Remove title
                    </button>
                  )}
                  {!owned && !affordable && (
                    <p className="text-center text-xs text-muted">
                      Need {(item.cost - cosmetics).toLocaleString()} more cosmetic points
                    </p>
                  )}
                </div>
              </article>
            )
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="hairline mt-10 pt-6 text-center text-xs text-faint">
        Earn XP and cosmetic points by finishing focus sessions.
      </footer>

      {/* Start session modal */}
      {showStartSessionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 p-4 backdrop-blur-sm animate-fade-in" onClick={() => setShowStartSessionModal(false)}>
          <div className="dialog w-full max-w-md rounded-xl bg-surface shadow-pop animate-scale-in" onClick={(e) => e.stopPropagation()}>
            <div className="dialog__header flex items-center justify-between border-b border-line px-6 py-4">
              <h2 className="dialog__title text-base font-bold text-ink">Start focus session</h2>
              <button type="button" onClick={() => setShowStartSessionModal(false)} className="btn-icon h-7 w-7 text-muted hover:text-ink hover:bg-surface2" aria-label="Close">
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12" /></svg>
              </button>
            </div>
            <div className="dialog__body px-6 py-5">
              <div className="space-y-4">
                <p className="text-sm font-medium text-ink">Session length</p>
                <div className="flex flex-wrap gap-2">
                  {[5, 10, 15, 20, 25, 30, 45, 60].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setSessionDuration(mins)}
                      aria-pressed={sessionDuration === mins}
                      className={`inline-flex min-h-[38px] items-center rounded-full px-4 text-[13px] font-semibold transition-colors ${sessionDuration === mins ? 'bg-brand-600 text-white' : 'border border-control-border bg-surface text-ink hover:border-brand-300 hover:bg-brand-50'}`}
                    >
                      {mins} min
                    </button>
                  ))}
                </div>
              </div>
            </div>
            <div className="dialog__footer flex items-center justify-end gap-3 border-t border-line px-6 py-4">
              <button type="button" onClick={() => setShowStartSessionModal(false)} className="btn btn--ghost">Cancel</button>
              <button type="button" onClick={() => { setShowStartSessionModal(false); navigate(`/session?duration=${sessionDuration}`) }} className="btn btn--primary">Start session</button>
            </div>
          </div>
        </div>
      )}

      {/* Unlock reveal — spinning card shown after a successful purchase */}
      <AnimatePresence>
        {unlockReveal && (
          <motion.div
            className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/60 p-4 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setUnlockReveal(null)}
          >
            <div className="relative flex items-center justify-center" style={{ perspective: 1100 }}>
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute h-80 w-80 rounded-full opacity-60 blur-2xl"
                style={{ background: 'conic-gradient(from 0deg, transparent, #3f9c52, #f1c232, transparent 70%)' }}
                animate={{ rotate: 360 }}
                transition={{ repeat: Infinity, duration: 3.5, ease: 'linear' }}
              />
              <motion.div
                role="dialog"
                aria-modal="true"
                aria-labelledby="unlock-title"
                className="relative w-full max-w-sm"
                onClick={(e) => e.stopPropagation()}
                initial={{ rotateY: 0, scale: 0.65, opacity: 0 }}
                animate={{ rotateY: 720, scale: 1, opacity: 1 }}
                exit={{ rotateY: 360, scale: 0.8, opacity: 0 }}
                transition={{
                  rotateY: { duration: 1.5, ease: [0.22, 1, 0.36, 1] },
                  scale: { type: 'spring', stiffness: 210, damping: 16 },
                  opacity: { duration: 0.25 },
                }}
                style={{ transformPerspective: 1100, transformStyle: 'preserve-3d' }}
              >
                <div className="rounded-3xl border border-brand-300 bg-surface p-6 text-center shadow-pop">
                  <p className="eyebrow">Unlocked</p>
                  <h2 id="unlock-title" className="mt-1 font-display text-2xl font-semibold text-ink">
                    New tree unlocked!
                  </h2>
                  <div className="mx-auto mt-3 flex h-40 w-40 items-center justify-center rounded-full bg-brand-50">
                    <TreeArt species={unlockReveal.speciesId} stage="mature" seed={unlockReveal.speciesId} className="h-36 w-36" />
                  </div>
                  <h3 className="mt-3 font-display text-xl font-semibold text-ink">{unlockReveal.name}</h3>
                  <span className={`chip mt-2 ${RARITY_CHIP[unlockReveal.rarity] || 'chip--accent'}`}>
                    {unlockReveal.rarity}
                  </span>
                  <p className="mt-2 w-full truncate whitespace-nowrap text-sm text-muted" title={unlockReveal.description}>{unlockReveal.description}</p>
                  <button
                    type="button"
                    autoFocus
                    onClick={() => setUnlockReveal(null)}
                    className="btn btn--primary mt-5 w-full"
                  >
                    Continue
                  </button>
                </div>
              </motion.div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </main>
  )
}
