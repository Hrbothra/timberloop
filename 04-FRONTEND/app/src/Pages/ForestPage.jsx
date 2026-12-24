import { useEffect, useState, Suspense, lazy } from 'react'
import { useNavigate } from 'react-router-dom'
import TreeArt from '../Components/TreeArt.jsx'
import { useForestStore, SPECIES_CATALOG, STAGE_LABELS } from '../State/forestStore.js'
import { TREE_STAGES } from '../State/domain.js'
import { useShopStore } from '../State/shopStore.js'
import { formatDuration, formatDate, DATE_FULL } from '../Utils/time.js'

const Forest3D = lazy(() => import('../Components/Forest3D.jsx'))

export default function ForestPage() {
  const navigate = useNavigate()
  const { trees, wither, removeTree } = useForestStore()
  const { xp } = useShopStore()
  const [selectedId, setSelectedId] = useState(null)
  const [confirmRemove, setConfirmRemove] = useState(false)
  const [viewMode, setViewMode] = useState('world')
  const [healthFilter, setHealthFilter] = useState('all')

  const selectedTree = selectedId ? trees.find((tree) => tree.id === selectedId) ?? null : null

  useEffect(() => {
    if (selectedId && !trees.find((tree) => tree.id === selectedId)) {
      setSelectedId(null)
      setConfirmRemove(false)
    }
  }, [trees, selectedId])

  const totalMinutes = trees.reduce((sum, tree) => sum + (tree.focusMinutes || 0), 0)
  const isEmpty = trees.length === 0
  const livingCount = trees.filter((tree) => tree.alive !== false).length
  const witheredCount = trees.length - livingCount
  const visibleTrees = trees.filter((tree) => healthFilter === 'all' || (healthFilter === 'alive' ? tree.alive !== false : tree.alive === false))

  const handleSelect = (id) => {
    setSelectedId(id)
    setConfirmRemove(false)
  }

  const handleRemove = () => {
    if (!confirmRemove) {
      setConfirmRemove(true)
      return
    }
    removeTree(selectedId)
    setSelectedId(null)
    setConfirmRemove(false)
  }

  return (
    <main className="min-h-screen bg-canvas">
      <div className="page">
        <header className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="eyebrow">Your living collection</p>
            <h1 className="text-3xl font-bold tracking-tight text-ink">Your forest</h1>
            <p className="mt-2 text-sm text-muted">
              {isEmpty
                ? 'Plant your first tree to begin this land.'
                : `${trees.length} ${trees.length === 1 ? 'tree' : 'trees'} grown · ${formatDuration(totalMinutes)} of focused time · ${xp.toLocaleString()} XP earned`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigate('/session')}
            className="inline-flex items-center gap-2 rounded-lg2 border border-control-border bg-surface px-4 py-2 text-sm font-semibold text-ink transition hover:border-brand-300 hover:text-brand-700 active:scale-[0.98]"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M12 3c-4 3.2-6 7-6 10a6 6 0 0 0 12 0c0-2.4-1.3-4.9-3.4-6.8" />
            </svg>
            New session
          </button>
        </header>

        {wither > 0 && (
          <div className="mb-6 rounded-lg2 border border-warning/20 bg-warning/10 p-4 text-sm text-ink" role="status">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-warning" aria-hidden="true">
                  <path d="M12 3c-4 3.2-6 7-6 10a6 6 0 0 0 12 0c0-2.4-1.3-4.9-3.4-6.8" />
                </svg>
                <span className="font-medium">Forest health needs attention — {wither}% wither</span>
              </div>
              <span className="text-xs text-muted">Completed sessions restore health</span>
            </div>
          </div>
        )}

        <div className="mb-4 flex flex-wrap items-center gap-2" aria-label="Forest views">
          <button type="button" className="btn btn--sm" aria-pressed={viewMode === 'world'} onClick={() => setViewMode('world')}>3D Forest</button>
          <button type="button" className="btn btn--sm" aria-pressed={viewMode === 'grid'} onClick={() => setViewMode('grid')}>Field Grid</button>
          {viewMode === 'grid' && (
            <div className="ml-auto flex gap-2" aria-label="Forest health filters">
              <button type="button" className="btn btn--sm" aria-pressed={healthFilter === 'all'} onClick={() => setHealthFilter('all')}>All ({trees.length})</button>
              <button type="button" className="btn btn--sm" aria-pressed={healthFilter === 'alive'} onClick={() => setHealthFilter('alive')}>Living ({livingCount})</button>
              <button type="button" className="btn btn--sm" aria-pressed={healthFilter === 'withered'} onClick={() => setHealthFilter('withered')}>Withered ({witheredCount})</button>
            </div>
          )}
        </div>

        {viewMode === 'grid' ? (
          <section aria-label="Forest grid" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visibleTrees.map((tree) => (
              <button key={tree.id} type="button" onClick={() => handleSelect(tree.id)} className="section-card flex items-center gap-3 p-4 text-left">
                <TreeArt species={tree.speciesId} stage={tree.stage || 'mature'} seed={tree.seed ?? tree.id} withered={tree.alive === false} className="h-12 w-12" />
                <span><span className="block font-semibold text-ink">{SPECIES_CATALOG.find((species) => species.id === tree.speciesId)?.name ?? tree.speciesId}</span><span className="text-xs text-muted">{tree.alive === false ? 'Withered' : 'Living'} · {formatDuration(tree.focusMinutes || 0)}</span></span>
              </button>
            ))}
            {visibleTrees.length === 0 && <p className="col-span-full py-10 text-center text-sm text-muted">No trees match this filter.</p>}
          </section>
        ) : (
        <section aria-label="Forest world and tree details" className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem]">
          <div className="min-w-0">
            <div className="relative">
              {/* The terrain ALWAYS renders, even with zero trees. */}
              {/* Hover must not change selection: the old onHover={setSelectedId}
                  re-rendered the whole page (and the 3D scene) on every pointer
                  move. Hover feedback is handled inside the tree mesh. */}
              <Suspense fallback={<div className="absolute inset-0 grid place-items-center bg-[#bcd8c2]" role="status"><span className="rounded-full bg-surface/90 px-4 py-2 text-sm font-medium text-ink">Loading forest scene…</span></div>}>
                <Forest3D trees={trees} selectedId={selectedId} onSelect={handleSelect} />
              </Suspense>

              {isEmpty && (
                <div
                  aria-label="Empty forest guidance"
                  className="pointer-events-none absolute inset-0 flex items-center justify-center"
                >
                  <div className="flex max-w-sm flex-col items-center text-center px-6 py-8">
                    <div className="mb-4 flex h-16 w-16 items-center justify-center rounded-full bg-surface/90 shadow-[0_8px_30px_rgba(47,108,65,0.18)] backdrop-blur-sm">
                      <TreeArt species="oak" stage="mature" className="h-12 w-12" />
                    </div>
                    <h2 className="text-xl font-bold text-ink">Your forest is waiting</h2>
                    <p className="mt-2 text-sm leading-relaxed text-muted">
                      Every completed focus session plants a tree. Begin your first session and watch this land grow.
                    </p>
                    <div className="pointer-events-auto mt-5 flex flex-col gap-3 sm:flex-row">
                      <button
                        type="button"
                        onClick={() => navigate('/session')}
                        className="inline-flex items-center justify-center rounded-lg2 bg-brand-600 px-6 py-3 text-sm font-semibold text-white shadow-[0_0_0_2px_rgba(47,108,65,0.25)] transition hover:bg-brand-700 active:scale-[0.98]"
                      >
                        Plant your first tree
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate('/dashboard')}
                        className="inline-flex items-center justify-center rounded-lg2 border border-control-border bg-surface px-6 py-3 text-sm font-semibold text-ink transition hover:bg-brand-50 active:scale-[0.98]"
                      >
                        Explore your dashboard
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
            <p className="mt-3 text-center text-xs text-faint">Drag to look · tap a tree to inspect</p>
          </div>

          <aside className="w-full lg:w-72" aria-label="Tree details">
            {selectedTree ? (
              <div className="panel panel--padded animate-fade-in" aria-label="Tree details">
                <div className="mb-4">
                  <p className="eyebrow mb-1">Species</p>
                  <p className="flex items-center gap-2 font-bold text-ink">
                    <TreeArt species={selectedTree.speciesId} stage={selectedTree.stage || 'mature'} seed={selectedTree.seed ?? selectedTree.id} withered={selectedTree.alive === false} className="w-8 h-8" />
                    {SPECIES_CATALOG.find((species) => species.id === selectedTree.speciesId)?.name ?? selectedTree.speciesId}
                  </p>
                  {selectedTree.alive === false ? (
                    <span className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-danger">
                      <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 3c-4 3.2-6 7-6 10a6 6 0 0 0 12 0c0-2.4-1.3-4.9-3.4-6.8" /></svg>
                      Withered — didn't take root
                    </span>
                  ) : (
                    <p className="mt-1 text-xs text-muted">
                      {SPECIES_CATALOG.find((species) => species.id === selectedTree.speciesId)?.description || ''}
                    </p>
                  )}
                </div>

                <div className="mb-4">
                  <p className="eyebrow mb-1">Life stage</p>
                  <div className="flex items-center gap-3">
                    <div className="flex-1">
                      <div className="h-2 overflow-hidden rounded-full bg-line">
                        <div
                          className="h-full bg-brand-600"
                          style={{ width: `${TREE_STAGES.indexOf(selectedTree.stage) / (TREE_STAGES.length - 1) * 100}%` }}
                        />
                      </div>
                      <p className="mt-1 text-sm font-semibold capitalize text-ink">{STAGE_LABELS[selectedTree.stage] || selectedTree.stage}</p>
                    </div>
                  </div>
                </div>

                <div className="mb-4">
                  <p className="eyebrow mb-1">Planted</p>
                  <p className="text-sm text-muted">{formatDate(selectedTree.plantedAt, DATE_FULL)}</p>
                </div>

                <div className="mb-4">
                  <p className="eyebrow mb-1">Focus time</p>
                  <p className="text-sm text-muted">{formatDuration(selectedTree.focusMinutes)}</p>
                </div>

                <hr className="hairline my-4" />

                <button
                  type="button"
                  onClick={handleRemove}
                  className={`w-full rounded-lg2 border py-2.5 text-sm font-semibold transition ${
                    confirmRemove
                      ? 'border-danger bg-danger text-white hover:bg-danger/90'
                      : 'border-accent-200 bg-accent-100 text-accent-700 hover:bg-accent-200'
                  }`}
                  aria-label={confirmRemove ? 'Confirm remove this tree' : 'Remove this tree'}
                >
                  {confirmRemove ? 'Confirm remove' : 'Remove tree'}
                </button>

                {confirmRemove && (
                  <button
                    type="button"
                    onClick={() => setConfirmRemove(false)}
                    className="mt-2 w-full rounded-lg2 py-2 text-xs font-medium text-muted hover:bg-surface2"
                  >
                    Cancel
                  </button>
                )}
              </div>
            ) : (
              <div className="panel panel--padded text-center text-sm text-muted" aria-label="Forest legend">
                {isEmpty ? 'Plant your first tree to begin your forest.' : 'Tap a tree to inspect it.'}
              </div>
            )}
          </aside>
        </section>
        )}
      </div>
    </main>
  )
}
