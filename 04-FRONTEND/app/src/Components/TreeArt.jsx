/**
 * TreeArt — reusable vector tree with data-driven species anatomy.
 *
 * Seven growth stages (seed → sprout → young → developing → growing → mature
 * → fully). Species geometry comes from `speciesVisual().detail`:
 *   - leaf: shape (broad/lobed/heart/needle/frond), density, edge, clusters
 *   - bark: texture (furrowed/plated/smooth/peeling/shaggy), ridge count
 *   - branches: habit (tiered/fastigiate/spreading/pendulous/…), angle, spread
 *   - silhouette: family + crown ratio + apex
 * All geometry is deterministic via seeded PRNG — no random values per render.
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
  conical: [[50, 22, 12], [50, 34, 14], [50, 46, 15]],
  umbrella: [[50, 30, 20], [36, 40, 13], [64, 40, 13], [50, 20, 12]],
  weeping: [[50, 26, 18], [36, 40, 12], [64, 40, 12], [46, 44, 13], [56, 44, 13]],
  fan: [[46, 26, 13], [56, 28, 12], [50, 20, 12]],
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

/** Leaf / needle / frond silhouette for a single cluster. */
function leafShapeEl(shape, x, y, rx, ry, fill, stroke, key, extra = {}) {
  if (shape === 'needle') {
    return (
      <path
        key={key}
        d={`M ${x} ${y - ry * 1.35} L ${x + rx} ${y + ry * 0.7} L ${x} ${y + ry * 1.05} L ${x - rx} ${y + ry * 0.7} Z`}
        fill={fill}
        stroke={stroke}
        strokeWidth="0.4"
        {...extra}
      />
    )
  }
  if (shape === 'frond') {
    const angle = x < 50 ? -34 : 34
    return (
      <ellipse
        key={key}
        cx={x}
        cy={y}
        rx={rx * 1.45}
        ry={Math.max(1.2, ry * 0.45)}
        transform={`rotate(${angle} ${x} ${y})`}
        fill={fill}
        stroke={stroke}
        strokeWidth="0.35"
        {...extra}
      />
    )
  }
  if (shape === 'heart') {
    return (
      <path
        key={key}
        d={`M ${x} ${y + ry} C ${x - rx * 1.3} ${y + ry * 0.25} ${x - rx * 0.95} ${y - ry} ${x} ${y - ry * 0.35} C ${x + rx * 0.95} ${y - ry} ${x + rx * 1.3} ${y + ry * 0.25} ${x} ${y + ry} Z`}
        fill={fill}
        stroke={stroke}
        strokeWidth="0.4"
        {...extra}
      />
    )
  }
  return <ellipse key={key} cx={x} cy={y} rx={rx} ry={ry} fill={fill} stroke={stroke} strokeWidth="0.4" {...extra} />
}

export default function TreeArt({
  species = 'oak',
  stage = 'mature',
  withered = false,
  className = '',
  label,
}) {
  const vis = useMemo(() => speciesVisual(species), [species])
  const detail = vis.detail
  const resolvedKey = STAGE_ALIAS[stage] || stage
  const st = STAGE[resolvedKey] || STAGE.mature

  const foliage = withered
    ? { base: '#9aa596', hl: '#adb7a8', dark: '#7c887a', accent: '#adb7a8' }
    : { ...vis.foliage, accent: vis.foliage.hl }
  const trunk = withered
    ? { base: '#6e6259', hl: '#7a6f65', dark: '#5a5048' }
    : vis.trunk

  const trunkTop = 100 - st.trunkH
  const trunkH = Math.max(1, st.trunkH)
  const trunkWidth = (1.8 + st.scale * 5.2) * (detail.bark.thickness || 1)
  const trunkBottomW = trunkWidth * (st.stage === 'fully' ? 1.24 : 1.04)
  const leafShape = withered ? 'broad' : detail.leaf.shape
  const form = withered ? 'broadleaf' : detail.form

  const canopy = useMemo(() => {
    // Conifers: stacked, pointed needle tiers (tall narrow spruces/firs).
    if (form === 'conifer') {
      const tiers = 5
      return Array.from({ length: tiers }, (_, i) => {
        const t = i / (tiers - 1)
        const r = (9 + t * 6.5) * st.scale
        return {
          cx: 50,
          cy: st.y - 9 * st.scale + t * 34 * st.scale,
          rx: r,
          ry: r * 1.05,
          fill: i % 2 ? vis.foliage.hl : vis.foliage.base,
        }
      })
    }
    if (form === 'palm') return []
    const base = COVERS[vis.canopy] || COVERS.round
    const blobs = [...base]
    if (vis.leafSize >= 2 && base.length >= 3) blobs.push([base[1][0] - (vis.canopy === 'round' ? 4 : -4), base[1][1] + 4, base[1][2] * 0.55])
    if (vis.leafSize >= 3) blobs.push([50, base[base.length - 1][1] + 5, 14])
    const widthRatio = vis.canopy === 'column' ? 1.15 : vis.canopy === 'weeping' ? 1.2 : 0.82
    const flat = form === 'umbrella' ? 0.5 : 1
    return blobs.map(([cx, cy, r], i) => ({
      cx: 50 + (cx - 50) * st.scale * (form === 'umbrella' ? 1.45 : 1.15) * (detail.silhouette.crownRatio > 1.1 ? 1.08 : 1),
      cy: st.y + (cy - 32) * st.scale * 0.95,
      rx: Math.max(1.5, r * st.scale * (form === 'umbrella' ? 1.25 : 1)),
      ry: Math.max(1.5, r * st.scale * widthRatio * flat),
      fill: i % 2 ? vis.foliage.hl : vis.foliage.base,
    }))
  }, [form, vis.canopy, vis.leafSize, vis.foliage.hl, vis.foliage.base, detail.silhouette.crownRatio, st.scale, st.y])

  // Leaf clusters: density drives count; shape drives geometry.
  const leaves = useMemo(() => {
    if (withered || st.scale < 0.55 || canopy.length === 0) return []
    const rnd = seededRandom(`leaves-${detail.seed}`)
    if (detail.form === 'conifer') return Array.from({ length: 14 }, (_, i) => {
      const tier = canopy[i % canopy.length]
      const t = (i / 14) * 2 - 1
      return { key: i, x: tier.cx + t * tier.rx * 0.72, y: tier.cy + (rnd() - 0.2) * tier.ry * 0.75, r: 1.5 + rnd() * 1.2, fill: i % 2 ? foliage.dark : foliage.accent, opaque: 0.6 + rnd() * 0.3 }
    })
    const count = Math.max(8, Math.round(detail.leaf.clusters * Math.min(1.25, 0.55 + st.scale * 0.65)))
    return Array.from({ length: count }, (_, i) => {
      const blob = canopy[Math.floor(rnd() * canopy.length)]
      const ang = rnd() * Math.PI * 2
      const dist = 0.35 + rnd() * 0.62
      return {
        key: i,
        x: blob.cx + Math.cos(ang) * blob.rx * dist,
        y: blob.cy + Math.sin(ang) * blob.ry * dist,
        r: (1.2 + rnd() * 1.5) * Math.min(1.5, 0.55 + st.scale * 0.65),
        fill: rnd() > 0.55 ? foliage.dark : foliage.accent,
        opaque: rnd() > 0.5 ? 0.7 : 0.5,
      }
    })
  }, [canopy, detail.seed, detail.leaf.clusters, foliage.dark, foliage.accent, st.scale, withered])

  // Branch skeleton from habit, angle, spread and stage branch count.
  const branches = useMemo(() => {
    if (st.branches === 0 || form === 'palm') return []
    const rnd = seededRandom(`branch-${detail.seed}`)
    const { habit, angleDeg, spread, droop } = detail.branches
    const theta = (Math.max(18, Math.min(80, angleDeg)) * Math.PI) / 180
    const tiered = habit === 'tiered'
    const fastigiate = habit === 'fastigiate'
    return Array.from({ length: st.branches }, (_, i) => {
      const side = i % 2 === 0 ? -1 : 1
      const step = st.branches > 1 ? i / (st.branches - 1) : 0
      const yFrac = tiered ? 0.84 - step * 0.62 : 0.8 - step * 0.66
      const y = trunkTop + trunkH * yFrac
      const len = (7 + st.scale * 17) * spread * (tiered ? 1.05 - step * 0.5 : 0.72 + step * 0.4) * (0.85 + rnd() * 0.3)
      const a = fastigiate ? Math.min(0.42, theta * 0.45) : theta * (tiered ? 0.85 : 0.82) + (rnd() - 0.5) * 0.2
      const ex = 50 + side * len * Math.cos(a) * (tiered ? 1 : 1)
      const ey = y - len * Math.sin(a) + (habit === 'pendulous' ? len * droop : 0)
      const mx = 50 + side * len * 0.48 * Math.cos(a * 0.7)
      const my = y - len * 0.45 * Math.sin(a) + (habit === 'pendulous' ? len * droop * 0.2 : 0)
      return {
        d: `M 50 ${y} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`,
        stroke: i % 2 ? trunk.dark : trunk.base,
        w: Math.max(1, 2.2 - step * 1.1) * (0.7 + st.scale * 0.4),
        key: i,
      }
    })
  }, [detail, form, st.branches, st.scale, trunk.base, trunk.dark, trunkH, trunkTop])

  // Bark texture marks constrained to the trunk polygon.
  const barkMarks = useMemo(() => {
    const { texture, ridges, furrow, highlight, thickness } = detail.bark
    if (st.trunkH < 8) return []
    const rnd = seededRandom(`bark-${detail.seed}`)
    const count = texture === 'smooth' ? 1 : Math.min(6, ridges + 1)
    const marks = []
    const topW = trunkWidth * 0.26
    const botW = trunkBottomW * 0.62
    for (let i = 0; i < count; i++) {
      const t = (i + 0.8) / (count + 0.7)
      const y0 = trunkTop + 4 + rnd() * 5
      const y1 = 96 - rnd() * 5
      const xTop = 50 + (t * 2 - 1) * topW * 0.7
      const xBot = 50 + (t * 2 - 1) * botW * 0.72
      if (texture === 'plated' || texture === 'shaggy') {
        for (let k = 0; k < 3; k++) {
          const f = (k + 0.5) / 3
          const y = y0 + (y1 - y0) * f
          const x = xTop + (xBot - xTop) * f
          marks.push(
            <path
              key={`${i}-${k}`}
              d={`M ${(x - trunkWidth * 0.22).toFixed(1)} ${y.toFixed(1)} q ${(trunkWidth * 0.22).toFixed(1)} ${(rnd() > 0.5 ? -1.6 : 1.6).toFixed(1)} ${(trunkWidth * 0.44).toFixed(1)} 0`}
              fill="none" stroke={furrow} strokeWidth={texture === 'shaggy' ? 0.9 : 0.75} strokeLinecap="round" opacity="0.5"
            />,
          )
        }
      } else if (texture === 'peeling') {
        marks.push(
          <path
            key={i}
            d={`M ${(xTop - trunkWidth * 0.18).toFixed(1)} ${y0.toFixed(1)} q ${(trunkWidth * 0.28).toFixed(1)} ${((y1 - y0) * 0.2).toFixed(1)} 0 ${((y1 - y0) * 0.4).toFixed(1)}`}
            fill="none" stroke={highlight} strokeWidth={0.8 + thickness * 0.3} strokeLinecap="round" opacity="0.7"
          />,
        )
      } else {
        marks.push(
          <path
            key={i}
            d={`M ${xTop.toFixed(1)} ${y0.toFixed(1)} Q ${((xTop + xBot) / 2 + (i % 2 ? 1.6 : -1.6)).toFixed(1)} ${((y0 + y1) / 2).toFixed(1)} ${xBot.toFixed(1)} ${y1.toFixed(1)}`}
            fill="none" stroke={texture === 'smooth' ? highlight : furrow} strokeWidth={texture === 'furrowed' ? 0.9 : 0.65} strokeLinecap="round" opacity={texture === 'smooth' ? 0.65 : 0.45}
          />,
        )
      }
    }
    // Birch: pale bark with dark horizontal lenticels.
    if (form === 'birch') {
      for (let i = 0; i < 5; i++) {
        const y = trunkTop + 8 + i * ((trunkH - 14) / 5)
        marks.push(
          <path key={`lent-${i}`} d={`M ${50 - trunkWidth * 0.2} ${y.toFixed(1)} h ${(trunkWidth * 0.26).toFixed(1)}`} stroke="#2f2a24" strokeWidth={1 + (i % 2) * 0.4} strokeLinecap="round" opacity="0.75" />,
        )
      }
    }
    return marks
  }, [detail.bark, detail.seed, form, st.trunkH, trunkBottomW, trunkTop, trunkWidth])

  const aria = label || `${vis.name} — ${st.stage} stage`
  const seedY = 91
  const ground = (
    <>
      <ellipse cx="50" cy="90" rx="13" ry="3.6" fill={withered ? '#6a6154' : '#7a5230'} opacity="0.85" />
      <ellipse cx="50" cy="91" rx="13" ry="3" fill="rgba(28,43,34,0.16)" />
    </>
  )
  const seedDot = <ellipse cx="50" cy={seedY} rx="4" ry="2.6" fill={withered ? '#8b846f' : '#8a6238'} />

  // ── Seed ────────────────────────────────────────────────────────────────
  if (st.stage === 'seed') {
    return (
      <svg viewBox="0 0 100 100" className={className} role="img" aria-label={aria}>
        {ground}
        <path d="M 50 91 Q 50 80 53 72" fill="none" stroke={withered ? '#8b9184' : trunk.base} strokeWidth="2.2" strokeLinecap="round" />
        {leafShapeEl(leafShape, 57, 75, 5, 3.2, foliage.base, foliage.dark, 'l1')}
        {leafShapeEl(leafShape, 48, 73, 4.5, 3, foliage.base, foliage.dark, 'l2', { opacity: 0.9 })}
        {seedDot}
      </svg>
    )
  }

  // ── Sprout ──────────────────────────────────────────────────────────────
  if (st.stage === 'sprout') {
    return (
      <svg viewBox="0 0 100 100" className={className} role="img" aria-label={aria}>
        {ground}
        <path d="M 50 91 Q 50 78 53 62" fill="none" stroke={withered ? '#8b9184' : trunk.base} strokeWidth="2.6" strokeLinecap="round" />
        {leafShapeEl(leafShape, 57, 69, 7, 4, foliage.base, foliage.dark, 'l1')}
        {leafShapeEl(leafShape, 47, 66, 6.5, 3.8, foliage.base, foliage.dark, 'l2', { opacity: 0.9 })}
        {seedDot}
      </svg>
    )
  }

  // ── Young: thin trunk, first true leaves, no woody branches ─────────────
  if (st.stage === 'young') {
    return (
      <svg viewBox="0 0 100 100" className={className} role="img" aria-label={aria}>
        {ground}
        <path
          d={`M ${50 - trunkWidth * 0.3} 100 L ${50 - trunkWidth * 0.15} ${trunkTop} L ${50 + trunkWidth * 0.15} ${trunkTop} L ${50 + trunkWidth * 0.3} 100 Z`}
          fill={trunk.base} stroke={trunk.dark} strokeWidth="0.6"
        />
        {barkMarks}
        {leafShapeEl(leafShape, 43, 72, 5, 3.4, foliage.base, foliage.dark, 'l1')}
        {leafShapeEl(leafShape, 58, 68, 5, 3.4, foliage.hl, foliage.dark, 'l2')}
        {leafShapeEl(leafShape, 50, 63, 4.2, 3, foliage.base, foliage.dark, 'l3', { opacity: 0.92 })}
        {seedDot}
      </svg>
    )
  }

  // ── Woody stages: developing → growing → mature → fully ─────────────────
  const isFully = st.stage === 'fully'
  const visibleCanopy = st.stage === 'developing' ? [] : st.stage === 'growing' ? canopy.slice(0, 3) : canopy
  const needle = leafShape === 'needle'
  const frond = leafShape === 'frond'
  const trunkBottomHalf = trunkBottomW * (isFully ? 0.62 : st.stage === 'growing' ? 0.5 : 0.42)
  const trunkTopHalf = trunkWidth * 0.26
  const rndStrand = seededRandom(`strand-${detail.seed}`)

  // Trunk silhouette: baobab bottles, buttressed rainforest giants, curved palms.
  const palm = form === 'palm'
  const trunkPath = palm
    ? `M ${50 - trunkBottomHalf * 0.7} 100 Q ${50 - trunkTopHalf * 2} ${(100 + trunkTop) / 2} ${50} ${trunkTop} Q ${50 + trunkTopHalf * 2} ${(100 + trunkTop) / 2} ${50 + trunkBottomHalf * 0.7} 100 Z`
    : form === 'baobab'
      ? `M ${50 - trunkBottomHalf} 100 C ${50 - trunkBottomHalf * 1.7} 76 ${50 - trunkTopHalf * 1.5} ${trunkTop + 8} ${50 - trunkTopHalf} ${trunkTop} L ${50 + trunkTopHalf} ${trunkTop} C ${50 + trunkTopHalf * 1.5} ${trunkTop + 8} ${50 + trunkBottomHalf * 1.7} 76 ${50 + trunkBottomHalf} 100 Z`
      : `M ${50 - trunkBottomHalf} 100 L ${50 - trunkTopHalf} ${trunkTop} L ${50 + trunkTopHalf} ${trunkTop} L ${50 + trunkBottomHalf} 100 Z`

  // Species-specific extras.
  const extras = []
  if (!withered) {
    if (form === 'buttress') {
      extras.push(
        <g key="buttress" fill={trunk.dark} opacity="0.9">
          <path d={`M ${50 - trunkBottomHalf} 100 L ${50 - trunkBottomHalf * 2.3} 100 L ${50 - trunkTopHalf} 86 Z`} />
          <path d={`M ${50 + trunkBottomHalf} 100 L ${50 + trunkBottomHalf * 2.3} 100 L ${50 + trunkTopHalf} 86 Z`} />
          <path d={`M ${50 - trunkBottomHalf * 0.9} 100 L ${50 - trunkBottomHalf * 1.5} 100 L ${50 - trunkTopHalf * 1.2} 90 Z`} opacity="0.6" />
        </g>,
      )
    }
    if (form === 'banyan') {
      const roots = Array.from({ length: 7 }, (_, i) => {
        const x = 50 + (i - 3) * (9 + st.scale * 5) * 0.9
        const top = st.y + 6 * st.scale + rndStrand() * 8 * st.scale
        return <path key={i} d={`M ${x.toFixed(1)} ${top.toFixed(1)} q ${(i % 2 ? 1.4 : -1.4)} ${((90 - top) / 2).toFixed(1)} ${(i % 2 ? -0.8 : 0.8)} ${(90 - top).toFixed(1)}`} stroke={trunk.dark} strokeWidth={Math.max(0.5, 1.1 * st.scale)} fill="none" opacity="0.7" strokeLinecap="round" />
      })
      extras.push(<g key="aerial-roots">{roots}</g>)
    }
    if (form === 'willow' && st.scale >= 0.6) {
      const strands = Array.from({ length: 14 }, (_, i) => {
        const x = 50 + (i - 6.5) * 4.2 * st.scale + (rndStrand() - 0.5) * 2
        const y = st.y - 6 * st.scale + (i % 3) * 5 * st.scale
        const len = (16 + rndStrand() * 12) * st.scale
        const drift = (i % 2 ? 1 : -1) * (1.5 + rndStrand() * 2)
        return (
          <g key={i}>
            <path d={`M ${x.toFixed(1)} ${y.toFixed(1)} q ${drift.toFixed(1)} ${(len * 0.5).toFixed(1)} ${(drift * 0.6).toFixed(1)} ${len.toFixed(1)}`} stroke={i % 2 ? foliage.hl : foliage.base} strokeWidth={Math.max(0.7, 1.5 * st.scale)} fill="none" strokeLinecap="round" />
            <path d={`M ${(x + drift * 0.5).toFixed(1)} ${(y + len * 0.62).toFixed(1)} q 1.9 ${(1.6 * st.scale).toFixed(1)} 0.4 ${(3.8 * st.scale).toFixed(1)}`} stroke={foliage.dark} strokeWidth={0.7} fill="none" strokeLinecap="round" opacity="0.7" />
          </g>
        )
      })
      extras.push(<g key="willow-strands">{strands}</g>)
    }
    if (form === 'flowering' && detail.flowerColor && st.scale >= 0.6) {
      const blooms = leaves.slice(0, 12).map((l, i) => (
        <g key={`b-${i}`} transform={`translate(${l.x.toFixed(1)} ${l.y.toFixed(1)})`}>
          <circle r={1.9 * Math.min(1.2, st.scale * 0.9)} fill={detail.flowerColor} opacity="0.95" />
          <circle cx={-1.1 * st.scale} cy={-0.8 * st.scale} r={1.1 * st.scale} fill={detail.flowerColor} opacity="0.9" />
          <circle cx={1.1 * st.scale} cy={-0.8 * st.scale} r={1.1 * st.scale} fill={detail.flowerColor} opacity="0.9" />
          <circle cy={0.7 * st.scale} r={0.65 * st.scale} fill="#f6d55c" />
        </g>
      ))
      extras.push(<g key="blooms">{blooms}</g>)
    }
  }

  // Palm crown: arching fronds with a rib and coconut cluster.
  const palmCrown = palm && st.stage !== 'developing' ? (
    <g key="palm-crown">
      {[-72, -50, -28, -8, 12, 32, 54, 76].map((deg, i) => {
        const a = (deg * Math.PI) / 180
        const len = (24 + (i % 2) * 5) * st.scale
        const cx = 50
        const cy = trunkTop + 2
        const ex = cx + Math.sin(a) * len
        const ey = cy - Math.cos(a) * len * 0.35 + Math.abs(Math.sin(a)) * len * 0.38
        const mx = cx + Math.sin(a) * len * 0.55
        const my = cy - len * 0.42
        return (
          <g key={i}>
            <path d={`M ${cx} ${cy} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`} stroke={i % 2 ? foliage.hl : foliage.base} strokeWidth={Math.max(1.2, 3.2 * st.scale)} fill="none" strokeLinecap="round" />
            <path d={`M ${cx} ${cy} Q ${mx.toFixed(1)} ${my.toFixed(1)} ${ex.toFixed(1)} ${ey.toFixed(1)}`} stroke={foliage.dark} strokeWidth={0.7} fill="none" strokeLinecap="round" opacity="0.7" />
          </g>
        )
      })}
      <circle cx={47} cy={trunkTop + 3} r={2.2 * st.scale} fill="#6b4a2a" />
      <circle cx={52} cy={trunkTop + 4} r={2 * st.scale} fill="#7d5832" />
    </g>
  ) : null

  return (
    <svg viewBox="0 0 100 100" className={className} role="img" aria-label={aria}>
      {ground}
      {form === 'banyan' && extras[0]?.key === 'aerial-roots' && extras[0]}
      {/* Trunk */}
      <path d={trunkPath} fill={trunk.base} stroke={trunk.dark} strokeWidth={isFully ? 1 : 0.8} />
      {palm && (
        <g fill="none" stroke={trunk.dark} strokeWidth={0.8} opacity="0.55">
          {[0.2, 0.38, 0.55, 0.72, 0.88].map((f, i) => {
            const y = trunkTop + trunkH * f
            const x = 50 + Math.sin(f * 2.4) * trunkTopHalf * 0.8
            return <path key={i} d={`M ${(x - trunkWidth * 0.22).toFixed(1)} ${y.toFixed(1)} q ${trunkWidth * 0.22} ${(i % 2 ? 1.6 : -1.2)} ${(trunkWidth * 0.44).toFixed(1)} 0`} />
          })}
        </g>
      )}
      {!palm && barkMarks}
      {/* Branches (habit + tier count + angle) */}
      <g fill="none" strokeLinecap="round">
        {branches.map((b) => <path key={b.key} d={b.d} stroke={b.stroke} strokeWidth={b.w} />)}
      </g>
      {/* Canopy / foliage clusters shaped by leaf type */}
      {visibleCanopy.map((c, i) =>
        needle ? (
          leafShapeEl('needle', c.cx, c.cy, c.rx * 0.98, c.ry * 1.55, c.fill, foliage.dark, `c${i}`, { fillOpacity: i === 0 ? 1 : 0.94 })
        ) : frond ? (
          leafShapeEl('frond', c.cx, c.cy, c.rx * 0.7, c.ry, c.fill, foliage.dark, `c${i}`, { fillOpacity: i === 0 ? 1 : 0.94 })
        ) : (
          <ellipse key={i} cx={c.cx} cy={c.cy} rx={c.rx} ry={c.ry} fill={c.fill} stroke={foliage.dark} strokeWidth={isFully ? 0.55 : 0.45} fillOpacity={i === 0 ? 1 : 0.92} />
        ),
      )}
      {palmCrown}
      {/* Leaf clusters: count from density, outline from leaf shape */}
      {!withered && leaves.map((l) => leafShapeEl(leafShape, l.x, l.y, l.r, l.r * (needle ? 0.8 : 0.62), l.fill, 'none', l.key, { opacity: l.opaque }))}
      {extras.filter((el) => el?.key !== 'aerial-roots')}
      {seedDot}
    </svg>
  )
}

// Re-export species metadata so renderers/consumers share one source.
export { SPECIES as TREE_SPECIES, STAGE as TREE_STAGE, speciesVisual as TREE_VISUAL }
