import { describe, expect, it } from 'vitest'
import { SPECIES, speciesTreeParams, speciesVisual } from '../State/species.js'
import { buildTreeGeometry, resolveStage } from '../State/treeGeometry.js'

const STAGES = ['seed', 'sprout', 'sapling', 'bush', 'shrub', 'small', 'mature', 'fully']

function allPaths(geom) {
  return [
    ...geom.ground,
    ...geom.backShapes,
    ...geom.trunkShapes,
    ...geom.trunkLines,
    ...geom.branches,
    ...geom.strokes,
    ...geom.foliage,
    ...geom.accents,
  ].filter((el) => typeof el.d === 'string')
}

function elementCount(geom) {
  return (
    geom.ground.length +
    geom.backShapes.length +
    geom.trunkShapes.length +
    geom.trunkLines.length +
    geom.branches.length +
    geom.strokes.length +
    geom.foliage.length +
    geom.accents.length
  )
}

describe('procedural tree parameters', () => {
  it('gives every species a complete numeric parameter set', () => {
    for (const species of SPECIES) {
      const p = speciesTreeParams(species.id)
      for (const key of ['heightScale', 'crownW', 'crownH', 'trunkFrac', 'trunkW', 'taper', 'clusterSize', 'irregularity', 'asymmetry', 'shade', 'highlights']) {
        expect(Number.isFinite(p[key]), `${species.id}.${key}`).toBe(true)
      }
      expect(p.crownW).toBeGreaterThan(10)
      expect(p.trunkW).toBeGreaterThan(2)
      expect(p.taper).toBeGreaterThan(0.15)
      expect(p.taper).toBeLessThanOrEqual(1)
      expect(['round', 'spreading', 'column', 'conical', 'weeping', 'umbrella', 'fan']).toContain(p.family)
    }
  })

  it('keeps the legacy speciesVisual / detail contract', () => {
    for (const species of SPECIES) {
      const v = speciesVisual(species.id)
      expect(v.canopy).toBeTruthy()
      expect(v.foliage.base).toMatch(/^#/)
      expect(v.trunk.base).toMatch(/^#/)
      expect(v.detail.form).toBeTruthy()
      expect(['broad', 'lobed', 'heart', 'needle', 'frond', 'fan']).toContain(v.detail.leaf.shape)
      expect(v.detail.branches.angleDeg).toBeGreaterThanOrEqual(18)
      expect(v.detail.params.seed).toBeGreaterThanOrEqual(0)
    }
  })

  it('gives key species their own identities', () => {
    const hornbeam = speciesTreeParams('hornbeam')
    const oak = speciesTreeParams('oak')
    const birch = speciesTreeParams('birch')
    const willow = speciesTreeParams('willow')
    const pine = speciesTreeParams('chir')
    const bear = speciesTreeParams('baobab')

    expect(hornbeam.family).toBe('round')
    expect(hornbeam.clusterCount).toBeGreaterThanOrEqual(8)
    expect(oak.crownW).toBeGreaterThan(hornbeam.crownW)
    expect(oak.trunkW).toBeGreaterThan(hornbeam.trunkW)

    expect(birch.form).toBe('birch')
    expect(birch.backdropScale).toBeLessThan(1)
    expect(birch.droopTwigs).toBeGreaterThan(0)

    expect(willow.strands).toBeGreaterThanOrEqual(13)
    expect(pine.conifer).toBe(true)
    expect(pine.tiers).toBeGreaterThanOrEqual(3)
    expect(bear.trunkStyle).toBe('bottle')
    expect(bear.branchCount).toBeGreaterThanOrEqual(4)
  })

  it('resolves growth stage aliases used by the app', () => {
    expect(resolveStage('sapling').stage).toBe('young')
    expect(resolveStage('bush').stage).toBe('developing')
    expect(resolveStage('shrub').stage).toBe('growing')
    expect(resolveStage('small').stage).toBe('mature')
    expect(resolveStage('mature').stage).toBe('fully')
    expect(resolveStage('unknown').stage).toBe('mature')
  })
})

describe('tree geometry generation', () => {
  it('renders every species in every stage with finite SVG paths inside the viewBox', () => {
    const problems = []
    for (const species of SPECIES) {
      for (const stage of STAGES) {
        const geom = buildTreeGeometry({ species: species.id, stage })
        const paths = allPaths(geom)
        if (paths.length === 0) problems.push(`${species.id} ${stage}: no paths`)
        for (const el of paths) {
          if (/NaN|Infinity|undefined/.test(el.d)) {
            problems.push(`${species.id} ${stage}: non-finite path`)
            continue
          }
          const numbers = el.d.match(/-?\d+(?:\.\d+)?/g).map(Number)
          for (let i = 0; i + 1 < numbers.length; i += 2) {
            const x = numbers[i]
            const y = numbers[i + 1]
            if (x < -0.5 || x > 100.5 || y < -0.5 || y > 100.5) {
              problems.push(`${species.id} ${stage}: out of viewBox (${x}, ${y})`)
              break
            }
          }
        }
      }
    }
    expect(problems).toEqual([])
  }, 30000)

  it('is deterministic for the same species, stage and seed', () => {
    const a = buildTreeGeometry({ species: 'oak', stage: 'fully', seed: 7 })
    const b = buildTreeGeometry({ species: 'oak', stage: 'fully', seed: 7 })
    expect(JSON.stringify(a)).toBe(JSON.stringify(b))
    const alias = buildTreeGeometry({ species: 'oak', stage: 'mature', seed: 7 })
    expect(JSON.stringify(alias)).toBe(JSON.stringify(a))
  })

  it('varies layout with the seed while preserving the species palette', () => {
    const a = buildTreeGeometry({ species: 'oak', stage: 'fully', seed: 1 })
    const b = buildTreeGeometry({ species: 'oak', stage: 'fully', seed: 2 })
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(b))
    expect(a.foliage[0].fill).toBe(b.foliage[0].fill)
    expect(a.id).toBe(b.id)
  })

  it('gives every species a unique mature silhouette', () => {
    const shapes = new Set(SPECIES.map((s) => JSON.stringify(buildTreeGeometry({ species: s.id, stage: 'mature' }))))
    expect(shapes.size).toBe(SPECIES.length)
  })

  it('draws branches connected to the trunk and keeps node counts bounded', () => {
    for (const species of SPECIES) {
      const geom = buildTreeGeometry({ species: species.id, stage: 'fully' })
      expect(elementCount(geom), species.id).toBeLessThanOrEqual(70)
    }
    const oak = buildTreeGeometry({ species: 'oak', stage: 'fully' })
    expect(oak.branches.length).toBeGreaterThan(0)
    const conifer = buildTreeGeometry({ species: 'chir', stage: 'fully' })
    const coniferTierFoliage = conifer.foliage.length
    expect(coniferTierFoliage).toBeGreaterThan(8)
    const palm = buildTreeGeometry({ species: 'coconut', stage: 'fully' })
    expect(palm.foliage.length).toBeGreaterThan(10)
  })

  it('keeps early stages simpler than mature trees', () => {
    const seed = buildTreeGeometry({ species: 'oak', stage: 'seed' })
    const sprout = buildTreeGeometry({ species: 'oak', stage: 'sprout' })
    const sapling = buildTreeGeometry({ species: 'oak', stage: 'sapling' })
    const mature = buildTreeGeometry({ species: 'oak', stage: 'mature' })
    expect(elementCount(seed)).toBeLessThan(elementCount(sprout))
    expect(elementCount(sprout)).toBeLessThan(elementCount(mature))
    expect(elementCount(sapling)).toBeLessThan(elementCount(mature))
  })

  it('desaturates withered trees', () => {
    const healthy = buildTreeGeometry({ species: 'apple', stage: 'fully' })
    const withered = buildTreeGeometry({ species: 'apple', stage: 'fully', withered: true })
    expect(withered.withered).toBe(true)
    expect(withered.foliage[0].fill).not.toBe(healthy.foliage[0].fill)
    expect(withered.accents.length).toBeLessThan(healthy.accents.length)
  })
})
