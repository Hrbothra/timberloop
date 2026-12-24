import { describe, expect, it } from 'vitest'
import { SPECIES } from '../State/species.js'
import { TREE_STAGE_3D, buildTreeMesh } from '../Components/treeMesh.js'
import {
  POND,
  buildCloudsGeometry,
  buildLandformsGeometry,
  buildMeadowGeometry,
  buildPropsGeometry,
  buildTerrainGeometry,
  createSkyGeometry,
  getBackgroundTrees,
  pondNorm,
  terrainHeight,
} from '../Components/forestScenery.js'

const FOREST_STAGES = ['sapling', 'bush', 'shrub', 'small', 'mature']

function bounds(geometry) {
  const pos = geometry.getAttribute('position')
  let minX = Infinity
  let maxX = -Infinity
  let minY = Infinity
  let maxY = -Infinity
  let minZ = Infinity
  let maxZ = -Infinity
  let finite = true
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const y = pos.getY(i)
    const z = pos.getZ(i)
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) finite = false
    minX = Math.min(minX, x)
    maxX = Math.max(maxX, x)
    minY = Math.min(minY, y)
    maxY = Math.max(maxY, y)
    minZ = Math.min(minZ, z)
    maxZ = Math.max(maxZ, z)
  }
  return { finite, count: pos.count, minX, maxX, minY, maxY, minZ, maxZ }
}

describe('3D tree mesh builder', () => {
  it('builds finite volumetric geometry for every species', () => {
    const problems = []
    for (const species of SPECIES) {
      const built = buildTreeMesh({ species: species.id, stage: 'mature', seed: 42, detail: 0 })
      if (!built?.geometry) {
        problems.push(`${species.id}: no geometry`)
        continue
      }
      const b = bounds(built.geometry)
      if (!b.finite) problems.push(`${species.id}: non-finite vertex`)
      if (!built.geometry.getAttribute('color')) problems.push(`${species.id}: no vertex colours`)
      if (b.maxY - b.minY < 0.5) problems.push(`${species.id}: too short (${(b.maxY - b.minY).toFixed(2)})`)
      if (b.maxX - b.minX < 0.15) problems.push(`${species.id}: flat in X`)
      if (b.maxZ - b.minZ < 0.15) problems.push(`${species.id}: flat in Z (not 3D)`)
      built.geometry.dispose()
    }
    expect(problems).toEqual([])
  })

  it('covers every forest stage and special tree forms', () => {
    for (const species of ['oak', 'chir', 'coconut', 'willow', 'baobab', 'birch']) {
      for (const stage of FOREST_STAGES) {
        const built = buildTreeMesh({ species, stage, seed: 3, detail: 0 })
        expect(built?.geometry, `${species} ${stage}`).toBeTruthy()
        const b = bounds(built.geometry)
        expect(b.finite, `${species} ${stage}`).toBe(true)
        expect(b.count).toBeGreaterThan(30)
        built.geometry.dispose()
      }
    }
    expect(Object.keys(TREE_STAGE_3D)).toEqual(['sapling', 'bush', 'shrub', 'small', 'mature'])
  })

  it('is deterministic for a seed and changes with the seed', () => {
    const a = buildTreeMesh({ species: 'oak', stage: 'mature', seed: 7, detail: 0 })
    const b = buildTreeMesh({ species: 'oak', stage: 'mature', seed: 7, detail: 0 })
    const c = buildTreeMesh({ species: 'oak', stage: 'mature', seed: 8, detail: 0 })
    const posA = Array.from(a.geometry.getAttribute('position').array)
    const posB = Array.from(b.geometry.getAttribute('position').array)
    const posC = Array.from(c.geometry.getAttribute('position').array)
    expect(posA).toEqual(posB)
    expect(posA).not.toEqual(posC)
    a.geometry.dispose()
    b.geometry.dispose()
    c.geometry.dispose()
  })

  it('uses a different palette for withered trees', () => {
    const alive = buildTreeMesh({ species: 'oak', stage: 'mature', seed: 5, detail: 0 })
    const dead = buildTreeMesh({ species: 'oak', stage: 'mature', withered: true, seed: 5, detail: 0 })
    const ca = Array.from(alive.geometry.getAttribute('color').array.slice(0, 60))
    const cd = Array.from(dead.geometry.getAttribute('color').array.slice(0, 60))
    expect(ca).not.toEqual(cd)
    alive.geometry.dispose()
    dead.geometry.dispose()
  })
})

describe('forest scenery geometry', () => {
  it('keeps the tree clearing flat and dips the pond basin', () => {
    expect(Number.isFinite(terrainHeight(0, 0))).toBe(true)
    expect(terrainHeight(0, 0)).toBe(0)
    expect(terrainHeight(2.5, -2.5)).toBe(0)
    expect(terrainHeight(POND.x, POND.z)).toBeLessThan(-0.3)
    expect(pondNorm(POND.x, POND.z)).toBe(0)
    for (const [x, z] of [[12, 4], [-15, -9], [20, 18], [-8, 8]]) {
      expect(Number.isFinite(terrainHeight(x, z))).toBe(true)
    }
  })

  it('builds finite terrain, sky, landforms, props, meadow and clouds', () => {
    const geometries = [
      ['sky', createSkyGeometry()],
      ['terrain', buildTerrainGeometry(14)],
      ['landforms', buildLandformsGeometry('low')],
      ['props', buildPropsGeometry('low')],
      ['meadow', buildMeadowGeometry('low')],
      ['clouds', buildCloudsGeometry('low')],
    ]
    for (const [name, geo] of geometries) {
      expect(geo, name).toBeTruthy()
      const b = bounds(geo)
      expect(b.finite, `${name} finite`).toBe(true)
      expect(b.count, `${name} count`).toBeGreaterThan(12)
      expect(geo.getAttribute('color'), `${name} colours`).toBeTruthy()
      geo.dispose()
    }
  })

  it('places background trees on the surrounding land', () => {
    const trees = getBackgroundTrees('low')
    expect(trees.length).toBeGreaterThan(3)
    for (const tree of trees) {
      expect(tree.geometry).toBeTruthy()
      expect(Number.isFinite(tree.y)).toBe(true)
      expect(Math.hypot(tree.x, tree.z)).toBeGreaterThan(9)
    }
  })
})
