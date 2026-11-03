/**
 * TreeArt — reusable vector tree with data-driven species differentiation.
 *
 * Seven growth stages, each with visibly distinct geometry:
 *   seed → sprout → young → developing → growing → mature → fully
 *
 * Domain life-stages (sapling/bush/shrub/small/mature) map onto the closest
 * visual stage, so a persisted forest tree renders at its real size instead of
 * always falling back to "mature".
 *
 * Species come from `speciesVisual()`: canopy family, foliage tones, trunk tone
 * and leaf density. All geometry is derived with `useMemo` — no per-render
 * arrays or random values, so repeated renders are cheap and deterministic.
 */
import { useMemo } from 'react'
import { speciesVisual, SPECIES } from '../State/species.js'

const STAGE = {
  seed: { stage: 'seed', trunkH: 0, scale: 0.15, y: 92, branches: 0 },
  sprout: { stage: 'sprout', trunkH: 8, scale: 0.22, y: 84, branches: 0 },
  young: { stage: 'young', trunkH: 16, scale: 0.3, y: 76, branches: 0 },
  developing: { stage: 'developing', trunkH: 28, scale: 0.44, y: 64, branches: 2 },
  growing: { stage: 'growing', trunkH: 44, scale: 0.62, y: 50, branches: 4 },
  mature: { stage: 'mature', trunkH: 62, scale: 0.88, y: 36, branches: 6 },
  fully: { stage: 'fully', trunkH: 78, scale: 1.15, y: 22, branches: 8 },
}

/** Persisted life-stage → visual stage. */
const STAGE_ALIAS = {
  sapling: 'young',
  bush: 'developing',
  shrub: 'growing',
  small: 'mature',
  mature: 'fully',
}

/** Canonical canopy layouts per silhouette family. */
const COVERS = {
  round: [[50, 30, 22], [36, 38, 13], [64, 38, 13], [50, 20, 14]],
  spreading: [[50, 30, 20], [30, 38, 15], [70, 38, 15], [50, 22, 13], [34, 28, 10], [66, 28, 10]],
  column: [[50, 28, 15], [50, 38, 14], [50, 18, 11]],
  conical: [[50, 24, 13], [50, 36, 12], [50, 46, 10]],
  umbrella: [[50, 30, 20], [36, 40, 13], [64, 40, 13], [50, 20, 12]],
  weeping: [[50, 26, 18], [36, 40, 12], [64, 40, 12], [46, 44, 13], [56, 44, 13]],
  fan: [[46, 26, 13], [56, 28, 12], [50, 20, 12]],
}

function buildCanopy(family, leafSize) {
  const base = COVERS[family] || COVERS.round
  const blobs = [...base]
  if (leafSize >= 2 && base.length >= 3) {
    blobs.push([base[1][0] - (family === 'round' ? 4 : -4), base[1][1] + 4, base[1][2] * 0.55])
  }
  if (leafSize >= 3) {
    blobs.push([50, base[base.length - 1][1] + 5, 14])
  }
  return blobs
}

/** Deterministic 0..1 PRNG seeded from a string — same species, same texture. */
function seededRandom(seedText) {
  let seed = 2166136261
  for (let i = 0; i < seedText.length; i++) {
    seed ^= seedText.charCodeAt(i)
    seed = Math.imul(seed, 16777619) >>> 0
  }
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return (seed >>> 8) / 16777216
  }
}

export default function TreeArt({
  species = 'oak',
  stage = 'mature',
  withered = false,
  className = '',
  label,
}) {
  const vis = useMemo(() => speciesVisual(species), [species])
  const resolvedKey = STAGE_ALIAS[stage] || stage
  const st = STAGE[resolvedKey] || STAGE.mature

  const foliage = withered
    ? { base: '#9aa596', hl: '#adb7a8', dark: '#7c887a' }
    : vis.foliage
  const trunk = withered
    ? { base: '#6e6259', hl: '#7a6f65', dark: '#5a5048' }
    : vis.trunk

  const trunkTop = 100 - st.trunkH
  const trunkWidth = 1.8 + st.scale * 5.2

  const canopy = useMemo(() => {
    const blobs = buildCanopy(vis.canopy, vis.leafSize)
    return blobs.map(([cx, cy, r], i) => ({
      cx: 50 + (cx - 50) * st.scale * 1.15,
      cy: st.y + (cy - 32) * st.scale * 0.95,
      rx: Math.max(1.5, r * st.scale),
      ry: Math.max(1.5, r * st.scale * (vis.canopy === 'column' ? 1.15 : 0.82)),
      fill: i % 2 ? vis.foliage.hl : vis.foliage.base,
    }))
  }, [vis.canopy, vis.leafSize, vis.foliage.hl, vis.foliage.base, st.scale, st.y])

  // Leaf speckles only once there is a canopy to texture.
  const speckles = useMemo(() => {
    if (withered || st.scale < 0.6) return []
    const rnd = seededRandom(String(vis.id || 'leaf'))
    return Array.from({ length: 18 }, () => {
      const blob = canopy[Math.floor(rnd() * canopy.length)]
      return {
        x: blob.cx + (rnd() * 2 - 1) * blob.rx * 0.7,
        y: blob.cy + (rnd() * 2 - 1) * blob.ry * 0.7,
        r: 0.5 + rnd() * 0.5,
        light: rnd() > 0.5,
      }
    })
  }, [canopy, vis.id, withered, st.scale])

  const aria = label || `${vis.name} — ${st.stage} stage`
  const seedY = 91

  // ── Seed: buried seed + first break of the soil ─────────────────────────
  if (st.stage === 'seed') {
    return (
      <svg viewBox="0 0 100 100" className={className} role="img" aria-label={aria}>
        <ellipse cx="50" cy="90" rx="13" ry="3.6" fill={withered ? '#6a6154' : '#7a5230'} opacity="0.85" />
        <ellipse cx="50" cy="91" rx="13" ry="3" fill="rgba(28,43,34,0.16)" />
        <path d="M 50 91 Q 50 80 53 72" fill="none" stroke={withered ? '#8b9184' : trunk.base} strokeWidth="2.2" strokeLinecap="round" />
        <path d="M 53 73 Q 60 70 62 77 Q 57 79 53 75 Z" fill={foliage.base} stroke={foliage.dark} strokeWidth="0.5" />
        <path d="M 53 73 Q 47 69 44 75 Q 49 78 53 75 Z" fill={foliage.base} stroke={foliage.dark} strokeWidth="0.5" opacity="0.9" />
        <ellipse cx="50" cy={seedY} rx="4" ry="2.6" fill={withered ? '#8b846f' : '#8a6238'} />
      </svg>
    )
  }

  // ── Sprout: stem + cotyledons, no woody trunk yet ───────────────────────
  if (st.stage === 'sprout') {
    return (
      <svg viewBox="0 0 100 100" className={className} role="img" aria-label={aria}>
        <ellipse cx="50" cy="90" rx="13" ry="3.6" fill={withered ? '#6a6154' : '#7a5230'} opacity="0.85" />
        <ellipse cx="50" cy="91" rx="13" ry="3" fill="rgba(28,43,34,0.16)" />
        <path d="M 50 91 Q 50 78 53 62" fill="none" stroke={withered ? '#8b9184' : trunk.base} strokeWidth="2.6" strokeLinecap="round" />
        <path d="M 53 67 Q 61 64 63 72 Q 58 74 53 70 Z" fill={foliage.base} stroke={foliage.dark} strokeWidth="0.5" />
        <path d="M 53 67 Q 46 62 43 69 Q 49 72 53 69 Z" fill={foliage.base} stroke={foliage.dark} strokeWidth="0.5" opacity="0.9" />
        <ellipse cx="50" cy={seedY} rx="4" ry="2.6" fill={withered ? '#8b846f' : '#8a6238'} />
      </svg>
    )
  }

  // ── Young: thin trunk and first leaves, no branches ─────────────────────
  if (st.stage === 'young') {
    return (
      <svg viewBox="0 0 100 100" className={className} role="img" aria-label={aria}>
        <ellipse cx="50" cy="90" rx="13" ry="3.6" fill={withered ? '#6a6154' : '#7a5230'} opacity="0.85" />
        <path
          d={`M ${50 - trunkWidth * 0.3} 100 L ${50 - trunkWidth * 0.15} ${trunkTop} L ${50 + trunkWidth * 0.15} ${trunkTop} L ${50 + trunkWidth * 0.3} 100 Z`}
          fill={trunk.base}
          stroke={trunk.dark}
          strokeWidth="0.6"
        />
        <path d="M 50 82 Q 46 74 42 70 Q 47 69 50 74 Z" fill={foliage.base} stroke={foliage.dark} strokeWidth="0.5" />
        <path d="M 50 78 Q 54 70 59 66 Q 54 66 50 71 Z" fill={foliage.base} stroke={foliage.dark} strokeWidth="0.5" />
        <ellipse cx="50" cy={seedY} rx="4" ry="2.6" fill={withered ? '#8b846f' : '#8a6238'} />
      </svg>
    )
  }

  // ── Developing: first woody branches, foliage not yet formed ────────────
  if (st.stage === 'developing') {
    return (
      <svg viewBox="0 0 100 100" className={className} role="img" aria-label={aria}>
        <ellipse cx="50" cy="90" rx="13" ry="3.6" fill={withered ? '#6a6154' : '#7a5230'} opacity="0.85" />
        <path
          d={`M ${50 - trunkWidth * 0.4} 100 L ${50 - trunkWidth * 0.2} ${trunkTop} L ${50 + trunkWidth * 0.2} ${trunkTop} L ${50 + trunkWidth * 0.4} 100 Z`}
          fill={trunk.base}
          stroke={trunk.dark}
          strokeWidth="0.5"
        />
        <g stroke={trunk.dark} strokeWidth="1.8" strokeLinecap="round" fill="none">
          <path d={`M 50 ${trunkTop + 14} q -7 1 -11 7`} />
          <path d={`M 50 ${trunkTop + 7} q 8 0 12 6`} />
        </g>
        <path d="M 37 63 q -4 -4 1 -6 q 3 4 -1 6 Z" fill={foliage.base} stroke={foliage.dark} strokeWidth="0.4" />
        <path d="M 63 61 q 4 -4 5 1 q -3 3 -5 -1 Z" fill={foliage.base} stroke={foliage.dark} strokeWidth="0.4" />
        <ellipse cx="50" cy={seedY} rx="4" ry="2.6" fill={withered ? '#8b846f' : '#8a6238'} />
      </svg>
    )
  }

  // ── Growing: multiple branches + partial canopy ─────────────────────────
  if (st.stage === 'growing') {
    return (
      <svg viewBox="0 0 100 100" className={className} role="img" aria-label={aria}>
        <ellipse cx="50" cy="90" rx="13" ry="3.6" fill={withered ? '#6a6154' : '#7a5230'} opacity="0.85" />
        <path
          d={`M ${50 - trunkWidth * 0.5} 100 L ${50 - trunkWidth * 0.24} ${trunkTop} L ${50 + trunkWidth * 0.24} ${trunkTop} L ${50 + trunkWidth * 0.5} 100 Z`}
          fill={trunk.base}
          stroke={trunk.dark}
          strokeWidth="0.7"
        />
        <g stroke={trunk.dark} strokeWidth="1.7" strokeLinecap="round" fill="none">
          <path d={`M 50 ${trunkTop + 16} q -9 1 -13 8`} />
          <path d={`M 50 ${trunkTop + 10} q 9 1 13 8`} />
          <path d={`M 46 ${trunkTop + 6} q -4 3 -6 7`} />
          <path d={`M 54 ${trunkTop + 6} q 4 3 6 7`} />
        </g>
        {canopy.slice(0, 3).map((c, i) => (
          <ellipse key={i} cx={c.cx} cy={c.cy} rx={c.rx} ry={c.ry} fill={c.fill} stroke={foliage.dark} strokeWidth="0.4" fillOpacity={i === 0 ? 1 : 0.92} />
        ))}
        <ellipse cx="50" cy={seedY} rx="4" ry="2.6" fill={withered ? '#8b846f' : '#8a6238'} />
      </svg>
    )
  }

  // ── Mature / Fully: complete canopy, thicker trunk, more branches ───────
  const isFully = st.stage === 'fully'
  return (
    <svg viewBox="0 0 100 100" className={className} role="img" aria-label={aria}>
      <ellipse cx="50" cy="90" rx={isFully ? 15 : 13} ry={isFully ? 4 : 3.6} fill={withered ? '#6a6154' : '#7a5230'} opacity="0.85" />
      <path
        d={`M ${50 - trunkWidth * (isFully ? 0.62 : 0.52)} 100 L ${50 - trunkWidth * 0.26} ${trunkTop} L ${50 + trunkWidth * 0.26} ${trunkTop} L ${50 + trunkWidth * (isFully ? 0.62 : 0.52)} 100 Z`}
        fill={trunk.base}
        stroke={trunk.dark}
        strokeWidth={isFully ? 1 : 0.8}
      />
      <g stroke={trunk.dark} strokeWidth={isFully ? 2.4 : 2} strokeLinecap="round" fill="none">
        <path d={`M 50 ${trunkTop + 20} q ${isFully ? -14 : -11} 2 -${isFully ? 18 : 14} 11`} />
        <path d={`M 50 ${trunkTop + 14} q ${isFully ? 14 : 11} 2 ${isFully ? 18 : 14} 11`} />
        <path d={`M 46 ${trunkTop + 12} q -7 3 -10 9`} />
        <path d={`M 54 ${trunkTop + 12} q 7 3 10 9`} />
        {isFully && <path d={`M 42 ${trunkTop + 9} q -6 2 -9 8`} />}
        {isFully && <path d={`M 58 ${trunkTop + 9} q 6 2 9 8`} />}
      </g>
      {canopy.map((c, i) => (
        <ellipse
          key={i}
          cx={c.cx}
          cy={c.cy}
          rx={c.rx}
          ry={c.ry}
          fill={c.fill}
          stroke={foliage.dark}
          strokeWidth={isFully ? 0.55 : 0.45}
          fillOpacity={i === 0 ? 1 : 0.92}
        />
      ))}
      {!withered && speckles.length > 0 && (
        <g>
          {speckles.map((s, i) => (
            <circle key={i} cx={s.x} cy={s.y} r={s.r} fill={s.light ? foliage.dark : foliage.hl} opacity={s.light ? 0.45 : 0.32} />
          ))}
        </g>
      )}
      <ellipse cx="50" cy={seedY} rx="4" ry="2.6" fill={withered ? '#8b846f' : '#8a6238'} />
    </svg>
  )
}

// Re-export species metadata so renderers/consumers share one source.
export { SPECIES as TREE_SPECIES, STAGE as TREE_STAGE, speciesVisual as TREE_VISUAL }
