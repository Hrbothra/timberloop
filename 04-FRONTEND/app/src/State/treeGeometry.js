/**
 * treeGeometry — deterministic procedural geometry for TreeArt.
 *
 * Pure data generation (no React, no DOM). Species configuration lives in
 * species.js (`speciesTreeParams`); this module turns those parameters plus a
 * growth stage and an optional variation seed into SVG path data:
 *   - tapered, gently curved trunks with root flare and bark marks
 *   - branches that start on the trunk and end inside the crown
 *   - layered organic foliage clusters (or conifer tiers, palm fronds, willow
 *     strands) with a consistent top-left light direction
 *   - species accents: flowers, fruit, leaf tufts, aerial roots
 *
 * Same species + stage + seed always produces the same geometry.
 */
import { speciesVisual } from './species.js'

const TAU = Math.PI * 2
const BASE_Y = 96.5
const BASE_HEIGHT = 84

export const STAGE = Object.freeze({
  seed: { stage: 'seed', label: 'seed', growth: 0, kind: 'seed' },
  sprout: { stage: 'sprout', label: 'sprout', growth: 0.14, kind: 'sprout' },
  young: { stage: 'young', label: 'young', growth: 0.3, kind: 'young' },
  developing: { stage: 'developing', label: 'developing', growth: 0.48, kind: 'tree' },
  growing: { stage: 'growing', label: 'growing', growth: 0.68, kind: 'tree' },
  mature: { stage: 'mature', label: 'mature', growth: 0.86, kind: 'tree' },
  fully: { stage: 'fully', label: 'fully', growth: 1, kind: 'tree' },
})

const STAGE_ALIAS = Object.freeze({
  sapling: 'young',
  bush: 'developing',
  shrub: 'growing',
  small: 'mature',
  mature: 'fully',
})

export function resolveStage(stage) {
  const key = STAGE_ALIAS[stage] || stage
  return STAGE[key] || STAGE.mature
}

// ── Small math / random helpers ───────────────────────────────────────────
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const clamp01 = (v) => clamp(v, 0, 1)
const lerp = (a, b, t) => a + (b - a) * t
const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a || 1))
  return t * t * (3 - 2 * t)
}
const fmt = (n) => (Number.isFinite(n) ? (Math.round(n * 10) / 10).toFixed(1) : '0')

function hashString(text) {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619) >>> 0
  }
  return h >>> 0
}

function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function makeRng(text) {
  return mulberry32(hashString(text))
}

const range = (rnd, lo, hi) => lo + (hi - lo) * rnd()

// ── Path helpers ──────────────────────────────────────────────────────────
function smoothClosedPath(points) {
  const n = points.length
  if (n < 3) return ''
  let d = `M ${fmt(points[0][0])} ${fmt(points[0][1])}`
  for (let i = 0; i < n; i++) {
    const p0 = points[(i - 1 + n) % n]
    const p1 = points[i]
    const p2 = points[(i + 1) % n]
    const p3 = points[(i + 2) % n]
    const c1x = p1[0] + (p2[0] - p0[0]) / 6
    const c1y = p1[1] + (p2[1] - p0[1]) / 6
    const c2x = p2[0] - (p3[0] - p1[0]) / 6
    const c2y = p2[1] - (p3[1] - p1[1]) / 6
    d += ` C ${fmt(c1x)} ${fmt(c1y)} ${fmt(c2x)} ${fmt(c2y)} ${fmt(p2[0])} ${fmt(p2[1])}`
  }
  return `${d} Z`
}

function smoothOpenPath(points) {
  const n = points.length
  if (n < 2) return ''
  let d = `M ${fmt(points[0][0])} ${fmt(points[0][1])}`
  for (let i = 0; i < n - 1; i++) {
    const p0 = points[Math.max(0, i - 1)]
    const p1 = points[i]
    const p2 = points[i + 1]
    const p3 = points[Math.min(n - 1, i + 2)]
    const c1x = p1[0] + (p2[0] - p0[0]) / 6
    const c1y = p1[1] + (p2[1] - p0[1]) / 6
    const c2x = p2[0] - (p3[0] - p1[0]) / 6
    const c2y = p2[1] - (p3[1] - p1[1]) / 6
    d += ` C ${fmt(c1x)} ${fmt(c1y)} ${fmt(c2x)} ${fmt(c2y)} ${fmt(p2[0])} ${fmt(p2[1])}`
  }
  return d
}

/** Organic, irregular closed blob (never a plain circle). */
function organicBlob(rnd, cx, cy, rx, ry, opts = {}) {
  const count = opts.points || 9
  const irregularity = opts.irregularity ?? 0.16
  const lobes = opts.lobes || 3
  const lobeAmp = opts.lobeAmp ?? 0.05
  const phase = opts.phase ?? rnd() * TAU
  const pts = []
  for (let i = 0; i < count; i++) {
    const a = phase + (i / count) * TAU
    const radial = 1 + Math.sin(a * lobes + phase * 1.3) * lobeAmp + (rnd() * 2 - 1) * irregularity
    pts.push([cx + Math.cos(a) * rx * radial, cy + Math.sin(a) * ry * radial])
  }
  return smoothClosedPath(pts)
}

function quadPoint(p0, c, p1, t) {
  const u = 1 - t
  return {
    x: u * u * p0.x + 2 * u * t * c.x + t * t * p1.x,
    y: u * u * p0.y + 2 * u * t * c.y + t * t * p1.y,
  }
}

function quadTangent(p0, c, p1, t) {
  const u = 1 - t
  return {
    x: 2 * u * (c.x - p0.x) + 2 * t * (p1.x - c.x),
    y: 2 * u * (c.y - p0.y) + 2 * t * (p1.y - c.y),
  }
}

function makeCurve(p0, c, p1) {
  return {
    point: (t) => quadPoint(p0, c, p1, t),
    normal: (t) => {
      const d = quadTangent(p0, c, p1, t)
      const len = Math.hypot(d.x, d.y) || 1
      // Left-hand normal for a base → top curve (points toward -x on a vertical trunk).
      return { x: d.y / len, y: -d.x / len }
    },
  }
}

/** Closed tapered ribbon following a quadratic curve. */
function ribbonFromCurve(curve, widthFn, opts = {}) {
  const segments = opts.segments || 8
  const t0 = opts.t0 ?? 0
  const t1 = opts.t1 ?? 1
  const offsetFn = opts.offsetFn
  const left = []
  const right = []
  for (let i = 0; i <= segments; i++) {
    const t = t0 + (t1 - t0) * (i / segments)
    const p = curve.point(t)
    const n = curve.normal(t)
    const off = offsetFn ? offsetFn(t) : 0
    const w = Math.max(0.08, widthFn(t)) / 2
    left.push([p.x + n.x * (off + w), p.y + n.y * (off + w)])
    right.push([p.x + n.x * (off - w), p.y + n.y * (off - w)])
  }
  return smoothClosedPath([...left, ...right.reverse()])
}

function quadRibbon(p0, c, p1, widthFn, segments = 7) {
  return ribbonFromCurve(makeCurve(p0, c, p1), widthFn, { segments })
}

// ── Leaf / flower silhouettes ─────────────────────────────────────────────
function leafPath(style, x, y, len, width, angle) {
  const cos = Math.cos(angle)
  const sin = Math.sin(angle)
  const pt = (px, py) => [x + px * cos - py * sin, y + px * sin + py * cos]
  const P = (px, py) => {
    const [rx, ry] = pt(px, py)
    return `${fmt(rx)} ${fmt(ry)}`
  }
  const w = width
  const L = len
  if (style === 'oak' || style === 'lobed') {
    const local = [
      [0, 0], [-w * 0.55, -L * 0.18], [-w * 1.05, -L * 0.32], [-w * 0.62, -L * 0.5],
      [-w * 0.95, -L * 0.72], [-w * 0.35, -L * 0.78], [0, -L], [w * 0.35, -L * 0.78],
      [w * 0.95, -L * 0.72], [w * 0.62, -L * 0.5], [w * 1.05, -L * 0.32], [w * 0.55, -L * 0.18],
    ]
    return smoothClosedPath(local.map(([px, py]) => pt(px, py)))
  }
  if (style === 'maple' || style === 'star') {
    const local = [
      [0, 0], [-w * 0.35, -L * 0.22], [-w * 1.15, -L * 0.28], [-w * 0.5, -L * 0.52],
      [-w * 0.95, -L * 0.86], [-w * 0.22, -L * 0.72], [0, -L], [w * 0.22, -L * 0.72],
      [w * 0.95, -L * 0.86], [w * 0.5, -L * 0.52], [w * 1.15, -L * 0.28], [w * 0.35, -L * 0.22],
    ]
    return `${local.map(([px, py], i) => `${i === 0 ? 'M' : 'L'} ${P(px, py)}`).join(' ')} Z`
  }
  if (style === 'heart') {
    return `M ${P(0, -L * 0.12)} C ${P(-w * 1.15, -L * 0.05)} ${P(-w * 1.35, -L * 0.72)} ${P(0, -L)} C ${P(w * 1.35, -L * 0.72)} ${P(w * 1.15, -L * 0.05)} ${P(0, -L * 0.12)} Z`
  }
  if (style === 'fan') {
    return `M ${P(0, 0)} C ${P(-w * 0.5, -L * 0.35)} ${P(-w * 1.25, -L * 0.55)} ${P(-w * 1.05, -L * 0.92)} Q ${P(0, -L * 0.72)} ${P(w * 1.05, -L * 0.92)} C ${P(w * 1.25, -L * 0.55)} ${P(w * 0.5, -L * 0.35)} ${P(0, 0)} Z`
  }
  if (style === 'needle') {
    return `M ${P(0, 0)} Q ${P(-w * 0.55, -L * 0.5)} ${P(0, -L)} Q ${P(w * 0.55, -L * 0.5)} ${P(0, 0)} Z`
  }
  if (style === 'frond') {
    return `M ${P(0, 0)} C ${P(-w, -L * 0.25)} ${P(-w * 0.9, -L * 0.7)} ${P(0, -L)} C ${P(w * 0.9, -L * 0.7)} ${P(w, -L * 0.25)} ${P(0, 0)} Z`
  }
  // broad / ovate default
  return `M ${P(0, 0)} C ${P(-w, -L * 0.3)} ${P(-w * 0.9, -L * 0.75)} ${P(0, -L)} C ${P(w * 0.9, -L * 0.75)} ${P(w, -L * 0.3)} ${P(0, 0)} Z`
}

function flowerPath(cx, cy, r, petals = 5) {
  const pts = []
  for (let i = 0; i < petals * 2; i++) {
    const a = (i / (petals * 2)) * TAU - Math.PI / 2
    const rad = i % 2 === 0 ? r : r * 0.48
    pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad])
  }
  return smoothClosedPath(pts)
}

// ── Palette ───────────────────────────────────────────────────────────────
function resolvePalette(vis) {
  const f = vis.foliage || {}
  const t = vis.trunk || {}
  return {
    foliage: {
      deep: f.deep || f.dark || '#1f5a2c',
      dark: f.dark || '#1f6b33',
      base: f.base || '#2e8c47',
      hl: f.hl || '#3fa35a',
      light: f.light || f.hl || '#6fbd80',
    },
    trunk: {
      dark: t.dark || '#463224',
      base: t.base || '#5c4736',
      hl: t.hl || '#6f5a46',
      light: t.light || t.hl || '#8f7862',
    },
  }
}

// ── Ground ────────────────────────────────────────────────────────────────
function addGround(geom, { baseX = 50, baseW = 6, withered = false, soilRx, shadowRx } = {}) {
  const sRx = shadowRx ?? clamp(baseW * 1.9 + 4, 8, 18)
  const soil = soilRx ?? clamp(baseW * 1.25 + 1.5, 4.5, 11)
  geom.ground.push({ cx: baseX + 1.2, cy: 95.8, rx: sRx, ry: 2.4, fill: '#1f2e24', opacity: 0.16 })
  geom.ground.push({ cx: baseX, cy: 96.4, rx: soil, ry: 2.2, fill: withered ? '#6a6154' : '#7a5230', opacity: 0.82 })
  geom.ground.push({ cx: baseX, cy: 95.9, rx: soil * 0.66, ry: 1.3, fill: withered ? '#7a7164' : '#8a6238', opacity: 0.48 })
}

// ── Trunk ─────────────────────────────────────────────────────────────────
function makeTrunk(ctx, baseX) {
  const { params, g, rngTrunk } = ctx
  const fullH = BASE_HEIGHT * params.heightScale
  const totalH = fullH * g
  const topY = BASE_Y - totalH * params.trunkFrac
  const basePt = { x: baseX, y: BASE_Y + 1.2 }
  const leanSign = rngTrunk() < 0.5 ? -1 : 1
  const leanPx = params.lean * (0.55 + rngTrunk() * 0.7) * (0.5 + 0.5 * g) * leanSign
  const topX = clamp(baseX + leanPx, 36, 64)
  const topPt = { x: topX, y: topY }
  const curveSign = rngTrunk() < 0.5 ? -1 : 1
  const curveMag = params.trunkCurve * (0.55 + rngTrunk() * 0.75) * (0.5 + 0.5 * g) * (params.trunkStyle === 'palm' ? 1.5 : 1)
  const ctrl = { x: (baseX + topX) / 2 + curveSign * curveMag, y: (basePt.y + topY) / 2 }
  const baseW = params.trunkW * (0.42 + 0.58 * g)
  return { basePt, ctrl, topPt, baseW, topY, baseX, topX }
}

function makeTrunkWidthFn(params, baseW) {
  const taper = params.taper
  const style = params.trunkStyle
  const rootFlare = params.rootVisibility ?? 0.5
  if (style === 'bottle') {
    const table = [[0, 0.82], [0.12, 1.02], [0.3, 1.18], [0.5, 1.15], [0.68, 0.92], [0.85, 0.55], [1, 0.3]]
    return (t) => {
      const x = clamp01(t)
      let i = 0
      while (i < table.length - 2 && x > table[i + 1][0]) i++
      const [x0, y0] = table[i]
      const [x1, y1] = table[i + 1]
      const f = clamp01((x - x0) / (x1 - x0 || 1))
      return baseW * lerp(y0, y1, f)
    }
  }
  if (style === 'palm') {
    return (t) => baseW * lerp(1.06, taper, Math.pow(clamp01(t), 0.85))
  }
  if (style === 'yucca') {
    return (t) => baseW * lerp(1.3, taper, Math.pow(clamp01(t), 0.7))
  }
  const flareBase = style === 'stout' || style === 'buttress' ? 0.4 : style === 'slender' ? 0.1 : 0.16
  const flare = flareBase + rootFlare * 0.22
  return (t) => {
    const x = clamp01(t)
    const body = lerp(1, taper, smoothstep(0.1, 1, x))
    const flarePart = flare * Math.pow(1 - clamp01(x / 0.2), 2)
    return baseW * (body + flarePart)
  }
}

function addRoots(geom, ctx) {
  const { params, palette, g, rngDetail } = ctx
  const rv = params.rootVisibility ?? 0.5
  if (g < 0.42 || rv < 0.12) return
  const { baseX, widthFn } = ctx.trunk
  const baseW = widthFn(0)
  const spreadFactors = rv > 0.8 ? [0.55, 1.15] : [0.75]
  for (let k = 0; k < spreadFactors.length; k++) {
    for (const side of [-1, 1]) {
      const f = spreadFactors[k] * (0.85 + rngDetail() * 0.3)
      const start = { x: baseX + side * baseW * 0.16, y: BASE_Y - 2.4 + k * 0.6 }
      const end = { x: baseX + side * baseW * (1 + rv * 1.1) * f, y: BASE_Y + 1.7 + rngDetail() * 0.5 }
      const ctrl = { x: baseX + side * baseW * (0.75 + rv * 0.7) * f, y: BASE_Y - 1 }
      const w0 = Math.max(0.8, baseW * (k === 0 ? 0.34 : 0.24))
      const d = quadRibbon(start, ctrl, end, (t) => lerp(w0, 0.3, Math.pow(t, 0.8)), 6)
      geom.backShapes.push({ d, fill: k === 0 ? palette.trunk.dark : palette.trunk.base, opacity: 0.95 })
    }
  }
  if (params.trunkStyle === 'buttress') {
    for (const side of [-1, 1]) {
      const start = { x: baseX + side * baseW * 0.2, y: BASE_Y - (BASE_Y - ctx.trunk.topY) * 0.28 }
      const end = { x: baseX + side * baseW * 2.3, y: BASE_Y + 1.8 }
      const ctrl = { x: baseX + side * baseW * 1.15, y: BASE_Y - 2.4 }
      const d = quadRibbon(start, ctrl, end, (t) => lerp(baseW * 0.85, 0.5, Math.pow(t, 0.85)), 7)
      geom.backShapes.push({ d, fill: palette.trunk.dark, opacity: 0.95 })
      const d2 = quadRibbon(
        { x: start.x + side * baseW * 0.12, y: start.y + 1.2 },
        { x: ctrl.x - side * baseW * 0.1, y: ctrl.y + 0.6 },
        { x: end.x - side * baseW * 0.45, y: end.y - 0.2 },
        (t) => lerp(baseW * 0.42, 0.25, t),
        6,
      )
      geom.backShapes.push({ d: d2, fill: palette.trunk.base, opacity: 0.85 })
    }
  }
}

function addTrunk(geom, ctx) {
  const { palette, params } = ctx
  const { curve, widthFn } = ctx.trunk
  geom.trunkShapes.push({ d: ribbonFromCurve(curve, widthFn, { segments: 8 }), fill: palette.trunk.base })
  const hlD = ribbonFromCurve(curve, (t) => Math.max(0.3, widthFn(t) * 0.2), {
    segments: 6, t0: 0.08, t1: 0.88, offsetFn: (t) => widthFn(t) * 0.28,
  })
  geom.trunkShapes.push({ d: hlD, fill: palette.trunk.light, opacity: clamp(0.35 + params.highlights * 0.3, 0.3, 0.75) })
  const shD = ribbonFromCurve(curve, (t) => Math.max(0.28, widthFn(t) * 0.24), {
    segments: 6, t0: 0.04, t1: 0.96, offsetFn: (t) => -widthFn(t) * 0.33,
  })
  geom.trunkShapes.push({ d: shD, fill: palette.trunk.dark, opacity: clamp(0.35 + params.shade * 0.3, 0.3, 0.7) })
}

function addBark(geom, ctx) {
  const { params, palette, g } = ctx
  if (g < 0.4) return
  const { curve, widthFn } = ctx.trunk
  const texture = params.barkTexture
  const s = 0.7 + 0.3 * g
  const at = (t, lateral = 0) => {
    const p = curve.point(t)
    const n = curve.normal(t)
    const l = widthFn(t) * lateral
    return [p.x + n.x * l, p.y + n.y * l]
  }
  const line = (pts, stroke, width, opacity) => geom.trunkLines.push({ d: smoothOpenPath(pts), stroke, width, opacity })
  const shade = palette.trunk.dark
  const light = palette.trunk.light
  if (texture === 'furrowed') {
    for (let i = 0; i < 3; i++) {
      const lat = [-0.16, 0.14, 0][i]
      line([at(0.22, lat), at(0.46, lat + 0.05), at(0.72, lat - 0.03)], shade, 0.55 * s, 0.42)
    }
  } else if (texture === 'plated') {
    for (let i = 0; i < 3; i++) {
      const t = 0.3 + i * 0.19
      line([at(t, -0.24), at(t + 0.02, 0), at(t, 0.22)], shade, 0.6 * s, 0.42)
    }
  } else if (texture === 'shaggy') {
    for (let i = 0; i < 3; i++) {
      const lat = -0.18 + i * 0.18
      line([at(0.18, lat), at(0.36, lat + 0.1), at(0.54, lat - 0.08), at(0.76, lat + 0.06)], shade, 0.6 * s, 0.42)
    }
  } else if (texture === 'peeling') {
    for (let i = 0; i < 5; i++) {
      const t = 0.16 + i * 0.16
      line([at(t, -0.2), at(t + 0.015, 0.02), at(t, 0.18)], '#3a332b', 0.85 * s, 0.55)
    }
    line([at(0.24, 0.12), at(0.48, 0.16), at(0.7, 0.1)], light, 0.7 * s, 0.55)
  } else if (texture === 'palm') {
    for (let i = 0; i < 5; i++) {
      const t = 0.14 + i * 0.16
      line([at(t, -0.32), at(t + 0.012, 0), at(t, 0.32)], shade, 0.7 * s, 0.55)
    }
  } else {
    line([at(0.2, 0.08), at(0.48, 0.12), at(0.76, 0.06)], light, 0.55 * s, 0.4)
  }
}

// ── Crown layout ──────────────────────────────────────────────────────────
const SLOT_TEMPLATES = Object.freeze({
  round: [
    [0, 0, 0.62], [-0.5, -0.35, 0.5], [0.5, -0.32, 0.5],
    [-0.32, 0.5, 0.46], [0.34, 0.52, 0.46],
    [-0.64, 0.12, 0.48], [0.64, 0.14, 0.48],
    [0, -0.62, 0.42], [0, 0.58, 0.42], [-0.2, -0.1, 0.5],
  ],
  spreading: [
    [0, -0.18, 0.6], [-0.36, -0.45, 0.46], [0.38, -0.42, 0.46],
    [-0.32, 0.48, 0.44], [0.34, 0.5, 0.44],
    [-0.58, 0.12, 0.5], [0.6, 0.1, 0.5],
    [-0.86, 0.02, 0.4], [0.87, -0.04, 0.4],
    [0, 0.22, 0.46], [-0.66, 0.42, 0.36], [0.68, 0.44, 0.36],
  ],
  column: [
    [0, -0.74, 0.46], [0.34, -0.5, 0.46], [-0.36, -0.28, 0.48],
    [0.32, -0.04, 0.5], [-0.34, 0.2, 0.5], [0.3, 0.42, 0.5],
    [-0.28, 0.62, 0.48], [0.05, 0.84, 0.44], [-0.12, -0.06, 0.44], [0.12, 0.3, 0.42],
  ],
  conical: [
    [0, -0.78, 0.42], [-0.3, -0.45, 0.5], [0.3, -0.42, 0.5],
    [-0.48, -0.05, 0.54], [0.48, 0, 0.54], [-0.58, 0.42, 0.56],
    [0.58, 0.45, 0.56], [0, 0.25, 0.55], [0, 0.62, 0.5],
  ],
  umbrella: [
    [0, -0.45, 0.72], [-0.45, -0.2, 0.62], [0.46, -0.24, 0.62],
    [-0.28, 0.25, 0.56], [0.3, 0.28, 0.56],
    [-0.82, 0.1, 0.52], [0.82, 0.05, 0.52],
    [0, -0.72, 0.5], [-0.65, -0.05, 0.5], [0.66, 0.28, 0.46],
  ],
  weeping: [
    [0, -0.42, 0.62], [-0.5, -0.2, 0.5], [0.5, -0.22, 0.5],
    [-0.28, 0.3, 0.5], [0.28, 0.35, 0.5],
    [-0.66, 0.2, 0.46], [0.66, 0.22, 0.46],
    [-0.72, 0.62, 0.4], [0.72, 0.65, 0.4],
    [0, -0.68, 0.44], [0, 0.1, 0.46],
  ],
  birch: [
    [0, -0.66, 0.46], [-0.52, -0.28, 0.42], [0.54, -0.2, 0.42],
    [-0.42, 0.28, 0.4], [0.44, 0.36, 0.38], [0.02, 0.02, 0.36],
    [0.06, -0.94, 0.32],
  ],
})

function makeCrownLayout(ctx, trunk) {
  const { params, g } = ctx
  const crownH = Math.max(6, params.crownH * g)
  const crownW = Math.max(8, params.crownW * Math.pow(g, 0.94))
  const halfW = crownW / 2
  const halfH = crownH / 2
  const lift = params.crownLift ?? 0.88
  const crownTop = trunk.topY - crownH * lift
  const crownBottom = crownTop + crownH
  const cy = (crownTop + crownBottom) / 2
  return { cx: trunk.topX, cy, halfW, halfH, crownTop, crownBottom, crownW, crownH }
}

function makeSlots(ctx, layout, family, count) {
  const template = SLOT_TEMPLATES[family] || SLOT_TEMPLATES.round
  const { params, rngCrown } = ctx
  const unit = Math.min(layout.halfW, layout.halfH)
  const n = Math.min(Math.max(3, count), template.length)
  const slots = []
  for (let i = 0; i < n; i++) {
    const [tx, ty, tr] = template[i]
    const sideBias = tx > 0 ? 1 : tx < 0 ? -1 : 0
    const jx = range(rngCrown, -0.1, 0.1) + sideBias * params.asymmetry * 0.035 * (i % 2 ? 1 : -1)
    const jy = range(rngCrown, -0.09, 0.09)
    const jr = 1 + range(rngCrown, -0.12, 0.12)
    const nx = tx + jx
    const ny = ty + jy
    const r = tr * jr * params.clusterSize
    const rx = Math.max(1.4, unit * r * params.xStretch)
    const ry = Math.max(1.4, unit * r * params.yStretch)
    const x = clamp(layout.cx + nx * layout.halfW, 4 + rx, 96 - rx)
    const y = clamp(layout.cy + ny * layout.halfH, 4 + ry, 96 - ry)
    const lit = clamp01(0.52 - nx * 0.38 - ny * 0.48 + range(rngCrown, -0.06, 0.06))
    slots.push({ x, y, rx, ry, nx, ny, lit })
  }
  return slots
}

function addCrownBackdrop(geom, ctx, layout) {
  const { palette, params, rngCrown } = ctx
  const sparse = params.leafDensity === 1 && params.form !== 'birch' ? 0.88 : 1
  const scale = (params.backdropScale ?? 1) * sparse
  if (scale <= 0.05) return
  const rx = Math.max(2, layout.halfW * 0.96 * scale)
  const ry = Math.max(2, layout.halfH * 0.94 * scale)
  const d = organicBlob(rngCrown, layout.cx, layout.cy, rx, ry, {
    points: 12, irregularity: 0.08 + params.irregularity * 0.3, lobes: 4, lobeAmp: 0.05,
  })
  geom.foliage.push({ d, fill: palette.foliage.deep, opacity: 0.96 })
}

function addClusters(geom, ctx, layout, slots) {
  const { palette, params, withered, rngDetail } = ctx
  const shade = Math.max(0.2, params.shade) * (withered ? 0.55 : 1)
  const lightAmt = Math.max(0.2, params.highlights) * (withered ? 0.5 : 1)
  const ordered = [...slots].sort((a, b) => (b.y + b.x * 0.35) - (a.y + a.x * 0.35))
  for (const s of ordered) {
    const mainFill = s.lit < 0.34 ? palette.foliage.dark : s.lit < 0.58 ? palette.foliage.base : palette.foliage.hl
    geom.foliage.push({
      d: organicBlob(rngDetail, s.x, s.y, s.rx, s.ry, {
        points: 12, irregularity: params.irregularity, lobes: 3, lobeAmp: 0.06,
      }),
      fill: mainFill,
      opacity: 1,
    })
    if (s.lit < 0.56) {
      geom.foliage.push({
        d: organicBlob(rngDetail, s.x + s.rx * 0.24, s.y + s.ry * 0.32, s.rx * 0.56, s.ry * 0.4, {
          points: 9, irregularity: 0.1, lobes: 2, lobeAmp: 0.05,
        }),
        fill: palette.foliage.deep,
        opacity: clamp(0.22 + shade * 0.26, 0.18, 0.48),
      })
    }
    if (s.lit > 0.42) {
      geom.foliage.push({
        d: organicBlob(rngDetail, s.x - s.rx * 0.24, s.y - s.ry * 0.28, s.rx * 0.5, s.ry * 0.38, {
          points: 9, irregularity: 0.1, lobes: 2, lobeAmp: 0.05,
        }),
        fill: s.lit > 0.66 ? palette.foliage.light : palette.foliage.hl,
        opacity: clamp(0.28 + lightAmt * 0.34, 0.24, 0.62),
      })
    }
  }
}

function addBranches(geom, ctx, layout, slots) {
  const { params, palette, g, rngBranch } = ctx
  const { curve, widthFn } = ctx.trunk
  if (!params.branchCount || g < 0.45) return
  const count = Math.max(1, Math.round(params.branchCount * (0.35 + 0.65 * g)))
  const targets = [...slots].sort((a, b) => (b.ny + Math.abs(b.nx) * 0.35) - (a.ny + Math.abs(a.nx) * 0.35))
  const fork = params.family === 'umbrella' || ['baobab', 'bottle', 'dragon'].includes(params.form)
  const baseT = fork ? 0.99 : 0.88
  const spreadT = fork ? 0.16 : 0.42
  for (let i = 0; i < count; i++) {
    const slot = targets[i % targets.length]
    const side = slot.x >= layout.cx ? 1 : -1
    const t = clamp(baseT - (i / Math.max(1, count)) * spreadT - rngBranch() * 0.04, 0.5, 1)
    const origin = curve.point(t)
    const originN = curve.normal(t)
    const half = widthFn(t) * 0.5
    const start = { x: origin.x - originN.x * side * half * 0.35, y: origin.y - originN.y * side * half * 0.35 }
    const end = {
      x: slot.x + (rngBranch() - 0.5) * slot.rx * 0.25,
      y: slot.y + (rngBranch() - 0.5) * slot.ry * 0.25,
    }
    const dx = end.x - start.x
    const dy = end.y - start.y
    const arch = (params.branchDroop ?? 0.4) * 1.6
    const ctrl = {
      x: start.x + dx * 0.5 + side * (0.6 + rngBranch() * 0.8),
      y: Math.min(start.y, end.y) - 1.2 - arch * 0.5 + dy * 0.08,
    }
    const w0 = Math.max(1, widthFn(t) * (0.5 + 0.08 * g) * (i === 0 ? 1 : 0.86))
    const w1 = Math.max(0.34, w0 * 0.22)
    geom.branches.push({
      d: quadRibbon(start, ctrl, end, (u) => lerp(w0, w1, Math.pow(u, 0.8)), 7),
      fill: i % 2 === 0 ? palette.trunk.base : palette.trunk.dark,
      opacity: 0.98,
    })
    if (g >= 0.7 && i < 2) {
      const mid = quadPoint(start, ctrl, end, 0.55)
      const other = targets[(i + 2) % targets.length]
      const twigEnd = { x: lerp(mid.x, other.x, 0.55), y: lerp(mid.y, other.y, 0.55) }
      const twigCtrl = { x: (mid.x + twigEnd.x) / 2 + side * 0.8, y: Math.min(mid.y, twigEnd.y) - 0.8 }
      const tw = Math.max(0.5, w0 * 0.42)
      geom.branches.push({
        d: quadRibbon(mid, twigCtrl, twigEnd, (u) => lerp(tw, 0.28, u), 5),
        fill: palette.trunk.dark,
        opacity: 0.95,
      })
    }
  }
}

function addLeafAccents(geom, ctx, layout, slots) {
  const { params, palette, g, withered, rngDetail } = ctx
  if (withered || params.conifer || params.family === 'fan' || params.trunkStyle === 'yucca') return
  const baseCount = params.leafAccents || 0
  if (!baseCount || g < 0.5) return
  const count = Math.max(1, Math.round(baseCount * (g >= 0.85 ? 1 : 0.65)))
  const style = params.leafStyle
  const lit = [...slots].sort((a, b) => b.lit - a.lit)
  const dirs = [-0.75, -0.2, 0.45, 0.95, -1.1, 0.15]
  for (let i = 0; i < count && i < lit.length; i++) {
    const s = lit[i]
    const dir = dirs[i % dirs.length]
    const px = s.x + Math.sin(dir) * s.rx * 0.84
    const py = s.y - Math.cos(dir) * s.ry * 0.84
    const len = clamp(6.2 * g * (0.9 + rngDetail() * 0.35), 3, 9)
    const width = len * (style === 'needle' ? 0.2 : 0.5)
    geom.foliage.push({
      d: leafPath(style, px, py, len, width, dir),
      fill: i % 2 ? palette.foliage.hl : palette.foliage.light,
      opacity: 0.95,
    })
  }
}

function addDroopTwigs(geom, ctx, layout, slots) {
  const { params, palette, g, rngDetail } = ctx
  const count = Math.round((params.droopTwigs || 0) * g)
  if (!count || g < 0.55) return
  const style = params.leafStyle
  const picks = [...slots].sort((a, b) => b.ny - a.ny).slice(0, count)
  for (let i = 0; i < picks.length; i++) {
    const s = picks[i]
    const side = s.x >= layout.cx ? 1 : -1
    const start = { x: s.x, y: s.y + s.ry * 0.35 }
    const len = (9 + rngDetail() * 7) * g
    const end = { x: clamp(start.x + side * (2 + rngDetail() * 3), 4, 96), y: Math.min(BASE_Y - 4, start.y + len) }
    const ctrl = { x: start.x + side * (1.5 + rngDetail() * 2), y: start.y + len * 0.45 }
    const w0 = Math.max(0.7, 1.15 * g)
    geom.branches.push({
      d: quadRibbon(start, ctrl, end, (u) => lerp(w0, 0.25, Math.pow(u, 0.8)), 6),
      fill: palette.trunk.dark,
      opacity: 0.9,
    })
    for (let k = 0; k < 2; k++) {
      const p = quadPoint(start, ctrl, end, 0.62 + k * 0.3)
      const leafLen = clamp(4.2 * g, 2.4, 5.5)
      geom.foliage.push({
        d: leafPath(style, p.x, p.y, leafLen, leafLen * 0.48, side * (0.5 + k * 0.5) + (rngDetail() - 0.5) * 0.4),
        fill: k === 0 ? palette.foliage.hl : palette.foliage.base,
        opacity: 0.95,
      })
    }
  }
}

function addFlowerAndFruit(geom, ctx, slots) {
  const { params, g, withered, rngDetail } = ctx
  if (withered || g < 0.5) return
  const flower = params.flowerColor
  const fruit = params.fruitColor
  if (flower) {
    const count = Math.max(2, Math.round(5 * g))
    const picks = [...slots].sort((a, b) => b.lit - a.lit).slice(0, Math.min(slots.length, count))
    for (const s of picks) {
      const fx = s.x + range(rngDetail, -0.35, 0.35) * s.rx
      const fy = s.y + range(rngDetail, -0.35, 0.2) * s.ry
      const r = clamp(2.1 * g * (0.85 + rngDetail() * 0.3), 1.2, 2.6)
      geom.accents.push({ d: flowerPath(fx, fy, r), fill: flower, opacity: 0.96 })
      geom.accents.push({ cx: fx, cy: fy, r: Math.max(0.45, r * 0.32), fill: '#f6d55c', opacity: 0.95 })
    }
  }
  if (fruit) {
    const count = Math.max(2, Math.round(4 * g))
    const picks = [...slots].sort((a, b) => b.lit - a.lit)
    for (let i = 0; i < count && picks.length; i++) {
      const s = picks[i % Math.min(picks.length, 3)]
      const fx = s.x + range(rngDetail, -0.45, 0.45) * s.rx
      const fy = s.y + range(rngDetail, -0.1, 0.45) * s.ry
      const r = clamp(1.55 * g * (0.85 + rngDetail() * 0.35), 0.9, 2)
      geom.accents.push({ cx: fx, cy: fy, r, fill: fruit, opacity: 0.96 })
    }
  }
}

function addStrands(geom, ctx, layout, slots, layer) {
  const { params, palette, g, rngDetail, withered } = ctx
  const total = Math.max(4, Math.round(params.strands * (0.45 + 0.55 * g) * (withered ? 0.6 : 1)))
  const half = Math.ceil(total / 2)
  const startIdx = layer === 'back' ? 0 : half
  const endIdx = layer === 'back' ? half : total
  for (let i = startIdx; i < endIdx; i++) {
    const t = total > 1 ? i / (total - 1) : 0.5
    const fx = -0.88 + t * 1.76 + range(rngDetail, -0.06, 0.06)
    const x0 = layout.cx + fx * layout.halfW
    const y0 = layout.cy + layout.halfH * (layer === 'back' ? range(rngDetail, -0.05, 0.25) : range(rngDetail, 0.2, 0.5))
    const len = Math.min(40 * g, params.strandDrop * g * (0.62 + 0.42 * Math.abs(fx) + rngDetail() * 0.3))
    const drift = fx * 3.2 + range(rngDetail, -1.4, 1.4)
    const end = { x: clamp(x0 + drift, 4, 96), y: Math.min(BASE_Y - 2, y0 + len) }
    const ctrl = { x: x0 + drift * 0.35, y: y0 + len * 0.5 }
    const w0 = Math.max(1.4, (3 + rngDetail() * 1) * g)
    const d = quadRibbon({ x: x0, y: y0 }, ctrl, end, (u) => {
      const env = 0.7 + 0.3 * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.12))
      return Math.max(0.25, w0 * (1 - Math.pow(u, 1.4) * 0.55) * env)
    }, 7)
    const lit = clamp01(0.5 - fx * 0.35)
    const fill = layer === 'back'
      ? (lit > 0.5 ? palette.foliage.dark : palette.foliage.deep)
      : (lit > 0.55 ? palette.foliage.hl : lit > 0.3 ? palette.foliage.base : palette.foliage.dark)
    geom.foliage.push({ d, fill, opacity: layer === 'back' ? 0.92 : 0.97 })
    if (layer === 'front' && g >= 0.55) {
      for (let k = 0; k < 2; k++) {
        const p = quadPoint({ x: x0, y: y0 }, ctrl, end, 0.5 + k * 0.32)
        const leafLen = clamp(4.6 * g, 2.6, 5.6)
        geom.foliage.push({
          d: leafPath('broad', p.x, p.y, leafLen, leafLen * 0.46, (fx < 0 ? -1 : 1) * (0.55 + k * 0.45) + (rngDetail() - 0.5) * 0.4),
          fill: k === 0 ? palette.foliage.hl : palette.foliage.base,
          opacity: 0.95,
        })
      }
    }
  }
  void slots
}

function addAerialRoots(geom, ctx, slots) {
  const { params, palette, g, rngDetail } = ctx
  const n = params.aerialRoots || 0
  if (!n || g < 0.55) return
  const count = Math.max(2, Math.round(n * g))
  for (let i = 0; i < count; i++) {
    const s = slots[(i * 2 + 1) % slots.length]
    const x0 = s.x + range(rngDetail, -0.35, 0.35) * s.rx
    const y0 = s.y + s.ry * 0.5
    const reachGround = i % 2 === 0
    const y1 = reachGround ? BASE_Y - 0.5 : lerp(y0, BASE_Y, 0.5 + rngDetail() * 0.25)
    const x1 = clamp(x0 + (x0 - 50) * 0.14 + range(rngDetail, -1.6, 1.6), 4, 96)
    const cx = (x0 + x1) / 2 + range(rngDetail, -1.5, 1.5)
    const cy = (y0 + y1) / 2
    geom.strokes.push({
      d: `M ${fmt(x0)} ${fmt(y0)} Q ${fmt(cx)} ${fmt(cy)} ${fmt(x1)} ${fmt(y1)}`,
      stroke: palette.trunk.dark,
      width: Math.max(0.5, 0.85 * g),
      opacity: 0.72,
    })
  }
}

// ── Conifers ──────────────────────────────────────────────────────────────
function addConifer(geom, ctx, layout) {
  const { params, palette, g, rngCrown, rngDetail, withered } = ctx
  const { cx, crownTop, crownBottom, halfW, crownH } = layout
  const shade = Math.max(0.2, params.shade) * (withered ? 0.55 : 1)
  const lightAmt = Math.max(0.2, params.highlights) * (withered ? 0.5 : 1)
  const spirePts = [
    [cx + range(rngCrown, -0.6, 0.6), crownTop - 0.5],
    [cx + halfW * 0.42, crownTop + crownH * 0.34],
    [cx + halfW * 0.78, crownBottom - crownH * 0.12],
    [cx + halfW * 0.4, crownBottom - crownH * 0.04],
    [cx, crownBottom + 0.6],
    [cx - halfW * 0.4, crownBottom - crownH * 0.04],
    [cx - halfW * 0.78, crownBottom - crownH * 0.12],
    [cx - halfW * 0.42, crownTop + crownH * 0.34],
  ]
  geom.foliage.push({ d: smoothClosedPath(spirePts), fill: palette.foliage.deep, opacity: 0.98 })
  const tiers = Math.max(2, Math.round(params.tiers * (0.55 + 0.45 * g)))
  const droop = params.tierDroop ?? 0.3
  for (let k = 0; k < tiers; k++) {
    const u = tiers > 1 ? k / (tiers - 1) : 0
    const yc = crownBottom - crownH * (0.16 + u * 0.72)
    const w = Math.max(2.2, halfW * (1.02 - u * 0.8) * (0.9 + rngDetail() * 0.16))
    const h = Math.max(3.5, (crownH / tiers) * 1.75)
    const tierShape = (scaleW, scaleH, ox, oy) => {
      const j = () => range(rngDetail, -0.035, 0.035)
      const pts = [
        [cx + ox + w * 0.02 * j(), yc + oy - h * 0.62 * scaleH],
        [cx + ox - w * 0.38 * scaleW, yc + oy - h * 0.24 * scaleH],
        [cx + ox - w * scaleW, yc + oy + h * (0.1 + droop * 0.22) * scaleH],
        [cx + ox - w * 0.66 * scaleW, yc + oy + h * (0.3 + droop * 0.16) * scaleH],
        [cx + ox - w * 0.4 * scaleW, yc + oy + h * 0.16 * scaleH],
        [cx + ox - w * 0.2 * scaleW, yc + oy + h * (0.4 + droop * 0.18) * scaleH],
        [cx + ox + w * 0.02 * j(), yc + oy + h * 0.2 * scaleH],
        [cx + ox + w * 0.2 * scaleW, yc + oy + h * (0.4 + droop * 0.18) * scaleH],
        [cx + ox + w * 0.4 * scaleW, yc + oy + h * 0.16 * scaleH],
        [cx + ox + w * 0.66 * scaleW, yc + oy + h * (0.3 + droop * 0.16) * scaleH],
        [cx + ox + w * scaleW, yc + oy + h * (0.1 + droop * 0.22) * scaleH],
        [cx + ox + w * 0.38 * scaleW, yc + oy - h * 0.24 * scaleH],
      ]
      return smoothClosedPath(pts)
    }
    geom.foliage.push({ d: tierShape(1.03, 1.02, 0.6, 1), fill: palette.foliage.deep, opacity: 0.95 })
    geom.foliage.push({ d: tierShape(1, 1, 0, 0), fill: u > 0.62 ? palette.foliage.hl : palette.foliage.base, opacity: 1 })
    geom.foliage.push({
      d: tierShape(0.5, 0.68, -w * 0.28, -h * 0.12),
      fill: u > 0.6 ? palette.foliage.light : palette.foliage.hl,
      opacity: clamp(0.2 + lightAmt * 0.3, 0.18, 0.5),
    })
    if (u < 0.8) {
      geom.foliage.push({
        d: tierShape(0.4, 0.5, w * 0.34, h * 0.14),
        fill: palette.foliage.dark,
        opacity: clamp(0.2 + shade * 0.26, 0.16, 0.42),
      })
    }
  }
}

// ── Palms and yucca ───────────────────────────────────────────────────────
function addPalm(geom, ctx, trunk) {
  const { params, palette, g, rngCrown, rngDetail } = ctx
  const cx = trunk.topX
  const cy = trunk.topY + 1.5
  const halfW = (params.crownW * Math.pow(g, 0.94)) / 2
  const count = Math.max(5, Math.round(params.fronds * (0.55 + 0.45 * g)))
  const maxA = params.frondSpread ?? 1.32
  geom.foliage.push({
    d: organicBlob(rngDetail, cx, cy, Math.max(1.8, 4.2 * g), Math.max(1.5, 3.2 * g), { points: 9, irregularity: 0.12 }),
    fill: palette.foliage.deep,
    opacity: 0.95,
  })
  const fronds = []
  for (let i = 0; i < count + 2; i++) {
    const backExtra = i >= count
    const t = count > 1 ? (i % count) / (count - 1) : 0.5
    const angle = backExtra
      ? (i === count ? -1 : 1) * (maxA * (0.82 + rngCrown() * 0.12))
      : -maxA + t * maxA * 2 + range(rngCrown, -0.07, 0.07)
    const len = halfW * (backExtra ? 0.8 : 1.02 + rngCrown() * 0.22) * (1 - 0.16 * Math.pow(Math.abs(angle) / maxA, 2))
    const droop = 0.34 + rngCrown() * 0.08
    const start = { x: cx + Math.sin(angle) * 0.8, y: cy - 0.6 }
    const end = {
      x: clamp(cx + Math.sin(angle) * len, 4, 96),
      y: clamp(cy - Math.cos(angle) * len * 0.58 + Math.abs(Math.sin(angle)) * len * droop + len * 0.06, 4, 94),
    }
    const ctrl = {
      x: cx + Math.sin(angle) * len * 0.5,
      y: cy - Math.cos(angle) * len * 0.62 - len * 0.06,
    }
    const bladeW = Math.max(1.6, (backExtra ? 4.6 : 5.8) * g * (0.82 + rngCrown() * 0.3))
    const widthFn = (u) => {
      const env = Math.pow(Math.sin(Math.PI * clamp01(u * 0.92 + 0.06)), 0.65)
      const ripple = 1 - 0.12 * Math.pow(Math.abs(Math.sin(u * Math.PI * 5)), 1.4)
      return Math.max(0.12, bladeW * env * ripple)
    }
    const d = quadRibbon(start, ctrl, end, widthFn, 12)
    const frontness = backExtra ? -0.5 : Math.cos(angle)
    const lit = clamp01(0.5 - Math.sin(angle) * 0.35)
    fronds.push({ d, start, ctrl, end, frontness, lit })
  }
  const ordered = [...fronds].sort((a, b) => a.frontness - b.frontness)
  for (const f of ordered) {
    const back = f.frontness < 0.45
    const fill = back
      ? (f.lit > 0.5 ? palette.foliage.dark : palette.foliage.deep)
      : (f.lit > 0.55 ? palette.foliage.hl : palette.foliage.base)
    geom.foliage.push({ d: f.d, fill, opacity: back ? 0.95 : 1 })
    if (g > 0.55) {
      const ribPts = []
      for (let k = 0; k <= 5; k++) {
        const p = quadPoint(f.start, f.ctrl, f.end, 0.08 + (k / 5) * 0.84)
        ribPts.push([p.x, p.y])
      }
      geom.accents.push({
        d: smoothOpenPath(ribPts),
        stroke: back ? palette.foliage.deep : palette.foliage.dark,
        width: Math.max(0.45, 0.7 * g),
        opacity: 0.62,
      })
    }
  }
  if (params.fruitColor || ['coconut', 'palm-date'].includes(ctx.vis.id)) {
    const fruitFill = params.fruitColor || '#7d5832'
    const r = Math.max(1.1, 1.8 * g)
    geom.accents.push({ cx: cx - r * 1.2, cy: cy + r * 1.2, r, fill: fruitFill, opacity: 0.95 })
    geom.accents.push({ cx: cx + r * 0.2, cy: cy + r * 1.7, r: r * 0.92, fill: fruitFill, opacity: 0.95 })
    geom.accents.push({ cx: cx + r * 1.4, cy: cy + r * 1.1, r: r * 0.85, fill: fruitFill, opacity: 0.95 })
  }
}

function addYucca(geom, ctx, trunk) {
  const { palette, g, rngCrown } = ctx
  const cx = trunk.topX
  const cy = trunk.topY + 1
  const halfW = (ctx.params.crownW * Math.pow(g, 0.94)) / 2
  const count = Math.max(5, Math.round(ctx.params.fronds * (0.5 + 0.5 * g)))
  const maxA = 1.18
  const leaves = []
  for (let i = 0; i < count; i++) {
    const t = count > 1 ? i / (count - 1) : 0.5
    const angle = -maxA + t * maxA * 2 + range(rngCrown, -0.06, 0.06)
    const len = halfW * (0.78 + rngCrown() * 0.22) * (1 - 0.2 * Math.pow(Math.abs(angle) / maxA, 2))
    const start = { x: cx + Math.sin(angle) * 0.6, y: cy }
    const end = {
      x: clamp(cx + Math.sin(angle) * len, 4, 96),
      y: clamp(cy - Math.cos(angle) * len * 0.82 + Math.abs(Math.sin(angle)) * len * 0.18, 4, 94),
    }
    const ctrl = { x: cx + Math.sin(angle) * len * 0.45, y: cy - Math.cos(angle) * len * 0.55 }
    const bladeW = Math.max(1.4, 3 * g * (0.85 + rngCrown() * 0.25))
    const d = quadRibbon(start, ctrl, end, (u) => Math.max(0.1, bladeW * Math.pow(1 - u, 0.75) * (0.55 + 0.45 * Math.sin(Math.PI * Math.min(1, u * 0.9 + 0.1)))), 7)
    const lit = clamp01(0.5 - Math.sin(angle) * 0.35)
    leaves.push({ d, lit, front: Math.cos(angle) })
  }
  const ordered = [...leaves].sort((a, b) => a.front - b.front)
  for (const l of ordered) {
    const fill = l.front < 0.45 ? palette.foliage.dark : l.lit > 0.55 ? palette.foliage.hl : palette.foliage.base
    geom.foliage.push({ d: l.d, fill, opacity: 0.98 })
  }
}

// ── Early growth stages ───────────────────────────────────────────────────
function buildSeed(geom, ctx) {
  const { palette, params, withered } = ctx
  addGround(geom, { baseX: 50, baseW: 2.6, withered, soilRx: 11 })
  geom.accents.push({ cx: 50, cy: BASE_Y - 3.6, rx: 3.3, ry: 2.3, fill: withered ? '#8b846f' : '#8a6238', opacity: 1 })
  geom.accents.push({ cx: 49.1, cy: BASE_Y - 4.3, rx: 1.2, ry: 0.7, fill: '#b08a5a', opacity: 0.8 })
  geom.trunkLines.push({
    d: `M 50 ${fmt(BASE_Y - 4.6)} Q 49.4 ${fmt(BASE_Y - 7.6)} 50.8 ${fmt(BASE_Y - 9.8)}`,
    stroke: palette.trunk.base, width: 1.5, opacity: 1,
  })
  const style = params.leafStyle
  const s = style === 'needle' ? 'needle' : style === 'frond' ? 'frond' : style
  geom.foliage.push({ d: leafPath(s, 50.8, BASE_Y - 9.6, 6.4, s === 'needle' ? 1.8 : 3.2, -0.5), fill: palette.foliage.hl, opacity: 0.97 })
  geom.foliage.push({ d: leafPath(s, 50.6, BASE_Y - 8.4, 5.4, s === 'needle' ? 1.6 : 2.8, -2.4), fill: palette.foliage.base, opacity: 0.97 })
  return geom
}

function buildSprout(geom, ctx) {
  const { palette, params, withered } = ctx
  addGround(geom, { baseX: 50, baseW: 2.8, withered, soilRx: 11 })
  const topY = BASE_Y - 15
  const basePt = { x: 50, y: BASE_Y + 0.5 }
  const topPt = { x: 50.6, y: topY }
  const ctrl = { x: 49.6, y: (basePt.y + topY) / 2 }
  const curve = makeCurve(basePt, ctrl, topPt)
  geom.trunkShapes.push({ d: ribbonFromCurve(curve, (t) => lerp(1.9, 1.1, t), { segments: 5 }), fill: palette.trunk.base })
  const style = params.leafStyle
  const s = style === 'needle' ? 'needle' : style === 'frond' ? 'frond' : style
  const leaves = [
    { x: topPt.x, y: topPt.y + 1, len: 8.5, angle: 0.12, fill: palette.foliage.hl },
    { x: topPt.x - 0.2, y: topPt.y + 3.2, len: 7.4, angle: -1, fill: palette.foliage.base },
    { x: topPt.x + 0.2, y: topPt.y + 3.4, len: 7.2, angle: 1, fill: palette.foliage.base },
  ]
  if (params.leafDensity >= 2) leaves.push({ x: topPt.x - 0.1, y: topPt.y + 6.4, len: 5.6, angle: -1.15, fill: palette.foliage.hl })
  for (const l of leaves) {
    geom.foliage.push({ d: leafPath(s, l.x, l.y, l.len, l.len * (s === 'needle' ? 0.26 : 0.46), l.angle), fill: l.fill, opacity: 0.97 })
  }
  geom.accents.push({ cx: 50, cy: BASE_Y - 0.4, rx: 2.6, ry: 1.6, fill: withered ? '#8b846f' : '#8a6238', opacity: 0.9 })
  return geom
}

function buildYoung(geom, ctx) {
  const { params, palette, g, rngTrunk, rngDetail, withered } = ctx
  const baseX = 50
  addGround(geom, { baseX, baseW: 3.2, withered })
  const fullH = BASE_HEIGHT * params.heightScale
  const stemH = fullH * g * 0.86
  const topY = BASE_Y - stemH
  const lean = range(rngTrunk, -1, 1) * 1.2
  const topX = clamp(baseX + lean, 44, 56)
  const basePt = { x: baseX, y: BASE_Y + 1.2 }
  const ctrl = { x: baseX + lean * 0.3 + range(rngTrunk, -0.8, 0.8), y: (basePt.y + topY) / 2 }
  const topPt = { x: topX, y: topY }
  const curve = makeCurve(basePt, ctrl, topPt)
  const stemW = Math.max(1.5, params.trunkW * 0.36)
  const widthFn = (t) => lerp(stemW, stemW * 0.5, Math.pow(t, 0.8)) + stemW * 0.25 * Math.pow(1 - clamp01(t / 0.2), 2)
  geom.trunkShapes.push({ d: ribbonFromCurve(curve, widthFn, { segments: 6 }), fill: palette.trunk.base })
  geom.trunkShapes.push({
    d: ribbonFromCurve(curve, (t) => Math.max(0.25, widthFn(t) * 0.22), {
      segments: 5, t0: 0.1, t1: 0.85, offsetFn: (t) => widthFn(t) * 0.24,
    }),
    fill: palette.trunk.light, opacity: 0.5,
  })
  const style = params.leafStyle
  const leafCount = Math.min(9, 4 + params.leafDensity + (params.family === 'column' ? 1 : 0))
  if (params.conifer) {
    for (let i = 0; i < leafCount; i++) {
      const f = 0.42 + (i / Math.max(1, leafCount - 1)) * 0.56
      const p = curve.point(f)
      const side = i % 2 ? 1 : -1
      const len = lerp(7.5, 4.5, f) * (0.9 + rngDetail() * 0.2)
      geom.foliage.push({ d: leafPath('needle', p.x, p.y, len, len * 0.3, side * 0.85), fill: i % 2 ? palette.foliage.hl : palette.foliage.base, opacity: 0.96 })
    }
    const top = curve.point(1)
    geom.foliage.push({ d: leafPath('needle', top.x, top.y + 0.5, 6.5, 2.2, 0), fill: palette.foliage.hl, opacity: 0.96 })
  } else if (params.family === 'fan' || params.trunkStyle === 'yucca') {
    const frondCount = params.trunkStyle === 'yucca' ? 6 : 4
    for (let i = 0; i < frondCount; i++) {
      const a = -1 + (i / (frondCount - 1)) * 2
      const len = (params.trunkStyle === 'yucca' ? 9 : 11) * (0.9 + rngDetail() * 0.2)
      const start = { x: topX, y: topY + 0.5 }
      const end = {
        x: clamp(topX + Math.sin(a) * len, 4, 96),
        y: clamp(topY - Math.cos(a) * len * 0.55 + Math.abs(Math.sin(a)) * len * 0.3, 4, 94),
      }
      const ctrl2 = { x: topX + Math.sin(a) * len * 0.5, y: topY - Math.cos(a) * len * 0.6 }
      const d = quadRibbon(start, ctrl2, end, (u) => Math.max(0.15, 2.6 * Math.pow(Math.sin(Math.PI * clamp01(u * 0.92 + 0.06)), 0.7)), 7)
      geom.foliage.push({ d, fill: i % 2 ? palette.foliage.hl : palette.foliage.base, opacity: 0.97 })
    }
  } else {
    for (let i = 0; i < leafCount; i++) {
      const f = 0.42 + (i / Math.max(1, leafCount - 1)) * 0.58
      const p = curve.point(f)
      const isTop = i === leafCount - 1
      const side = i % 2 ? 1 : -1
      const angle = isTop ? 0.08 : side * (0.85 + rngDetail() * 0.25)
      const len = (isTop ? 7.5 : lerp(8.2, 5.6, f)) * (0.9 + rngDetail() * 0.2)
      geom.foliage.push({
        d: leafPath(style, p.x, p.y, len, len * 0.48, angle),
        fill: i % 3 === 0 ? palette.foliage.hl : i % 3 === 1 ? palette.foliage.base : palette.foliage.light,
        opacity: 0.97,
      })
    }
  }
  return geom
}

// ── Mature tree ───────────────────────────────────────────────────────────
function buildMature(geom, ctx) {
  const { params, g, withered, rngTrunk } = ctx
  const baseX = 50 + range(rngTrunk, -0.5, 0.5)
  const trunk = makeTrunk(ctx, baseX)
  const widthFn = makeTrunkWidthFn(params, trunk.baseW)
  const curve = makeCurve(trunk.basePt, trunk.ctrl, trunk.topPt)
  ctx.trunk = { ...trunk, widthFn, curve }
  addGround(geom, { baseX, baseW: widthFn(0), withered })
  addRoots(geom, ctx)
  addTrunk(geom, ctx)
  addBark(geom, ctx)

  if (params.conifer) {
    const layout = makeCrownLayout(ctx, trunk)
    addConifer(geom, ctx, layout)
    return geom
  }
  if (params.family === 'fan' || params.trunkStyle === 'palm') {
    addPalm(geom, ctx, trunk)
    return geom
  }
  if (params.trunkStyle === 'yucca') {
    addYucca(geom, ctx, trunk)
    return geom
  }

  const layout = makeCrownLayout(ctx, trunk)
  const familyKey = params.form === 'birch' ? 'birch' : params.family
  const count = Math.max(4, Math.round(params.clusterCount * (0.55 + 0.45 * g) * (withered ? 0.62 : 1)))
  const slots = makeSlots(ctx, layout, familyKey, count)
  addCrownBackdrop(geom, ctx, layout)
  const weeping = params.family === 'weeping' || params.form === 'willow'
  if (weeping) addStrands(geom, ctx, layout, slots, 'back')
  addClusters(geom, ctx, layout, slots)
  if (weeping) addStrands(geom, ctx, layout, slots, 'front')
  addBranches(geom, ctx, layout, slots)
  addDroopTwigs(geom, ctx, layout, slots)
  addLeafAccents(geom, ctx, layout, slots)
  addAerialRoots(geom, ctx, slots)
  addFlowerAndFruit(geom, ctx, slots)
  return geom
}

// ── Public API ────────────────────────────────────────────────────────────
const GEOMETRY_CACHE = new Map()
const GEOMETRY_CACHE_MAX = 512

export function buildTreeGeometry({ species = 'oak', stage = 'mature', withered = false, seed } = {}) {
  const vis = speciesVisual(species, { withered: !!withered })
  const params = vis.detail.params
  const stageInfo = resolveStage(stage)
  const variation = seed === undefined || seed === null || seed === '' ? 'base' : String(seed)
  const cacheKey = `${vis.id}|${stageInfo.stage}|${withered ? 'w' : 'l'}|${variation}`
  const cached = GEOMETRY_CACHE.get(cacheKey)
  if (cached) return cached
  const seedKey = `${vis.id}|${variation}`
  const geom = {
    id: vis.id,
    name: vis.name,
    stage: stageInfo.stage,
    withered: !!withered,
    ground: [],
    backShapes: [],
    trunkShapes: [],
    trunkLines: [],
    branches: [],
    strokes: [],
    foliage: [],
    accents: [],
  }
  const ctx = {
    vis,
    params,
    palette: resolvePalette(vis),
    stage: stageInfo,
    g: stageInfo.growth,
    withered: !!withered,
    seedKey,
    rngTrunk: makeRng(`${seedKey}|trunk`),
    rngCrown: makeRng(`${seedKey}|crown`),
    rngBranch: makeRng(`${seedKey}|branch`),
    rngDetail: makeRng(`${seedKey}|detail`),
  }
  let result
  if (stageInfo.kind === 'seed') result = buildSeed(geom, ctx)
  else if (stageInfo.kind === 'sprout') result = buildSprout(geom, ctx)
  else if (stageInfo.kind === 'young') result = buildYoung(geom, ctx)
  else result = buildMature(geom, ctx)
  if (GEOMETRY_CACHE.size >= GEOMETRY_CACHE_MAX) {
    GEOMETRY_CACHE.delete(GEOMETRY_CACHE.keys().next().value)
  }
  GEOMETRY_CACHE.set(cacheKey, result)
  return result
}

export default buildTreeGeometry
