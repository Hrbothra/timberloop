/**
 * treeMesh — real 3D tree geometry built from the shared species parameters
 * and colour palettes in State/species.js. The forest draws these volumetric
 * trees (trunk, branches, roots, crown clusters, conifer tiers, palm fronds,
 * willow strands, flowers, fruit) so it matches the 2D TreeArt designs while
 * being genuinely three-dimensional.
 */
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { speciesVisual } from '../State/species.js'
import { resolveStage } from '../State/treeGeometry.js'

export const TREE_STAGE_3D = Object.freeze({
  sapling: { h: 1.05, r: 0.55 },
  bush: { h: 1.45, r: 0.78 },
  shrub: { h: 1.95, r: 1.0 },
  small: { h: 2.5, r: 1.28 },
  mature: { h: 3.1, r: 1.55 },
})

export const TREE_MATERIAL = new THREE.MeshStandardMaterial({
  vertexColors: true,
  roughness: 0.9,
  metalness: 0,
  side: THREE.DoubleSide,
})

const TAU = Math.PI * 2
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const clamp01 = (v) => clamp(v, 0, 1)
const lerp = (a, b, t) => a + (b - a) * t
const smooth01 = (x) => {
  const t = clamp01(x)
  return t * t * (3 - 2 * t)
}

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

// ── Geometry helpers (shared with the forest scenery) ─────────────────────
const SUN = new THREE.Vector3(-0.5, 0.62, 0.6).normalize()

export function makeShadePainter(base, dark, light, contrast = 0.45) {
  const color = new THREE.Color()
  return (x, y, z, nx, ny, nz) => {
    const dot = clamp(nx * SUN.x + ny * SUN.y + nz * SUN.z, -1, 1)
    color.copy(base)
    if (dot < 0) color.lerp(dark, Math.min(1, -dot) * contrast * 0.85)
    else color.lerp(light, Math.min(1, dot) * contrast)
    return color
  }
}

export function placeGeometry(geo, position = [0, 0, 0], rotation = [0, 0, 0], scale = [1, 1, 1]) {
  const matrix = new THREE.Matrix4()
  const quat = new THREE.Quaternion().setFromEuler(
    new THREE.Euler(rotation[0] || 0, rotation[1] || 0, rotation[2] || 0),
  )
  const s = Array.isArray(scale) ? scale : [scale, scale, scale]
  const p = Array.isArray(position) ? position : [position.x, position.y, position.z]
  matrix.compose(new THREE.Vector3(p[0], p[1], p[2]), quat, new THREE.Vector3(s[0], s[1], s[2]))
  geo.applyMatrix4(matrix)
  return geo
}

export function addColoredPart(parts, geometry, paint) {
  let geo = geometry
  if (geo.index) {
    const nonIndexed = geo.toNonIndexed()
    geo.dispose()
    geo = nonIndexed
  }
  for (const key of Object.keys(geo.attributes)) {
    if (key !== 'position' && key !== 'normal') geo.deleteAttribute(key)
  }
  if (!geo.getAttribute('normal')) geo.computeVertexNormals()
  const pos = geo.getAttribute('position')
  const nor = geo.getAttribute('normal')
  const colors = new Float32Array(pos.count * 3)
  if (typeof paint === 'function') {
    for (let i = 0; i < pos.count; i++) {
      const col = paint(pos.getX(i), pos.getY(i), pos.getZ(i), nor.getX(i), nor.getY(i), nor.getZ(i), i)
      colors[i * 3] = col.r
      colors[i * 3 + 1] = col.g
      colors[i * 3 + 2] = col.b
    }
  } else {
    for (let i = 0; i < pos.count; i++) {
      colors[i * 3] = paint.r
      colors[i * 3 + 1] = paint.g
      colors[i * 3 + 2] = paint.b
    }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  parts.push(geo)
  return geo
}

export function mergeColoredParts(parts) {
  if (!parts || parts.length === 0) return null
  const merged = parts.length === 1 ? parts[0] : mergeGeometries(parts, false)
  if (!merged) {
    for (const part of parts) part.dispose()
    return null
  }
  if (merged !== parts[0]) for (const part of parts) part.dispose()
  return merged
}

// ── Organic blob (used for foliage clusters and shrubs) ───────────────────
const BLOB_CACHE = new Map()
export function getBlobGeometry(detail = 1) {
  const key = detail > 0 ? 1 : 0
  const cached = BLOB_CACHE.get(key)
  if (cached) return cached
  const geo = new THREE.SphereGeometry(1, key ? 11 : 7, key ? 8 : 5)
  const pos = geo.getAttribute('position')
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    const len = Math.hypot(x, y, z) || 1
    const nx = x / len
    const ny = y / len
    const nz = z / len
    const bump = 1
      + 0.15 * Math.sin(nx * 4.7 + 1.3) * Math.cos(ny * 3.9 + 0.4)
      + 0.09 * Math.sin(nz * 5.3 + ny * 2.1 + 2.0)
      + 0.055 * Math.sin(nx * 9.1 + nz * 7.3 + ny * 8.2)
    pos.setXYZ(i, nx * bump, ny * bump * 0.96, nz * bump)
  }
  geo.computeVertexNormals()
  BLOB_CACHE.set(key, geo)
  return geo
}

// Leaf card — a folded, tapered diamond used as a small tuft on crown edges.
const LEAF_CACHE = new Map()
function getLeafCardGeometry(detail = 1) {
  const key = detail > 0 ? 1 : 0
  const cached = LEAF_CACHE.get(key)
  if (cached) return cached
  const rows = key
    ? [[0, 0.04], [0.3, 0.5], [0.62, 0.44], [0.85, 0.22], [1, 0.02]]
    : [[0, 0.04], [0.45, 0.52], [0.85, 0.2], [1, 0.02]]
  const positions = []
  const indices = []
  for (const [y, w] of rows) {
    // Left edge, raised midrib, right edge.
    positions.push(-w * 0.5, y, 0)
    positions.push(0, y, w * 0.28)
    positions.push(w * 0.5, y, 0)
  }
  for (let r = 0; r < rows.length - 1; r++) {
    const a = r * 3
    const b = (r + 1) * 3
    indices.push(a, b, a + 1, a + 1, b, b + 1)
    indices.push(a + 1, b + 1, a + 2, a + 2, b + 1, b + 2)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  LEAF_CACHE.set(key, geo)
  return geo
}

function makeTaperedTube(curve, radiusAt, tubularSegments = 8, radialSegments = 7) {
  const positions = []
  const indices = []
  const tangent = new THREE.Vector3()
  const side = new THREE.Vector3()
  const up = new THREE.Vector3()
  const ref = new THREE.Vector3()
  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments
    const center = curve.getPointAt(t)
    const tan = curve.getTangentAt(t)
    tangent.copy(tan).normalize()
    if (Math.abs(tangent.y) > 0.92) ref.set(1, 0, 0)
    else ref.set(0, 1, 0)
    side.crossVectors(tangent, ref).normalize()
    up.crossVectors(side, tangent).normalize()
    const r = Math.max(0.0001, radiusAt(t))
    for (let j = 0; j < radialSegments; j++) {
      const a = (j / radialSegments) * TAU
      const cx = Math.cos(a) * r
      const cy = Math.sin(a) * r
      positions.push(
        center.x + side.x * cx + up.x * cy,
        center.y + side.y * cx + up.y * cy,
        center.z + side.z * cx + up.z * cy,
      )
    }
  }
  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * radialSegments + j
      const b = i * radialSegments + ((j + 1) % radialSegments)
      const c = (i + 1) * radialSegments + j
      const d = (i + 1) * radialSegments + ((j + 1) % radialSegments)
      indices.push(a, c, b, b, c, d)
    }
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function makeFrondGeometry({ length, width, reach, rise, droop, fold = 0.25, segments = 5 }) {
  const positions = []
  const indices = []
  for (let i = 0; i <= segments; i++) {
    const u = i / segments
    const x = reach * u
    const y = length * (rise * u - droop * Math.pow(u, 1.9))
    const w = Math.max(0.004, width * Math.pow(Math.max(0, Math.sin(Math.PI * usize(u))), 0.62))
    positions.push(x, y, -w, x, y + fold * w, 0, x, y, w)
  }
  for (let i = 0; i < segments; i++) {
    const a = i * 3
    const b = (i + 1) * 3
    indices.push(a, b, a + 1, a + 1, b, b + 1)
    indices.push(a + 1, b + 1, a + 2, a + 2, b + 1, b + 2)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
}

function usize(u) {
  return u <= 0 ? 0.04 : u >= 1 ? 0.96 : u
}

function makeStrandGeometry({ length, width, bend, fold = 0.18, segments = 4 }) {
  const positions = []
  const indices = []
  for (let i = 0; i <= segments; i++) {
    const u = i / segments
    const y = -length * u
    const x = bend * Math.pow(u, 1.4)
    const prof = Math.pow(Math.sin(Math.PI * clamp01(u * 0.86 + 0.08)), 0.7)
    const w = Math.max(0.006, width * (1 - 0.5 * u) * prof)
    positions.push(x, y, -w, x - fold * w, y, 0, x, y, w)
  }
  for (let i = 0; i < segments; i++) {
    const a = i * 3
    const b = (i + 1) * 3
    indices.push(a, b, a + 1, a + 1, b, b + 1)
    indices.push(a + 1, b + 1, a + 2, a + 2, b + 1, b + 2)
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  return geo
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

// ── Trunk, bark marks and roots ───────────────────────────────────────────
function buildTrunk(parts, ctx) {
  const { palette, params, H, g, isPalm, detail, rng, trunkTopY, baseR } = ctx
  const style = params.trunkStyle
  const leanAngle = rng() * TAU
  const leanAmt = H * (isPalm ? 0.045 : 0.018) * Math.max(0.2, params.lean) * (0.6 + 0.4 * rng())
  const topX = Math.cos(leanAngle) * leanAmt
  const topZ = Math.sin(leanAngle) * leanAmt
  const curveAmt = H * (isPalm ? 0.05 : 0.012) * params.trunkCurve * (rng() < 0.5 ? -1 : 1)
  const curveX = Math.cos(leanAngle + Math.PI / 2) * curveAmt
  const curveZ = Math.sin(leanAngle + Math.PI / 2) * curveAmt
  const top = new THREE.Vector3(topX, trunkTopY, topZ)
  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0),
    new THREE.Vector3(topX * 0.08 + curveX * 0.7, trunkTopY * 0.34, topZ * 0.08 + curveZ * 0.7),
    new THREE.Vector3(topX * 0.52 - curveX * 0.2, trunkTopY * 0.7, topZ * 0.52 - curveZ * 0.2),
    top,
  ])
  const rootVis = clamp01(params.rootVisibility ?? 0.5)
  const taperTarget = clamp(params.taper ?? 0.35, 0.2, 1)
  const radiusAt = (t) => {
    const tt = clamp01(t)
    let shape
    if (style === 'bottle') {
      shape = tt < 0.42
        ? lerp(0.82, 1.52, smooth01(tt / 0.42))
        : lerp(1.52, 0.34, Math.pow((tt - 0.42) / 0.58, 0.9))
    } else if (style === 'palm') {
      shape = 1.04 - 0.2 * tt
    } else if (style === 'yucca') {
      shape = 1.3 - 0.42 * tt
    } else if (style === 'buttress') {
      const flare = 1 + 0.95 * Math.pow(1 - clamp01(tt / 0.32), 2)
      shape = flare * lerp(1, 0.82, tt)
    } else {
      shape = lerp(1, taperTarget, Math.pow(tt, 0.9))
    }
    if (style !== 'palm' && tt < 0.16) {
      shape *= 1 + (0.22 + rootVis * 0.55) * Math.pow(1 - tt / 0.16, 2)
    }
    return Math.max(0.01, baseR * shape)
  }
  const trunkGeo = makeTaperedTube(curve, radiusAt, isPalm ? 12 : 8, detail > 0 ? 8 : 5)
  const barkShade = makeShadePainter(
    new THREE.Color(palette.trunk.base),
    new THREE.Color(palette.trunk.dark),
    new THREE.Color(palette.trunk.light),
    0.5,
  )
  const barkDark = new THREE.Color(palette.trunk.dark)
  const barkColor = new THREE.Color()
  addColoredPart(parts, trunkGeo, (px, py, pz, nx, ny, nz) => {
    barkColor.copy(barkShade(px, py, pz, nx, ny, nz))
    // Vertical bark streaks give the trunk grain and depth.
    const streak = 0.5 + 0.5 * Math.sin(px * 11 + pz * 9 + py * 2.2)
    barkColor.lerp(barkDark, streak * 0.22)
    return barkColor
  })

  // Birch / silver birch peeling bark:
  if (params.barkTexture === 'peeling' && g > 0.45) {
    const markColor = new THREE.Color('#3f3831')
    for (const t of [0.22, 0.4, 0.58, 0.76]) {
      const point = curve.getPointAt(t)
      const tangent = curve.getTangentAt(t).normalize()
      const r = radiusAt(t) * 1.04 + 0.004
      const band = new THREE.CylinderGeometry(r, r, 0.018 * H, 8, 1, true)
      const quat = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent)
      band.applyMatrix4(new THREE.Matrix4().compose(point, quat, new THREE.Vector3(1, 1, 1)))
      addColoredPart(parts, band, markColor)
    }
  }

  // Surface roots (not palms, palms have a root flare on the trunk):
  if (!isPalm && !params.conifer && g > 0.42 && rootVis > 0.2) {
    const rootCount = rootVis > 0.8 ? 6 : 4
    const rootBaseAngle = rng() * TAU
    for (let i = 0; i < rootCount; i++) {
      const angle = rootBaseAngle + (i / rootCount) * TAU + (rng() - 0.5) * 0.35
      const length = baseR * (1.7 + rootVis * 1.5) * (0.8 + rng() * 0.4)
      const start = new THREE.Vector3(
        Math.cos(angle) * baseR * 0.5,
        Math.max(0.06, baseR * 0.35),
        Math.sin(angle) * baseR * 0.5,
      )
      const end = new THREE.Vector3(Math.cos(angle) * length, 0.02, Math.sin(angle) * length)
      const mid = start.clone().lerp(end, 0.5)
      mid.y = start.y * 0.55
      const rootCurve = new THREE.CatmullRomCurve3([start, mid, end])
      const rootR = baseR * (0.36 + rootVis * 0.16)
      const rootGeo = makeTaperedTube(
        rootCurve,
        (t) => Math.max(0.008, lerp(rootR, 0.006, Math.pow(t, 0.8))),
        4,
        5,
      )
      addColoredPart(
        parts,
        rootGeo,
        makeShadePainter(
          new THREE.Color(palette.trunk.dark),
          new THREE.Color(palette.trunk.dark),
          new THREE.Color(palette.trunk.base),
          0.4,
        ),
      )
    }
  }

  return { curve, radiusAt, top, baseR }
}

// ── Broadleaf crown ───────────────────────────────────────────────────────
const FAMILY_LAYOUT = {
  round: { spreadX: 0.36, spreadZ: 0.36, spreadY: 0.55, clusterR: 0.29, sy: 0.92 },
  spreading: { spreadX: 0.4, spreadZ: 0.4, spreadY: 0.44, clusterR: 0.26, sy: 0.8 },
  column: { spreadX: 0.3, spreadZ: 0.3, spreadY: 0.58, clusterR: 0.38, sy: 1.05 },
  umbrella: { spreadX: 0.4, spreadZ: 0.4, spreadY: 0.38, clusterR: 0.25, sy: 0.62 },
  weeping: { spreadX: 0.35, spreadZ: 0.35, spreadY: 0.52, clusterR: 0.27, sy: 0.86 },
}

function generateSlots(family, count, rng) {
  const n = Math.max(3, count)
  const slots = []
  if (family === 'column') {
    for (let i = 0; i < n; i++) {
      const u = n > 1 ? i / (n - 1) : 0.5
      const angle = i * 2.399 + rng() * 0.8
      const rad = 0.2 + rng() * 0.14
      slots.push({
        x: Math.cos(angle) * rad,
        y: -0.44 + u * 0.88,
        z: Math.sin(angle) * rad,
        r: 0.92 + rng() * 0.2,
      })
    }
    return slots
  }
  slots.push({
    x: (rng() - 0.5) * 0.18,
    y: family === 'umbrella' ? 0.24 + rng() * 0.1 : 0.32 + rng() * 0.1,
    z: (rng() - 0.5) * 0.18,
    r: 1.02 + rng() * 0.12,
  })
  for (let i = 0; i < n - 1; i++) {
    const layer = i % 2
    const angle = (i / Math.max(1, n - 1)) * TAU + rng() * 0.5
    let radial
    let y
    if (family === 'spreading') {
      radial = layer === 0 ? 0.52 : 0.68
      y = layer === 0 ? 0.08 + rng() * 0.08 : -0.2 - rng() * 0.1
    } else if (family === 'umbrella') {
      radial = layer === 0 ? 0.45 : 0.7
      y = layer === 0 ? 0.2 + rng() * 0.08 : 0.02 - rng() * 0.08
    } else if (family === 'weeping') {
      radial = layer === 0 ? 0.52 : 0.58
      y = layer === 0 ? 0.06 + rng() * 0.08 : -0.24 - rng() * 0.08
    } else {
      radial = layer === 0 ? 0.5 + rng() * 0.08 : 0.44 + rng() * 0.08
      y = layer === 0 ? 0.06 + rng() * 0.08 : -0.26 - rng() * 0.08
    }
    slots.push({
      x: Math.cos(angle) * radial,
      y,
      z: Math.sin(angle) * radial,
      r: (layer === 0 ? 0.86 : 0.78) + rng() * 0.14,
    })
  }
  return slots
}

function buildBroadleaf(parts, ctx, trunk, crown) {
  const { palette: p, params, detail, withered, g, rngCrown, rngBranch, rngDetail, H } = ctx
  const { cx, cz, crownCenterY, crownW, crownH } = crown
  const family = FAMILY_LAYOUT[params.family] ? params.family : 'round'
  const layout = FAMILY_LAYOUT[family]
  const rawCount = params.clusterCount || 8
  const count = clamp(Math.round(rawCount * (0.6 + 0.4 * g) * (withered ? 0.65 : 1)), 3, 12)
  const slots = generateSlots(family, count, rngCrown)
  const clusterBase = crownW * layout.clusterR * (params.clusterSize ?? 1) * (withered ? 0.9 : 1)
  const xStretch = clamp(params.xStretch ?? 1, 0.85, 1.3)
  const yStretch = clamp(params.yStretch ?? 1, 0.78, 1.05)
  const clusters = []

  for (const slot of slots) {
    const sr = slot.r * (0.88 + rngCrown() * 0.24)
    const rx = clusterBase * sr * xStretch
    const ry = clusterBase * sr * layout.sy * yStretch
    const rz = clusterBase * sr * (0.9 + rngCrown() * 0.22)
    const x = cx + slot.x * crownW * layout.spreadX * (0.92 + rngCrown() * 0.16)
    const z = cz + slot.z * crownW * layout.spreadZ * (0.92 + rngCrown() * 0.16)
    const y = crownCenterY + slot.y * crownH * layout.spreadY
    const lit = 0.5 - slot.x * 0.24 + slot.y * 0.36 + slot.z * 0.15 + (rngCrown() - 0.5) * 0.24
    const baseColor = lit > 0.74
      ? p.foliage.light
      : lit > 0.55
        ? p.foliage.hl
        : lit > 0.36
          ? p.foliage.base
          : lit > 0.2
            ? p.foliage.dark
            : p.foliage.deep
    const blob = getBlobGeometry(detail).clone()
    placeGeometry(
      blob,
      [x, y, z],
      [(rngCrown() - 0.5) * 0.35, rngCrown() * TAU, (rngCrown() - 0.5) * 0.35],
      [rx, ry, rz],
    )
    const clusterPaint = makeShadePainter(
      new THREE.Color(baseColor),
      new THREE.Color(p.foliage.deep),
      new THREE.Color(p.foliage.light),
      0.42,
    )
    const deepTint = new THREE.Color(p.foliage.deep)
    const dappled = new THREE.Color()
    addColoredPart(parts, blob, (px, py, pz, nx, ny, nz) => {
      dappled.copy(clusterPaint(px, py, pz, nx, ny, nz))
      // Leafy speckle so each cluster reads as foliage, not a smooth ball.
      const speck = 0.5 + 0.5 * Math.sin(px * 6.7 + py * 4.9 + pz * 7.3)
      dappled.lerp(deepTint, speck * 0.2)
      return dappled
    })
    clusters.push({ x, y, z, rx, ry, rz })
  }

  // Leaf cards over each cluster break the round silhouette and add a leafy
  // edge, so the crown reads as foliage rather than smooth spheres.
  const leafCard = getLeafCardGeometry(detail)
  const leafCount = detail > 0 ? 6 : 2
  const upAxis = new THREE.Vector3(0, 1, 0)
  const leafDir = new THREE.Vector3()
  const leafTip = new THREE.Vector3()
  const leafQuat = new THREE.Quaternion()
  const leafRoll = new THREE.Quaternion()
  const leafPos = new THREE.Vector3()
  const leafScale = new THREE.Vector3()
  const leafMatrix = new THREE.Matrix4()
  for (const cl of clusters) {
    for (let t = 0; t < leafCount; t++) {
      const theta = Math.acos(1 - 2 * ((t + 0.5) / leafCount))
      const phi = t * 2.399963 + rngDetail() * 0.7
      leafDir.set(
        Math.sin(theta) * Math.cos(phi),
        Math.cos(theta),
        Math.sin(theta) * Math.sin(phi),
      )
      leafPos.set(
        cl.x + leafDir.x * cl.rx * 0.9,
        cl.y + leafDir.y * cl.ry * 0.88,
        cl.z + leafDir.z * cl.rz * 0.9,
      )
      // Point the leaf tip outward and a little down, then roll it.
      leafTip.set(leafDir.x, leafDir.y * 0.55 - 0.28, leafDir.z).normalize()
      leafQuat.setFromUnitVectors(upAxis, leafTip)
      leafRoll.setFromAxisAngle(upAxis, rngDetail() * TAU)
      leafQuat.multiply(leafRoll)
      const len = clamp(Math.max(cl.rx, cl.rz) * (0.95 + rngDetail() * 0.4), 0.16, 0.95)
      const w = len * (0.68 + rngDetail() * 0.22)
      leafScale.set(w, len, len)
      leafMatrix.compose(leafPos, leafQuat, leafScale)
      const leaf = leafCard.clone()
      leaf.applyMatrix4(leafMatrix)
      const tone = 0.5 + leafDir.y * 0.34 - leafDir.x * 0.18 + (rngDetail() - 0.5) * 0.35
      const leafBase = tone > 0.68
        ? p.foliage.light
        : tone > 0.52
          ? p.foliage.hl
          : tone > 0.36
            ? p.foliage.base
            : p.foliage.dark
      addColoredPart(
        parts,
        leaf,
        makeShadePainter(
          new THREE.Color(leafBase),
          new THREE.Color(p.foliage.deep),
          new THREE.Color(p.foliage.light),
          0.4,
        ),
      )
    }
  }

  // Branches from the upper trunk into the lower crown clusters:
  if (g >= 0.45 && (params.branchCount || 0) > 0) {
    const branchCount = clamp(Math.round(params.branchCount * (0.4 + 0.6 * g)), 1, 5)
    const targets = [...clusters].sort((a, b) => a.y - b.y)
    for (let i = 0; i < branchCount; i++) {
      const target = targets[i % targets.length]
      const t = clamp(0.92 - (i / Math.max(1, branchCount)) * 0.34 - rngBranch() * 0.05, 0.5, 0.96)
      const start = trunk.curve.getPointAt(t)
      const end = new THREE.Vector3(
        lerp(start.x, target.x, 0.78),
        lerp(start.y, target.y, 0.8),
        lerp(start.z, target.z, 0.78),
      )
      const mid = start.clone().lerp(end, 0.5)
      mid.y += 0.04 * H
      const branchCurve = new THREE.CatmullRomCurve3([start, mid, end])
      const r0 = trunk.radiusAt(t) * (0.42 + 0.08 * g) * (i === 0 ? 1 : 0.85)
      const branchGeo = makeTaperedTube(
        branchCurve,
        (u) => Math.max(0.008, lerp(r0, r0 * 0.22, Math.pow(u, 0.8))),
        5,
        detail > 0 ? 6 : 4,
      )
      addColoredPart(
        parts,
        branchGeo,
        makeShadePainter(
          new THREE.Color(i % 2 === 0 ? ctx.palette.trunk.base : ctx.palette.trunk.dark),
          new THREE.Color(ctx.palette.trunk.dark),
          new THREE.Color(ctx.palette.trunk.light),
          0.4,
        ),
      )
    }
  }

  // Weeping willow strands:
  if (family === 'weeping' || params.form === 'willow') {
    const strandCount = clamp(
      Math.round((params.strands || 12) * (0.5 + 0.5 * g) * (withered ? 0.7 : 1)),
      5,
      16,
    )
    for (let i = 0; i < strandCount; i++) {
      const angle = (i / strandCount) * TAU + (rngDetail() - 0.5) * 0.35
      const radial = crownW * (0.32 + rngDetail() * 0.16)
      const x = cx + Math.cos(angle) * radial
      const z = cz + Math.sin(angle) * radial
      const startY = crownCenterY + (rngDetail() - 0.25) * crownH * 0.45
      let length = crownH * (0.62 + rngDetail() * 0.55) + ((params.strandDrop || 0) / 26) * H * 0.2
      length = Math.min(length, Math.max(0.2, startY - 0.12))
      const width = Math.max(0.09, H * (0.055 + rngDetail() * 0.02))
      const strandGeo = makeStrandGeometry({
        length,
        width,
        bend: (rngDetail() - 0.35) * width * 2.4,
        fold: 0.2,
        segments: 4,
      })
      placeGeometry(strandGeo, [x, startY, z], [0, -angle, 0])
      const lit = 0.5 - Math.cos(angle) * 0.22 + (rngDetail() - 0.5) * 0.25
      const baseColor = lit > 0.6 ? p.foliage.hl : lit > 0.4 ? p.foliage.base : p.foliage.dark
      addColoredPart(
        parts,
        strandGeo,
        makeShadePainter(
          new THREE.Color(baseColor),
          new THREE.Color(p.foliage.deep),
          new THREE.Color(p.foliage.light),
          0.4,
        ),
      )
    }
  }

  // Banyan / peepal aerial roots:
  if (!withered && (params.aerialRoots || 0) > 0 && g >= 0.55) {
    const rootCount = clamp(Math.round(params.aerialRoots * g), 2, 6)
    for (let i = 0; i < rootCount; i++) {
      const cl = clusters[(i * 2 + 1) % clusters.length]
      const start = new THREE.Vector3(
        cl.x + (rngDetail() - 0.5) * cl.rx * 0.4,
        cl.y - cl.ry * 0.45,
        cl.z + (rngDetail() - 0.5) * cl.rz * 0.4,
      )
      if (start.y < 0.5) continue
      const end = new THREE.Vector3(
        start.x * 0.85 + (rngDetail() - 0.5) * 0.2,
        0.02,
        start.z * 0.85 + (rngDetail() - 0.5) * 0.2,
      )
      const mid = start.clone().lerp(end, 0.5)
      mid.x += (rngDetail() - 0.5) * 0.15
      const rootCurve = new THREE.CatmullRomCurve3([start, mid, end])
      const thin = Math.max(0.014, H * 0.008 * (0.8 + rngDetail() * 0.4))
      const aerGeo = makeTaperedTube(
        rootCurve,
        (u) => lerp(thin * 0.65, thin * 1.15, u),
        5,
        5,
      )
      addColoredPart(
        parts,
        aerGeo,
        makeShadePainter(
          new THREE.Color(ctx.palette.trunk.base),
          new THREE.Color(ctx.palette.trunk.dark),
          new THREE.Color(ctx.palette.trunk.light),
          0.4,
        ),
      )
    }
  }

  // Blossoms and fruit on the crown surface:
  if (!withered && g >= 0.5) {
    if (params.flowerColor) {
      const flowerCount = Math.max(2, Math.round(5 * g))
      for (let i = 0; i < flowerCount; i++) {
        const cl = clusters[(i * 3 + 1) % clusters.length]
        const theta = rngDetail() * Math.PI
        const phi = rngDetail() * TAU
        const dir = new THREE.Vector3(
          Math.sin(theta) * Math.cos(phi),
          Math.cos(theta) * 0.9 + 0.1,
          Math.sin(theta) * Math.sin(phi),
        ).normalize()
        const px = cl.x + dir.x * cl.rx * 0.98
        const py = cl.y + dir.y * cl.ry * 0.98
        const pz = cl.z + dir.z * cl.rz * 0.98
        const r = Math.max(0.045, H * 0.024 * (0.8 + g * 0.3))
        const flower = new THREE.SphereGeometry(1, 6, 4)
        placeGeometry(flower, [px, py, pz], [0, 0, 0], [r, r * 0.62, r])
        addColoredPart(parts, flower, new THREE.Color(params.flowerColor))
        const centre = new THREE.SphereGeometry(1, 5, 3)
        placeGeometry(
          centre,
          [px + dir.x * r * 0.28, py + dir.y * r * 0.2, pz + dir.z * r * 0.28],
          [0, 0, 0],
          [r * 0.36, r * 0.3, r * 0.36],
        )
        addColoredPart(parts, centre, new THREE.Color('#f6d55c'))
      }
    }
    if (params.fruitColor) {
      const fruitCount = Math.max(2, Math.round(4 * g))
      for (let i = 0; i < fruitCount; i++) {
        const cl = clusters[(i * 2 + 2) % clusters.length]
        const theta = 0.55 + rngDetail() * 0.9
        const phi = rngDetail() * TAU
        const dir = new THREE.Vector3(
          Math.sin(theta) * Math.cos(phi),
          Math.cos(theta),
          Math.sin(theta) * Math.sin(phi),
        ).normalize()
        const r = Math.max(0.04, H * 0.022 * (0.85 + rngDetail() * 0.25))
        const fruit = new THREE.SphereGeometry(1, 6, 4)
        placeGeometry(
          fruit,
          [cl.x + dir.x * cl.rx * 0.96, cl.y + dir.y * cl.ry * 0.96, cl.z + dir.z * cl.rz * 0.96],
          [0, 0, 0],
          [r, r, r],
        )
        addColoredPart(parts, fruit, new THREE.Color(params.fruitColor))
      }
    }
  }
}

// ── Conifers ──────────────────────────────────────────────────────────────
// One conifer tier: a star-shaped skirt of drooping boughs with notches
// between the tips, plus a short upper cone. Looks like layered needles
// instead of a thread cone.
function makeConiferTierGeometry(radius, height, radialSegments, droop, rng, phase = 0) {
  const rows = []
  for (let ri = 0; ri < 2; ri++) {
    const baseR = radius * (ri === 0 ? 1 : 0.52)
    const y = height * (ri === 0 ? 0 : 0.56)
    const droopAmt = baseR * (0.2 + droop * 0.5) * (ri === 0 ? 1 : 0.6)
    const row = []
    for (let j = 0; j < radialSegments; j++) {
      const a = phase + (j / radialSegments) * TAU
      const tip = j % 2 === 0
      const wob = 0.88 + rng() * 0.24
      const r = baseR * (tip ? 1 : 0.62) * wob
      const yy = y + (tip
        ? -droopAmt * (0.55 + rng() * 0.75)
        : droopAmt * (0.3 + rng() * 0.25))
      row.push(new THREE.Vector3(Math.cos(a) * r, yy, Math.sin(a) * r))
    }
    rows.push(row)
  }
  const apex = new THREE.Vector3(0, height, 0)
  const positions = []
  const pushV = (v) => positions.push(v.x, v.y, v.z)
  for (let j = 0; j < radialSegments; j++) {
    const k = (j + 1) % radialSegments
    pushV(rows[0][j]); pushV(rows[1][j]); pushV(rows[0][k])
    pushV(rows[0][k]); pushV(rows[1][j]); pushV(rows[1][k])
    pushV(rows[1][j]); pushV(apex); pushV(rows[1][k])
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.computeVertexNormals()
  return geo
}

function buildConifer(parts, ctx, trunk, crown) {
  const { palette: p, params, detail, g, withered, rngCrown } = ctx
  const { cx, cz, crownW, bottomY } = crown
  const tiers = clamp(Math.round((params.tiers || 5) * (0.55 + 0.45 * g) * (withered ? 0.7 : 1)), 3, 8)
  const span = Math.max(0.4 * ctx.H, ctx.H - bottomY)
  const maxRadius = crownW * 0.5
  const radialSegments = detail > 0 ? 12 : 8
  for (let k = 0; k < tiers; k++) {
    const u = tiers > 1 ? k / (tiers - 1) : 0
    const radius = maxRadius * (1 - u * 0.78) * (0.9 + rngCrown() * 0.16) + 0.02
    const tierH = span * (1.36 / tiers) * (0.94 + rngCrown() * 0.12)
    const yBase = bottomY + span * 0.8 * (k / tiers) + rngCrown() * 0.03 * span
    const geo = makeConiferTierGeometry(
      radius,
      tierH,
      radialSegments,
      params.tierDroop ?? 0.3,
      rngCrown,
      rngCrown() * TAU,
    )
    placeGeometry(
      geo,
      [
        cx * 0.3 * u + (rngCrown() - 0.5) * 0.05 * radius,
        yBase,
        cz * 0.3 * u + (rngCrown() - 0.5) * 0.05 * radius,
      ],
      [0, 0, 0],
    )
    const baseColor = u < 0.22
      ? p.foliage.dark
      : u < 0.52
        ? p.foliage.base
        : u < 0.8
          ? p.foliage.hl
          : p.foliage.light
    addColoredPart(
      parts,
      geo,
      makeShadePainter(
        new THREE.Color(baseColor),
        new THREE.Color(p.foliage.deep),
        new THREE.Color(p.foliage.light),
        0.44,
      ),
    )
  }
  const spire = makeConiferTierGeometry(
    Math.max(0.045, maxRadius * 0.22),
    span * 0.24,
    radialSegments,
    0.24,
    rngCrown,
    rngCrown() * TAU,
  )
  placeGeometry(spire, [cx * 0.3, ctx.H - span * 0.22, cz * 0.3], [0, 0, 0])
  addColoredPart(
    parts,
    spire,
    makeShadePainter(
      new THREE.Color(p.foliage.hl),
      new THREE.Color(p.foliage.dark),
      new THREE.Color(p.foliage.light),
      0.45,
    ),
  )
  void trunk
}

// ── Palms and yucca ───────────────────────────────────────────────────────
function buildPalm(parts, ctx, trunk, crownW) {
  const { palette: p, params, detail, g, withered, rngCrown, rngDetail, H, vis } = ctx
  const isYucca = params.trunkStyle === 'yucca'
  const top = trunk.top
  const coreR = Math.max(trunk.baseR * 0.9, H * 0.035)
  const core = getBlobGeometry(detail).clone()
  placeGeometry(core, [top.x, top.y + coreR * 0.3, top.z], [0, 0, 0], [coreR, coreR * 0.85, coreR])
  addColoredPart(
    parts,
    core,
    makeShadePainter(
      new THREE.Color(p.foliage.deep),
      new THREE.Color(p.foliage.deep),
      new THREE.Color(p.foliage.base),
      0.35,
    ),
  )
  const frondCount = clamp(
    Math.round((params.fronds || 9) * (0.55 + 0.45 * g) * (withered ? 0.68 : 1)),
    4,
    13,
  )
  for (let i = 0; i < frondCount; i++) {
    const angle = (i / frondCount) * TAU + (rngCrown() - 0.5) * 0.45
    const elev = isYucca ? lerp(0.55, 1.15, rngCrown()) : lerp(0.22, 0.82, rngCrown())
    const length = crownW * (isYucca ? 0.46 : 0.6) * (0.82 + rngCrown() * 0.36)
    const width = length * (isYucca ? 0.12 : 0.24)
    const reach = length * Math.cos(elev * 0.7)
    const rise = Math.sin(elev) * 0.95
    const droop = isYucca ? 0.22 : 0.52 + rngCrown() * 0.26
    const frondGeo = makeFrondGeometry({
      length,
      width,
      reach,
      rise,
      droop,
      fold: isYucca ? 0.35 : 0.24,
      segments: detail > 0 ? 5 : 4,
    })
    placeGeometry(frondGeo, [top.x, top.y + 0.02 * H, top.z], [0, angle, 0])
    const lit = 0.5 + Math.sin(elev) * 0.25 - Math.sin(angle) * 0.12 + (rngDetail() - 0.5) * 0.3
    const baseColor = lit > 0.72
      ? p.foliage.light
      : lit > 0.55
        ? p.foliage.hl
        : lit > 0.35
          ? p.foliage.base
          : p.foliage.dark
    addColoredPart(
      parts,
      frondGeo,
      makeShadePainter(
        new THREE.Color(baseColor),
        new THREE.Color(p.foliage.deep),
        new THREE.Color(p.foliage.light),
        0.42,
      ),
    )
  }
  if (!withered && (params.fruitColor || ['coconut', 'palm-date'].includes(vis.id))) {
    const fruitColor = new THREE.Color(params.fruitColor || '#7a5632')
    const r = Math.max(0.04, H * 0.03)
    for (let i = 0; i < 3; i++) {
      const angle = (i / 3) * TAU + 0.5
      const fr = new THREE.SphereGeometry(1, 6, 4)
      placeGeometry(
        fr,
        [top.x + Math.cos(angle) * r * 1.6, top.y - r * 0.9 + r * 0.2 * i, top.z + Math.sin(angle) * r * 1.6],
        [0, 0, 0],
        [r, r * 1.05, r],
      )
      addColoredPart(parts, fr, fruitColor)
    }
  }
}

// ── Public API ────────────────────────────────────────────────────────────
export function buildTreeMesh({
  species = 'oak',
  stage = 'mature',
  withered = false,
  seed,
  detail = 1,
} = {}) {
  const vis = speciesVisual(species, { withered: !!withered })
  const params = vis.detail.params
  const palette = resolvePalette(vis)
  const stageInfo = resolveStage(stage)
  const g = Math.max(0.2, stageInfo.growth || 0.5)
  const stageDef = TREE_STAGE_3D[stage] || { h: Math.max(0.45, 3.0 * g), r: 0.55 + g * 0.9 }
  const H = stageDef.h * (0.9 + 0.1 * params.heightScale)
  const style = params.trunkStyle
  const isPalm = params.family === 'fan' || style === 'palm'
  const isYucca = style === 'yucca'
  const isConifer = !!params.conifer
  const rngKey = `${vis.id}|${stageInfo.stage}|${withered ? 'w' : 'l'}|${seed ?? 'base'}`
  const rngTrunk = makeRng(`${rngKey}|trunk`)
  const rngCrown = makeRng(`${rngKey}|crown`)
  const rngBranch = makeRng(`${rngKey}|branch`)
  const rngDetail = makeRng(`${rngKey}|detail`)

  const crownW = H * (params.crownW / 100) * (0.78 + 0.22 * g) * (withered ? 0.86 : 1)
  const crownAspect = params.crownH / Math.max(12, params.crownW)
  const crownH = Math.min(H * 0.66, Math.max(crownW * 0.35, crownW * crownAspect * 1.1))
  let trunkTopY
  if (isConifer) trunkTopY = H * 0.7
  else if (isPalm) trunkTopY = H * (isYucca ? 0.42 : 0.74)
  else trunkTopY = H - crownH * 0.66
  const baseR = (params.trunkW / 200) * H * 1.55 * (0.62 + 0.38 * g)
  const parts = []
  const ctx = {
    vis,
    palette,
    params,
    H,
    g,
    detail,
    withered: !!withered,
    isPalm,
    rngTrunk,
    rngCrown,
    rngBranch,
    rngDetail,
  }

  const trunk = buildTrunk(parts, {
    palette,
    params,
    H,
    g,
    isPalm,
    detail,
    rng: rngTrunk,
    trunkTopY,
    baseR,
  })
  const crownCenterY = H - crownH * 0.5
  const crown = {
    cx: trunk.top.x,
    cz: trunk.top.z,
    crownCenterY,
    crownW,
    crownH,
    bottomY: crownCenterY - crownH * 0.5,
  }

  if (isConifer) buildConifer(parts, ctx, trunk, crown)
  else if (isPalm) buildPalm(parts, ctx, trunk, crownW)
  else buildBroadleaf(parts, ctx, trunk, crown)

  const merged = mergeColoredParts(parts)
  if (!merged) return null
  merged.computeBoundingBox()
  merged.computeBoundingSphere()
  return { geometry: merged, height: H, radius: stageDef.r, crownW }
}

export default buildTreeMesh
