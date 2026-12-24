import { createRoot } from 'react-dom/client'
import TreeArt from '../src/Components/TreeArt.jsx'
import { SPECIES, getSpecies } from '../src/State/species.js'

const CLOSEUP_SPECIES = ['oak', 'hornbeam', 'maple', 'chir', 'willow', 'coconut', 'baobab', 'birch', 'yucca', 'ginkgo', 'acacia', 'apple']
const HERO_SPECIES = ['oak', 'hornbeam', 'maple', 'birch', 'chir', 'willow', 'coconut', 'baobab']
const VARIATION_SPECIES = ['oak', 'hornbeam', 'maple', 'willow', 'birch', 'chir']
const VARIATION_SEEDS = [1, 2, 3, 4]
const STAGE_SPECIES = ['oak', 'hornbeam', 'chir', 'willow', 'coconut']
const STAGES = [
  ['seed', 'seed'],
  ['sprout', 'sprout'],
  ['sapling', 'sapling'],
  ['bush', 'bush'],
  ['shrub', 'shrub'],
  ['small', 'small'],
  ['mature', 'mature'],
]
const SCALE_SPECIES = ['oak', 'hornbeam', 'maple', 'chir', 'willow', 'coconut']
const SCALE_SIZES = [24, 32, 40, 48, 64, 96, 128]
const WITHERED_SPECIES = ['oak', 'hornbeam', 'maple', 'birch', 'chir', 'willow']

function nameOf(id) {
  return getSpecies(id).name
}

function AllSpeciesSection() {
  return (
    <section id="section-all">
      <h2>All supported species ({SPECIES.length}) — catalog seed, mature</h2>
      <div className="all-grid">
        {SPECIES.map((s) => (
          <div className="all-card" key={s.id} data-species={s.id}>
            <TreeArt species={s.id} stage="mature" className="tree" />
            <span className="name">{s.name}</span>
            <span className="id">{s.id}</span>
          </div>
        ))}
      </div>
    </section>
  )
}

function Sheet() {
  return (
    <div className="sheet">
      <h1>Timberloop procedural trees — comparison sheet</h1>
      <p className="note">Reusable audit harness. Rendered with the same TreeArt component and species catalog as the app.</p>

      <section id="section-closeup">
        <h2>Close-up inspection — 250px</h2>
        <div className="closeup-grid">
          {CLOSEUP_SPECIES.map((id) => (
            <div className="closeup-card" key={id}>
              <TreeArt species={id} stage="mature" className="tree" />
              <span className="name">{nameOf(id)}</span>
              <span className="id">{id}</span>
            </div>
          ))}
        </div>
      </section>

      <section id="section-hero">
        <h2>Representative species — 152px</h2>
        <div className="hero-grid">
          {HERO_SPECIES.map((id) => (
            <div className="hero-card" key={id}>
              <TreeArt species={id} stage="mature" className="tree" />
              <span className="name">{nameOf(id)}</span>
              <span className="id">{id}</span>
            </div>
          ))}
        </div>
      </section>

      <section id="section-variations">
        <h2>Seeded variation — same species, seeds 1–4, fully grown, 104px</h2>
        {VARIATION_SPECIES.map((id) => (
          <div className="var-row" key={id}>
            <div className="var-label">{nameOf(id)}</div>
            <div className="var-grid">
              {VARIATION_SEEDS.map((seed) => (
                <div className="var-card" key={seed}>
                  <TreeArt species={id} stage="fully" seed={seed} className="tree" />
                  <span className="cap">seed {seed}</span>
                </div>
              ))}
            </div>
          </div>
        ))}
      </section>

      <section id="section-stages">
        <h2>Life stages — 90px</h2>
        {STAGE_SPECIES.map((id) => (
          <div className="stage-row" key={id}>
            <div className="stage-label">{nameOf(id)}</div>
            {STAGES.map(([stage, label]) => (
              <div className="stage-card" key={stage}>
                <TreeArt species={id} stage={stage} className="tree" />
                <span className="cap">{label}</span>
              </div>
            ))}
          </div>
        ))}
      </section>

      <section id="section-scale">
        <h2>Application-scale previews — 24px to 128px</h2>
        <div className="scale-table">
          {SCALE_SPECIES.map((id) => (
            <div className="scale-row" key={id}>
              <div className="scale-label">{nameOf(id)}</div>
              {SCALE_SIZES.map((size) => (
                <div className="scale-cell" key={size}>
                  <div className="frame" style={{ width: size, height: size }}>
                    <TreeArt species={id} stage="mature" className="tree" style={{ width: size, height: size }} />
                  </div>
                  <span className="size">{size}px</span>
                </div>
              ))}
            </div>
          ))}
        </div>
      </section>

      <section id="section-withered">
        <h2>Withered trees — 96px</h2>
        <div className="withered-strip">
          {WITHERED_SPECIES.map((id) => (
            <div className="withered-card" key={id}>
              <TreeArt species={id} stage="mature" withered className="tree" />
              <span className="name">{nameOf(id)} — withered</span>
            </div>
          ))}
        </div>
      </section>

      <AllSpeciesSection />
    </div>
  )
}

createRoot(document.getElementById('root')).render(<Sheet />)
