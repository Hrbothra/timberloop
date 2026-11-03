/**
 * SpeciesShowcase.jsx — Progress on the full species collection.
 *
 * Shows owned vs. total species with a progress bar and a few representative
 * thumbnails. Data from shopStore.ownedSpecies + SPECIES_CATALOG.
 *
 * // ui-ux-pro-max skill: collection / gallery pattern, §DataDisplay
 */
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import TreeArt from '../TreeArt.jsx'

export default function SpeciesShowcase({ ownedSpecies = [], totalSpecies = 0, className = '' }) {
  // Owned species shown as tree thumbnails (up to 8).
  const ownedThumbs = useMemo(
    () => ownedSpecies.slice(0, 8),
    [ownedSpecies]
  )
  const progress = totalSpecies > 0 ? Math.round((ownedSpecies.length / totalSpecies) * 100) : 0

  return (
    <section aria-label="Species collection" className={className}>
      <div className="mb-4 flex items-end justify-between">
        <div>
          <h2 className="eyebrow">Collection</h2>
          <p className="mt-1 text-sm text-muted">
            {ownedSpecies.length} of {totalSpecies} species unlocked
          </p>
        </div>
        <Link to="/shop" className="btn btn--ghost btn--sm">
          Browse collection
        </Link>
      </div>

      <div className="panel panel--padded">
        <div className="mb-4">
          <div className="progress" role="img" aria-label={`Collection ${progress}% complete`}>
            <div className="progress__fill progress__fill--brand" style={{ width: `${progress}%` }} />
          </div>
          <p className="mt-1 text-xs text-faint">{progress}% complete</p>
        </div>

        {ownedThumbs.length === 0 ? (
          <p className="text-sm text-muted">
            Unlock species in the <Link to="/shop" className="text-brand-600 font-semibold hover:underline">shop</Link> to grow your collection.
          </p>
        ) : (
          <div className="cluster">
            {ownedThumbs.map((id) => (
              <div
                key={id}
                className="flex flex-col items-center gap-1 rounded-lg2 border border-line bg-surface2 p-2"
                title={`${id} owned`}
              >
                <TreeArt species={id} stage="small" className="h-10 w-10" />
                <span className="text-[10px] text-faint max-w-[56px] truncate">{id}</span>
              </div>
            ))}
            {ownedSpecies.length > ownedThumbs.length && (
              <p className="text-xs text-muted">+{ownedSpecies.length - ownedThumbs.length} more</p>
            )}
          </div>
        )}
      </div>
    </section>
  )
}