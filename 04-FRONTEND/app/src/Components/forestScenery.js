/**
 * forestScenery — procedural 3D surroundings + terrain data for the forest.
 * Pure geometry builders (no React, no DOM) so they can be memoised and tested.
 */
import * as THREE from 'three'
import {
  addColoredPart,
  buildTreeMesh,
  getBlobGeometry,
  makeShadePainter,
  mergeColoredParts,
  placeGeometry,
} from './treeMesh.js'

const TAU = Math.PI * 2
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const clamp01 = (v) => clamp(v, 0, 1)
const smoothstep = (a, b, x) => {
  const t = clamp01((x - a) / (b - a || 1))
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
const makeRng = (text) => mulberry32(hashString(text))

export const POND = Object.freeze({ x: -6.6, z: 3.2, rx: 2.45, rz: 2.0, waterY: -0.125 })
export const SUN_POSITION = Object.freeze([-44, 9, -46])

export function pondNorm(x, z) {
  const dx = (x - POND.x) / POND.rx
  const dz = (z - POND.z) / POND.rz
  return Math.hypot(dx, dz)
}

/** Height of the terrain at world (x, z). Flat under the tree grid, rolling outside, dip at the pond. */
export function terrainHeight(x, z) {
  const r = Math.hypot(x, z)
  const blend = smoothstep(5.4, 11.5, r)
  const pd = pondNorm(x, z)
  const pondNear = 1 - smoothstep(1.15, 2.0, pd)
  const rolling = Math.sin(x * 0.21 + 0.4) * Math.cos(z * 0.19 - 0.3) * 0.75
    + Math.sin(x * 0.085 + z * 0.11) * 1.05
    + Math.sin((x - z) * 0.31 + 1.1) * 0.22
  const rim = smoothstep(16, 34, r) * 1.9
  const hills = blend * (rolling + rim) * (1 - pondNear)
  const dip = 0.42 * (1 - smoothstep(0.55, 1.5, pd))
  return hills - dip
}

// ── Sky ───────────────────────────────────────────────────────────────────
export function createSkyGeometry() {
  const radius = 86
  const geo = new THREE.SphereGeometry(radius, 24, 16)
  const pos = geo.getAttribute('position')
  const colors = new Float32Array(pos.count * 3)
  const top = new THREE.Color('#3f8fd6')
  const mid = new THREE.Color('#8ccbea')
  const horizon = new THREE.Color('#e8f3e2')
  const warm = new THREE.Color('#ffe9b8')
  const col = new THREE.Color()
  const sunDir = new THREE.Vector3(...SUN_POSITION).normalize()
  const dir = new THREE.Vector3()
  for (let i = 0; i < pos.count; i++) {
    dir.set(pos.getX(i), pos.getY(i), pos.getZ(i)).normalize()
    const t = clamp01((dir.y + 0.06) / 0.9)
    col.copy(horizon)
      .lerp(mid, smoothstep(0, 0.42, t))
      .lerp(top, smoothstep(0.36, 1, t))
    // Soft warm glow in the sky around the low sun.
    const glow = Math.pow(clamp01(dir.dot(sunDir)), 6) * (1 - smoothstep(0.1, 0.72, t))
    col.lerp(warm, glow * 0.65)
    colors[i * 3] = col.r
    colors[i * 3 + 1] = col.g
    colors[i * 3 + 2] = col.b
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  return geo
}

// ── Terrain ───────────────────────────────────────────────────────────────
const GRASS_BASE = new THREE.Color('#4d8f55')
const GRASS_LIGHT = new THREE.Color('#78b367')
const GRASS_DRY = new THREE.Color('#8ea35f')
const GRASS_DARK = new THREE.Color('#3a7449')
const SAND = new THREE.Color('#bda77a')
const SAND_WET = new THREE.Color('#7d6e52')
const PATH_DIRT = new THREE.Color('#a8926a')

// Stepping-stone route from the clearing edge to the pond.
const STEPPING_PATH = [
  [5.8, 9.7], [4.0, 8.0], [2.4, 6.6], [0.7, 5.9], [-1.0, 5.3], [-2.5, 4.7], [-3.6, 4.0],
]
function pathDistance(x, z) {
  let best = Infinity
  for (let i = 0; i < STEPPING_PATH.length - 1; i++) {
    const [ax, az] = STEPPING_PATH[i]
    const [bx, bz] = STEPPING_PATH[i + 1]
    const dx = bx - ax
    const dz = bz - az
    const t = clamp01(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))
    best = Math.min(best, Math.hypot(x - (ax + dx * t), z - (az + dz * t)))
  }
  return best
}

export function buildTerrainGeometry(segments = 84) {
  const size = 74
  const geo = new THREE.PlaneGeometry(size, size, segments, segments)
  geo.rotateX(-Math.PI / 2)
  const pos = geo.getAttribute('position')
  const colors = new Float32Array(pos.count * 3)
  const col = new THREE.Color()
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    const h = terrainHeight(x, z)
    pos.setY(i, h)
    const pd = pondNorm(x, z)
    const noise = 0.5
      + 0.34 * Math.sin(x * 0.33 + Math.sin(z * 0.21) * 1.7)
      + 0.16 * Math.sin(z * 0.47 - x * 0.12)
    const n = clamp01(noise)
    col.copy(GRASS_BASE).lerp(GRASS_LIGHT, n * 0.8)
    if (h > 0.6) col.lerp(GRASS_DRY, clamp01((h - 0.6) / 2.5) * 0.28)
    if (h < -0.05) col.lerp(GRASS_DARK, clamp01(-h / 0.5) * 0.5)
    if (pd < 1.04) {
      col.lerp(SAND_WET, 0.82)
    } else if (pd < 1.45) {
      const shore = 1 - smoothstep(1.04, 1.45, pd)
      col.lerp(SAND, shore * 0.85)
    }
    // Worn dirt path under the stepping stones.
    const pdist = pathDistance(x, z)
    if (pdist < 0.95) {
      col.lerp(PATH_DIRT, (1 - smoothstep(0.1, 0.95, pdist)) * 0.62)
    }
    colors[i * 3] = col.r
    colors[i * 3 + 1] = col.g
    colors[i * 3 + 2] = col.b
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  geo.computeVertexNormals()
  return geo
}

// ── Landforms: distant hills + mountains ──────────────────────────────────
const HILL_PALETTES = [
  ['#487a66', '#7aa896'],
  ['#4f846f', '#84b09f'],
  ['#447565', '#72a392'],
]
const HILL_BASE_Y = -0.6

function generateHills(rng, hillCount) {
  const hills = []
  for (let i = 0; i < hillCount; i++) {
    const angle = (i / hillCount) * TAU + (rng() - 0.5) * 0.4
    const radius = 24 + rng() * 9
    const x = Math.cos(angle) * radius
    const z = Math.sin(angle) * radius
    const w = 7 + rng() * 6
    const h = 4.2 + rng() * 4.8
    const d = 6 + rng() * 5
    const rotation = rng() * TAU
    const pal = HILL_PALETTES[i % HILL_PALETTES.length]
    hills.push({ x, z, w, h, d, rotation, pal })
  }
  return hills
}

const HILL_CACHE = new Map()

/** Deterministic hill descriptors shared by the scenery mesh and camera bounds. */
export function getLandformHills(quality = 'high') {
  const hillCount = quality === 'low' ? 8 : 11
  if (!HILL_CACHE.has(hillCount)) {
    const rng = makeRng('timberloop-landforms-v2')
    HILL_CACHE.set(hillCount, generateHills(rng, hillCount))
  }
  return HILL_CACHE.get(hillCount)
}

/**
 * Highest solid scenery surface (terrain or a distant hill dome) at world
 * (x, z). Used to keep the orbit camera above the ground and hills.
 */
export function sceneryHeightAt(x, z, quality = 'high') {
  let height = terrainHeight(x, z)
  for (const hill of getLandformHills(quality)) {
    const dx = x - hill.x
    const dz = z - hill.z
    const cos = Math.cos(hill.rotation)
    const sin = Math.sin(hill.rotation)
    const lx = (dx * cos - dz * sin) / hill.w
    const lz = (dx * sin + dz * cos) / hill.d
    const r2 = lx * lx + lz * lz
    if (r2 < 1) {
      height = Math.max(height, HILL_BASE_Y + hill.h * Math.sqrt(1 - r2))
    }
  }
  return height
}

const MOUNTAIN_BASE_Y = -0.8
const MOUNTAIN_SUN = new THREE.Vector3(-0.5, 0.62, 0.6).normalize()
const MOUNTAIN_BASE = new THREE.Color('#547b8d')
const MOUNTAIN_MID = new THREE.Color('#7fa3ad')
const MOUNTAIN_HIGH = new THREE.Color('#b8ced2')
const MOUNTAIN_SNOW = new THREE.Color('#f1f6f7')
const MOUNTAIN_SHADOW = new THREE.Color('#3c5967')
const MOUNTAIN_LIT = new THREE.Color('#eaf2f3')

/**
 * One ridged mountain peak. Rings shrink toward an off-centre apex with a
 * ridged radial profile, so the result has shoulders, gullies and a jagged
 * profile instead of a plain cone. Flat face normals give crisp light/ shade.
 */
function addMountainPart(parts, { x, z, height, rBase, rng, detail, rotation }) {
  const seg = detail ? 12 : 7
  const ringT = detail ? [0, 0.18, 0.38, 0.58, 0.78] : [0, 0.3, 0.62]
  const phase = rng() * TAU
  const ridges = 2 + Math.floor(rng() * 3)
  const apexX = (rng() - 0.5) * rBase * 0.5
  const apexZ = (rng() - 0.5) * rBase * 0.5
  const ridgeNoise = []
  for (let j = 0; j < seg; j++) {
    const a = (j / seg) * TAU + rotation
    ridgeNoise.push(
      1
      + 0.18 * Math.cos(a * ridges + phase)
      + 0.1 * Math.sin(a * 3 + phase * 1.7)
      + (rng() - 0.5) * 0.08,
    )
  }
  const rows = []
  for (let ri = 0; ri < ringT.length; ri++) {
    const t = ringT[ri]
    const rScale = rBase * Math.pow(1 - t, 1.16)
    const shift = t * t
    const row = []
    for (let j = 0; j < seg; j++) {
      const a = (j / seg) * TAU + rotation
      const r = rScale * ridgeNoise[j]
      row.push(new THREE.Vector3(
        x + apexX * shift + Math.cos(a) * r,
        MOUNTAIN_BASE_Y + height * t + (ri > 0 ? (rng() - 0.5) * height * 0.05 : 0),
        z + apexZ * shift + Math.sin(a) * r,
      ))
    }
    rows.push(row)
  }
  const apex = new THREE.Vector3(x + apexX, MOUNTAIN_BASE_Y + height, z + apexZ)
  const positions = []
  const pushV = (v) => positions.push(v.x, v.y, v.z)
  for (let ri = 0; ri < rows.length - 1; ri++) {
    const a = rows[ri]
    const b = rows[ri + 1]
    for (let j = 0; j < seg; j++) {
      const k = (j + 1) % seg
      pushV(a[j]); pushV(b[j]); pushV(a[k])
      pushV(a[k]); pushV(b[j]); pushV(b[k])
    }
  }
  const topRow = rows[rows.length - 1]
  for (let j = 0; j < seg; j++) {
    const k = (j + 1) % seg
    pushV(topRow[j]); pushV(apex); pushV(topRow[k])
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  geo.computeVertexNormals()
  const col = new THREE.Color()
  addColoredPart(parts, geo, (px, py, pz, nx, ny, nz) => {
    const t = clamp01((py - MOUNTAIN_BASE_Y) / height)
    const a = Math.atan2(pz - z, px - x)
    const snowWobble = 0.06 * Math.sin(a * 5 + phase * 2) + 0.03 * Math.sin(a * 9 + phase)
    col.copy(MOUNTAIN_BASE)
      .lerp(MOUNTAIN_MID, smoothstep(0, 0.55, t))
      .lerp(MOUNTAIN_HIGH, smoothstep(0.45, 0.85, t))
    const snow = smoothstep(0.56, 0.72, t + snowWobble)
    col.lerp(MOUNTAIN_SNOW, snow * 0.92)
    const dot = clamp(nx * MOUNTAIN_SUN.x + ny * MOUNTAIN_SUN.y + nz * MOUNTAIN_SUN.z, -1, 1)
    if (dot < 0) col.lerp(MOUNTAIN_SHADOW, Math.min(1, -dot) * (0.26 + snow * 0.24))
    else col.lerp(MOUNTAIN_LIT, Math.min(1, dot) * (0.14 + snow * 0.2))
    return col
  })
}

export function buildLandformsGeometry(quality = 'high') {
  const parts = []
  const rng = makeRng('timberloop-landforms-v2')
  const hillCount = quality === 'low' ? 8 : 11
  const hills = generateHills(rng, hillCount)
  const dome = new THREE.SphereGeometry(1, 12, 6, 0, TAU, 0, Math.PI / 2)
  const hillShadow = new THREE.Color('#315f58')
  const hillLit = new THREE.Color('#a9cbb8')
  for (const hill of hills) {
    const { x, z, w, h, d, rotation, pal } = hill
    const base = new THREE.Color(pal[0])
    const top = new THREE.Color(pal[1])
    const geo = dome.clone()
    placeGeometry(geo, [x, HILL_BASE_Y, z], [0, rotation, 0], [w, h, d])
    const scratch = new THREE.Color()
    addColoredPart(parts, geo, (px, py, pz, nx, ny, nz) => {
      const t = clamp01((py - HILL_BASE_Y) / h)
      scratch.copy(base).lerp(top, t * 0.9)
      const dot = clamp(nx * MOUNTAIN_SUN.x + ny * MOUNTAIN_SUN.y + nz * MOUNTAIN_SUN.z, -1, 1)
      if (dot < 0) scratch.lerp(hillShadow, -dot * 0.3)
      else scratch.lerp(hillLit, dot * 0.2)
      scratch.multiplyScalar(0.95 + 0.07 * Math.sin(px * 0.8 + pz * 0.6 + py * 0.5))
      return scratch
    })
  }
  dome.dispose()

  // Mountains sit well beyond the forest ring. Each has a main peak and a
  // lower shoulder peak that is offset along the ring so it never moves inward.
  const mountainCount = quality === 'low' ? 4 : 6
  const mountainRng = makeRng('timberloop-mountains-v3')
  const detail = quality !== 'low'
  for (let i = 0; i < mountainCount; i++) {
    const angle = (i / mountainCount) * TAU + 0.35 + (mountainRng() - 0.5) * 0.3
    const radius = 44 + mountainRng() * 9
    const x = Math.cos(angle) * radius
    const z = Math.sin(angle) * radius
    const height = 14 + mountainRng() * 10
    const rBase = 8.5 + mountainRng() * 4.5
    addMountainPart(parts, {
      x,
      z,
      height,
      rBase,
      rng: mountainRng,
      detail,
      rotation: mountainRng() * TAU,
    })
    const shoulderAngle = angle + Math.PI / 2 + (mountainRng() - 0.5) * 1.2
    const shoulderDist = rBase * (0.5 + mountainRng() * 0.3)
    addMountainPart(parts, {
      x: x + Math.cos(shoulderAngle) * shoulderDist,
      z: z + Math.sin(shoulderAngle) * shoulderDist,
      height: height * (0.55 + mountainRng() * 0.22),
      rBase: rBase * (0.52 + mountainRng() * 0.2),
      rng: mountainRng,
      detail,
      rotation: mountainRng() * TAU,
    })
  }
  return mergeColoredParts(parts)
}

// ── Props: rocks, bushes, stepping stones, lily pads, reeds heads ─────────
export function buildPropsGeometry(quality = 'high') {
  const parts = []
  const rng = makeRng('timberloop-props-v2')
  const low = quality === 'low'
  const med = quality === 'medium'
  const sun = new THREE.Vector3(-0.5, 0.62, 0.6).normalize()

  // Boulders and rocks around the clearing and pond.
  const rockGeo = new THREE.DodecahedronGeometry(1, 0)
  const rockColors = ['#8a8f88', '#7a807b', '#999b92', '#6f7674'].map((c) => new THREE.Color(c))
  const rockRock = (x, z, sx, sy, sz) => {
    const base = rockColors[Math.floor(rng() * rockColors.length) % rockColors.length]
    const geo = rockGeo.clone()
    placeGeometry(
      geo,
      [x, terrainHeight(x, z) + sy * 0.28, z],
      [(rng() - 0.5) * 0.3, rng() * TAU, (rng() - 0.5) * 0.3],
      [sx, sy, sz],
    )
    const dark = new THREE.Color('#5f6460')
    const light = new THREE.Color('#c1c2b8')
    const scratch = new THREE.Color()
    addColoredPart(parts, geo, (px, py, pz, nx, ny, nz) => {
      const dot = clamp(nx * sun.x + ny * sun.y + nz * sun.z, -1, 1)
      scratch.copy(base)
      if (dot < 0) scratch.lerp(dark, -dot * 0.35)
      else scratch.lerp(light, dot * 0.35)
      return scratch
    })
  }
  const rockCount = low ? 8 : med ? 12 : 15
  for (let i = 0; i < rockCount; i++) {
    const angle = rng() * TAU
    const radius = 5.8 + rng() * 10
    const x = Math.cos(angle) * radius
    const z = Math.sin(angle) * radius
    if (pondNorm(x, z) < 1.5) continue
    const big = i % 5 === 4
    const s = big ? 0.95 + rng() * 0.35 : 0.28 + rng() * 0.4
    rockRock(x, z, s * (1 + rng() * 0.5), s * (0.55 + rng() * 0.4), s * (0.9 + rng() * 0.5))
  }
  for (const [a, s] of [[0.4, 0.45], [2.1, 0.32], [4.4, 0.5]]) {
    const x = POND.x + Math.cos(a) * POND.rx * 1.12
    const z = POND.z + Math.sin(a) * POND.rz * 1.12
    rockRock(x, z, s, s * 0.7, s * 1.15)
  }
  rockGeo.dispose()

  // Stepping stones from the meadow edge to the pond.
  const pathCurve = new THREE.CatmullRomCurve3(
    STEPPING_PATH.map(([px, pz]) => new THREE.Vector3(px, 0, pz)),
  )
  const stoneCount = low ? 8 : med ? 11 : 13
  const stoneColors = [new THREE.Color('#b8ab93'), new THREE.Color('#a89c86'), new THREE.Color('#c0b49e')]
  for (let i = 0; i < stoneCount; i++) {
    const p = pathCurve.getPointAt((i + 0.5) / stoneCount)
    const sx = 0.3 + rng() * 0.16
    const sz = 0.24 + rng() * 0.12
    const sy = 0.06 + rng() * 0.025
    const geo = new THREE.CylinderGeometry(0.95, 1.06, 1, 7, 1)
    placeGeometry(
      geo,
      [p.x + (rng() - 0.5) * 0.2, terrainHeight(p.x, p.z) + 0.03, p.z + (rng() - 0.5) * 0.2],
      [(rng() - 0.5) * 0.08, rng() * TAU, (rng() - 0.5) * 0.08],
      [sx, sy, sz],
    )
    addColoredPart(parts, geo, stoneColors[i % stoneColors.length])
  }

  // Bushes and shrubs.
  const bushCount = low ? 6 : med ? 9 : 12
  const bushColors = ['#3f7f4a', '#4a8f52', '#5a9e5c', '#69a860'].map((c) => new THREE.Color(c))
  for (let i = 0; i < bushCount; i++) {
    let x = 0
    let z = 0
    for (let tries = 0; tries < 8; tries++) {
      const angle = rng() * TAU
      const radius = 6.4 + rng() * 8.5
      x = Math.cos(angle) * radius
      z = Math.sin(angle) * radius
      if (pondNorm(x, z) > 1.55) break
    }
    const s = 0.5 + rng() * 0.45
    const baseY = terrainHeight(x, z)
    const puffs = 3 + Math.floor(rng() * 3)
    for (let k = 0; k < puffs; k++) {
      const ox = k === 0 ? 0 : (rng() - 0.5) * s * 1.5
      const oz = k === 0 ? 0 : (rng() - 0.5) * s * 1.5
      const r = k === 0 ? s : s * (0.55 + rng() * 0.25)
      const geo = getBlobGeometry(low ? 0 : 1).clone()
      placeGeometry(
        geo,
        [x + ox, baseY + r * 0.68, z + oz],
        [0, rng() * TAU, 0],
        [r * 1.1, r * 0.78, r * 1.05],
      )
      const base = bushColors[(i + k) % bushColors.length]
      addColoredPart(
        parts,
        geo,
        makeShadePainter(base, new THREE.Color('#2c5c38'), new THREE.Color('#a3cf86'), 0.42),
      )
    }
  }

  // Lily pads and a couple of blossoms on the pond.
  const padColors = [new THREE.Color('#4f9a5b'), new THREE.Color('#5ca965'), new THREE.Color('#478d54')]
  for (let i = 0; i < (low ? 4 : 7); i++) {
    const a = rng() * TAU
    const r = Math.sqrt(rng()) * 0.64
    const x = POND.x + Math.cos(a) * POND.rx * r
    const z = POND.z + Math.sin(a) * POND.rz * r
    const s = 0.16 + rng() * 0.12
    const geo = new THREE.CircleGeometry(1, 10, 0.3, TAU - 0.6)
    geo.rotateX(-Math.PI / 2)
    placeGeometry(geo, [x, POND.waterY + 0.015, z], [0, rng() * TAU, 0], [s, 1, s * 0.82])
    addColoredPart(parts, geo, padColors[i % padColors.length])
    if (i % 3 === 0) {
      const blossom = new THREE.SphereGeometry(1, 6, 4)
      placeGeometry(blossom, [x + s * 0.2, POND.waterY + 0.06, z], [0, 0, 0], [0.055, 0.045, 0.055])
      addColoredPart(parts, blossom, new THREE.Color('#f3b7cf'))
    }
  }
  return mergeColoredParts(parts)
}

// ── Meadow: grass blades, wildflowers, reeds and cattails ─────────────────
function pushGrassBlade(positions, colors, x, y, z, tiltYaw, lean, height, width, color, tipColor) {
  const cosT = Math.cos(tiltYaw)
  const sinT = Math.sin(tiltYaw)
  const wuX = -sinT
  const wuZ = cosT
  const rows = [
    { u: 0, bend: 0, half: width * 0.55 },
    { u: 0.55, bend: lean * height * 0.32, half: width * 0.42 },
    { u: 1, bend: lean * height * 0.8, half: Math.max(0.004, width * 0.04) },
  ]
  const scratch = new THREE.Color()
  const pts = rows.map((row) => {
    const cx = x + cosT * row.bend
    const cy = y + height * row.u
    const cz = z + sinT * row.bend
    return {
      lx: cx + wuX * row.half,
      ly: cy,
      lz: cz + wuZ * row.half,
      rx: cx - wuX * row.half,
      ry: cy,
      rz: cz - wuZ * row.half,
      color: scratch.copy(color).lerp(tipColor, row.u * 0.75).clone(),
    }
  })
  const pushTri = (a, b, c) => {
    positions.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z)
    colors.push(a.c.r, a.c.g, a.c.b, b.c.r, b.c.g, b.c.b, c.c.r, c.c.g, c.c.b)
  }
  for (let i = 0; i < 2; i++) {
    const r0 = pts[i]
    const r1 = pts[i + 1]
    const L0 = { x: r0.lx, y: r0.ly, z: r0.lz, c: r0.color }
    const R0 = { x: r0.rx, y: r0.ry, z: r0.rz, c: r0.color }
    const L1 = { x: r1.lx, y: r1.ly, z: r1.lz, c: r1.color }
    const R1 = { x: r1.rx, y: r1.ry, z: r1.rz, c: r1.color }
    pushTri(L0, R0, R1)
    pushTri(L0, R1, L1)
  }
}

export function buildMeadowGeometry(quality = 'high') {
  const rng = makeRng('timberloop-meadow-v2')
  const low = quality === 'low'
  const med = quality === 'medium'
  const positions = []
  const colors = []
  const grassPalette = ['#4b8b4f', '#5a9b57', '#6cab60', '#79b468'].map((c) => new THREE.Color(c))
  const tip = new THREE.Color('#b5d792')
  const tuftCount = low ? 65 : med ? 120 : 175

  for (let i = 0; i < tuftCount; i++) {
    const angle = rng() * TAU
    const radius = 3.2 + rng() * 13.2
    const x = Math.cos(angle) * radius
    const z = Math.sin(angle) * radius
    if (pondNorm(x, z) < 1.3) continue
    const blades = 3 + Math.floor(rng() * 2)
    for (let b = 0; b < blades; b++) {
      const ox = (rng() - 0.5) * 0.2
      const oz = (rng() - 0.5) * 0.2
      const bx = x + ox
      const bz = z + oz
      pushGrassBlade(
        positions,
        colors,
        bx,
        terrainHeight(bx, bz),
        bz,
        rng() * TAU,
        (rng() - 0.5) * 0.6,
        0.2 + rng() * 0.32,
        0.035 + rng() * 0.02,
        grassPalette[Math.floor(rng() * grassPalette.length)],
        tip,
      )
    }
  }

  // Reeds growing along the pond edge.
  const reedColor = new THREE.Color('#628c4f')
  const reedTip = new THREE.Color('#93b56c')
  const cattailPositions = []
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * TAU + (rng() - 0.5) * 0.3
    const r = 1.12 + rng() * 0.16
    const cx = POND.x + Math.cos(angle) * POND.rx * r
    const cz = POND.z + Math.sin(angle) * POND.rz * r
    const base = terrainHeight(cx, cz)
    const blades = low ? 2 : 4
    for (let b = 0; b < blades; b++) {
      const bx = cx + (rng() - 0.5) * 0.28
      const bz = cz + (rng() - 0.5) * 0.28
      const h = 0.5 + rng() * 0.5
      const yaw = rng() * TAU
      pushGrassBlade(
        positions,
        colors,
        bx,
        Math.max(base, POND.waterY),
        bz,
        yaw,
        (rng() - 0.5) * 0.25,
        h,
        0.035 + rng() * 0.015,
        reedColor,
        reedTip,
      )
      if (b === 0 && rng() < 0.75) {
        cattailPositions.push([bx + Math.cos(yaw) * 0.03, Math.max(base, POND.waterY) + h + 0.07, bz + Math.sin(yaw) * 0.03])
      }
    }
  }

  const grassGeo = new THREE.BufferGeometry()
  grassGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  grassGeo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  grassGeo.computeVertexNormals()
  const parts = [grassGeo]

  for (const [x, y, z] of cattailPositions) {
    const head = new THREE.CylinderGeometry(0.032, 0.036, 0.18, 6, 1)
    placeGeometry(head, [x, y, z], [0, 0, 0], [1, 1, 1])
    addColoredPart(parts, head, new THREE.Color('#6b4a2f'))
  }

  // Wildflowers dotted through the meadow.
  const flowerColors = ['#fff5e6', '#f6d35c', '#f2a9c5', '#b89ce3', '#f19b5b'].map((c) => new THREE.Color(c))
  const flowerCount = low ? 18 : med ? 36 : 58
  for (let i = 0; i < flowerCount; i++) {
    const angle = rng() * TAU
    const radius = 3.3 + rng() * 11.5
    const x = Math.cos(angle) * radius
    const z = Math.sin(angle) * radius
    if (pondNorm(x, z) < 1.35) continue
    const baseY = terrainHeight(x, z)
    const stemH = 0.16 + rng() * 0.16
    pushGrassBlade(
      positions,
      colors,
      x,
      baseY,
      z,
      rng() * TAU,
      (rng() - 0.5) * 0.2,
      stemH,
      0.02,
      new THREE.Color('#4f8a4f'),
      new THREE.Color('#6ca35e'),
    )
    const r = 0.045 + rng() * 0.03
    const head = new THREE.SphereGeometry(1, 6, 4)
    placeGeometry(head, [x, baseY + stemH + r * 0.4, z], [0, 0, 0], [r, r * 0.62, r])
    addColoredPart(parts, head, flowerColors[i % flowerColors.length])
  }

  // Rebuild the grass geometry now that stems were appended.
  grassGeo.dispose()
  const grassGeo2 = new THREE.BufferGeometry()
  grassGeo2.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
  grassGeo2.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  grassGeo2.computeVertexNormals()
  const resultParts = [grassGeo2, ...parts.slice(1)]
  return mergeColoredParts(resultParts)
}

// ── Clouds ────────────────────────────────────────────────────────────────
export function buildCloudsGeometry(quality = 'high') {
  const rng = makeRng('timberloop-clouds-v3')
  const parts = []
  const cloudCount = quality === 'low' ? 4 : quality === 'medium' ? 6 : 8
  const centers = [
    [-30, 9.2, -34],
    [-7, 10.6, -48],
    [-42, 9.4, -14],
    [-16, 9.8, -44],
    [26, 9.6, -32],
    [36, 10.2, 6],
    [14, 11.0, 38],
    [-26, 9.9, 30],
  ]
  const white = new THREE.Color('#ffffff')
  const cloudPaint = makeShadePainter(white, new THREE.Color('#c4dcec'), white, 0.55)
  const geo = new THREE.SphereGeometry(1, 10, 7)
  for (let c = 0; c < cloudCount; c++) {
    const [cx, cy, cz] = centers[c]
    const scale = 0.85 + rng() * 0.6
    const lumps = 4
    for (let k = 0; k < lumps; k++) {
      const ox = (k === 0 ? 0 : (k - 1.5) * 4.0) * scale
      const oy = (k === 0 ? 0.5 : rng() * 0.8) * scale
      const oz = (rng() - 0.5) * 2.2 * scale
      const g = geo.clone()
      placeGeometry(
        g,
        [cx + ox, cy + oy, cz + oz],
        [0, rng() * TAU, 0],
        [(k === 0 ? 5.4 : 3.2 + rng() * 1.2) * scale, (k === 0 ? 1.9 : 1.3 + rng() * 0.5) * scale, (k === 0 ? 3.2 : 2.2 + rng() * 0.6) * scale],
      )
      addColoredPart(parts, g, cloudPaint)
    }
  }
  geo.dispose()
  return mergeColoredParts(parts)
}

// ── Background trees on the surrounding hills ─────────────────────────────
const BG_SPECIES = ['oak', 'birch', 'maple', 'chir', 'willow', 'cherry']
const BG_CACHE = new Map()

function getBackgroundGeometry(species, seed, detail) {
  const key = `${species}|${seed}|${detail > 0 ? 1 : 0}`
  if (!BG_CACHE.has(key)) {
    const built = buildTreeMesh({ species, stage: 'mature', seed, detail })
    BG_CACHE.set(key, built?.geometry || null)
  }
  return BG_CACHE.get(key)
}

export function getBackgroundTrees(quality = 'high') {
  const count = quality === 'low' ? 10 : quality === 'medium' ? 18 : 26
  const detail = quality === 'low' ? 0 : 1
  const rng = makeRng('timberloop-bg-trees-v2')
  const trees = []
  let tries = 0
  while (trees.length < count && tries < count * 8) {
    tries++
    const angle = rng() * TAU
    const radius = 11.6 + rng() * 12.8
    const x = Math.cos(angle) * radius
    const z = Math.sin(angle) * radius
    if (pondNorm(x, z) < 2.0) continue
    const index = trees.length
    const species = BG_SPECIES[index % BG_SPECIES.length]
    const seed = 40 + (index % BG_SPECIES.length) * 13
    const geometry = getBackgroundGeometry(species, seed, detail)
    if (!geometry) continue
    trees.push({
      key: `${species}-${index}`,
      geometry,
      x,
      y: terrainHeight(x, z) - 0.05,
      z,
      scale: 0.88 + rng() * 0.55,
      rotation: rng() * TAU,
    })
  }
  return trees
}
