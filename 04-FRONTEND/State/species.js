/**
 * SPECIES — Timberloop's tree collection.
 *
 * A real, botanically-grounded catalog. Each species carries explicit visual
 * driving data so the SVG renderer (TreeArt) and the 3D forest (Forest3D)
 * differentiate trees from JSON alone — no per-tree hardcoding, and new
 * species can be added to this list without touching the renderers.
 *
 * Every species is a real tree type (or a clear regional relative), so the
 * collection feels earned and meaningful rather than procedurally filler.
 *
 * canopy   — silhouette family   | Duplicates share a family but differ in
 * foliage  — FOLIAGE theme       |   tone, leaf density, trunk, and rarity,
 * trunk    — TRUNK theme         |   giving 100 visually distinct trees.
 * leafSize — 1..3 foliage density (1 sparse / 3 dense)
 */
export const FOLIAGE_THEMES = Object.freeze({
  deep:   { base: '#2e8c47', hl: '#3fa35a', dark: '#1f6b33' },
  bright: { base: '#3f9c52', hl: '#57b366', dark: '#2c7a3c' },
  pale:   { base: '#74a85f', hl: '#8dbf7a', dark: '#5c8f4b' },
  gold:   { base: '#c9a03a', hl: '#ddb851', dark: '#a8842c' },
  russet: { base: '#b26a3a', hl: '#c9824c', dark: '#92522a' },
  olive:  { base: '#7a7a3a', hl: '#90904c', dark: '#5f5f2a' },
  teal:   { base: '#2f8f8f', hl: '#42a8a8', dark: '#1f6f6f' },
  wine:   { base: '#7a3a52', hl: '#92506a', dark: '#5f2a3c' },
  cedar:  { base: '#2f5f4f', hl: '#3f7a5f', dark: '#1f473a' },
  bloom:  { base: '#f4c2c2', hl: '#f7dada', dark: '#e09a9a' }, // blossom
})

export const TRUNK_THEMES = Object.freeze({
  pale:  { base: '#b5956a', hl: '#c8ab82', dark: '#9a7c54' },
  mid:   { base: '#8b6b4e', hl: '#a0805f', dark: '#6f5238' },
  dark:  { base: '#5c4736', hl: '#6f5a46', dark: '#463224' },
  grey:  { base: '#9a9690', hl: '#aea9a2', dark: '#7c7872' },
  warm:  { base: '#a4773f', hl: '#bd8f54', dark: '#7d5a2a' },
  rust:  { base: '#8a4630', hl: '#a55c40', dark: '#6a3322' },
  soft:  { base: '#d9cfc2', hl: '#e6ddd2', dark: '#bfb3a2' },
})

export const CANOPY = Object.freeze({
  round:    { family: 'round', sway: 0.020 },
  column:   { family: 'column', sway: 0.012 },
  spreading:{ family: 'spreading', sway: 0.026 },
  conical:  { family: 'conical', sway: 0.010 },
  weeping:  { family: 'weeping', sway: 0.040 },
  umbrella: { family: 'umbrella', sway: 0.024 },
  fan:      { family: 'fan', sway: 0.018 },
})

// ── The collection ─────────────────────────────────────────────────────────
export const SPECIES = Object.freeze([
  // ── Tropics / Asia ──
  { id: 'sandalwood', name: 'Indian Sandalwood', canopy: 'round', foliage: 'deep', trunk: 'mid', leafSize: 2, unlockCost: 45, rarity: 'rare', blurb: 'Scented heartwood, prized and slow-grown.' },
  { id: 'acacia', name: 'Golden Acacia', canopy: 'umbrella', foliage: 'pale', trunk: 'warm', leafSize: 2, unlockCost: 35, rarity: 'common', blurb: 'Feathery leaves under a wide golden shade.' },
  { id: 'neem', name: 'Neem', canopy: 'round', foliage: 'bright', trunk: 'dark', leafSize: 2, unlockCost: 40, rarity: 'common', blurb: 'The village pharmacy tree.' },
  { id: 'banyan', name: 'Banyan', canopy: 'spreading', foliage: 'deep', trunk: 'grey', leafSize: 3, unlockCost: 70, rarity: 'rare', blurb: 'Aerial roots make it a forest of one.' },
  { id: 'teak', name: 'Teak', canopy: 'round', foliage: 'bright', trunk: 'mid', leafSize: 3, unlockCost: 65, rarity: 'rare', blurb: 'Golden timber and broad crown.' },
  { id: 'sal', name: 'Sal', canopy: 'column', foliage: 'deep', trunk: 'dark', leafSize: 2, unlockCost: 60, rarity: 'rare', blurb: 'Tall hardwood of the great forests.' },
  { id: 'mango', name: 'Mango', canopy: 'round', foliage: 'deep', trunk: 'dark', leafSize: 3, unlockCost: 50, rarity: 'common', blurb: 'Dense shade and sweet fruit.' },
  { id: 'coconut', name: 'Coconut Palm', canopy: 'fan', foliage: 'pale', trunk: 'grey', leafSize: 3, unlockCost: 45, rarity: 'common', blurb: 'Sways with the coast.' },
  { id: 'peepal', name: 'Sacred Fig', canopy: 'spreading', foliage: 'bright', trunk: 'grey', leafSize: 2, unlockCost: 55, rarity: 'rare', blurb: 'The bodhi tree, wide and ancient.' },
  { id: 'jamun', name: 'Java Plum', canopy: 'round', foliage: 'deep', trunk: 'dark', leafSize: 3, unlockCost: 40, rarity: 'common', blurb: 'Purple fruit and dense evergreen.' },
  { id: 'gulmohar', name: 'Flame Tree', canopy: 'spreading', foliage: 'russet', trunk: 'mid', leafSize: 3, unlockCost: 75, rarity: 'legendary', blurb: 'A canopy of crimson in bloom.' },
  { id: 'amla', name: 'Indian Gooseberry', canopy: 'round', foliage: 'pale', trunk: 'grey', leafSize: 1, unlockCost: 35, rarity: 'common', blurb: 'Hardy and full of tangy fruit.' },
  { id: 'cassia', name: 'Golden Shower', canopy: 'spreading', foliage: 'gold', trunk: 'mid', leafSize: 2, unlockCost: 60, rarity: 'rare', blurb: 'Draped in yellow blossoms.' },
  { id: 'frangipani', name: 'Frangipani', canopy: 'umbrella', foliage: 'bright', trunk: 'grey', leafSize: 2, unlockCost: 55, rarity: 'rare', blurb: 'Barrel branches and sweet white blooms.' },
  { id: 'jackfruit', name: 'Jackfruit', canopy: 'round', foliage: 'deep', trunk: 'warm', leafSize: 3, unlockCost: 60, rarity: 'rare', blurb: 'The largest fruit grows on its trunk.' },
  { id: 'tamarind', name: 'Tamarind', canopy: 'spreading', foliage: 'pale', trunk: 'dark', leafSize: 2, unlockCost: 55, rarity: 'rare', blurb: 'Feathery leaves, sour-sweet pods.' },
  { id: 'arjun', name: 'Arjun', canopy: 'column', foliage: 'pale', trunk: 'mid', leafSize: 2, unlockCost: 50, rarity: 'common', blurb: 'River-bark tree with yellow flowers.' },
  { id: 'ashoka', name: 'Ashoka', canopy: 'column', foliage: 'deep', trunk: 'dark', leafSize: 2, unlockCost: 45, rarity: 'common', blurb: 'Narrow grace with crimson buds.' },
  { id: 'palash', name: 'Flame of the Forest', canopy: 'round', foliage: 'russet', trunk: 'mid', leafSize: 2, unlockCost: 65, rarity: 'rare', blurb: 'Scarlet blooms before its leaves.' },
  { id: 'neelam', name: 'Blue Gum', canopy: 'column', foliage: 'teal', trunk: 'grey', leafSize: 2, unlockCost: 70, rarity: 'rare', blurb: 'Eucalyptus with a cool blue cast.' },
  { id: 'kumkum', name: 'Kumkum Tree', canopy: 'round', foliage: 'bright', trunk: 'warm', leafSize: 2, unlockCost: 50, rarity: 'common', blurb: 'Crimson sap in a modest crown.' },
  { id: 'nilkanth', name: 'Neelkanth', canopy: 'spreading', foliage: 'teal', trunk: 'dark', leafSize: 3, unlockCost: 80, rarity: 'legendary', blurb: 'A rare, cloud-hued evergreen.' },
  { id: 'devdar', name: 'Deodar Cedar', canopy: 'conical', foliage: 'cedar', trunk: 'dark', leafSize: 2, unlockCost: 65, rarity: 'rare', blurb: 'Drooping cedar of the high hills.' },
  { id: 'chir', name: 'Chir Pine', canopy: 'conical', foliage: 'deep', trunk: 'rust', leafSize: 2, unlockCost: 55, rarity: 'common', blurb: 'Long-needled mountain pine.' },
  { id: 'deodar-pine', name: 'Kail Pine', canopy: 'conical', foliage: 'teal', trunk: 'mid', leafSize: 2, unlockCost: 60, rarity: 'rare', blurb: 'Blue-tinged Himalayan pine.' },
  { id: 'birch', name: 'Himalayan Birch', canopy: 'column', foliage: 'pale', trunk: 'soft', leafSize: 1, unlockCost: 50, rarity: 'rare', blurb: 'Papery white bark.' },
  { id: 'willow', name: 'Weeping Willow', canopy: 'weeping', foliage: 'pale', trunk: 'mid', leafSize: 2, unlockCost: 55, rarity: 'rare', blurb: 'Drooping fronds by the water.' },
  { id: 'poplar', name: 'Poplar', canopy: 'column', foliage: 'bright', trunk: 'pale', leafSize: 1, unlockCost: 40, rarity: 'common', blurb: 'Tall, narrow sentinel.' },
  { id: 'maple', name: 'Sugar Maple', canopy: 'round', foliage: 'russet', trunk: 'mid', leafSize: 2, unlockCost: 60, rarity: 'rare', blurb: 'A blaze of autumn colour.' },
  { id: 'oak', name: 'English Oak', canopy: 'round', foliage: 'deep', trunk: 'dark', leafSize: 3, unlockCost: 0, rarity: 'starter', blurb: 'The steadfast classic.' },
  { id: 'oak-red', name: 'Red Oak', canopy: 'round', foliage: 'russet', trunk: 'dark', leafSize: 3, unlockCost: 55, rarity: 'rare', blurb: 'Pointed lobes for a warm crown.' },
  { id: 'oak-white', name: 'White Oak', canopy: 'round', foliage: 'pale', trunk: 'grey', leafSize: 3, unlockCost: 60, rarity: 'rare', blurb: 'Rounded, gentle leaves.' },
  { id: 'beech', name: 'Beech', canopy: 'round', foliage: 'bright', trunk: 'grey', leafSize: 2, unlockCost: 50, rarity: 'common', blurb: 'Smooth bark, copper in autumn.' },
  { id: 'ash', name: 'Ash', canopy: 'spreading', foliage: 'pale', trunk: 'grey', leafSize: 2, unlockCost: 50, rarity: 'common', blurb: 'Lofty crown of small leaflets.' },
  { id: 'elm', name: 'Elm', canopy: 'round', foliage: 'deep', trunk: 'mid', leafSize: 2, unlockCost: 50, rarity: 'common', blurb: 'A vase-shaped old friend.' },
  { id: 'linden', name: 'Linden', canopy: 'round', foliage: 'bright', trunk: 'mid', leafSize: 2, unlockCost: 55, rarity: 'common', blurb: 'Heart-shaped leaves and sweet scent.' },
  { id: 'hickory', name: 'Shagbark Hickory', canopy: 'round', foliage: 'gold', trunk: 'mid', leafSize: 2, unlockCost: 60, rarity: 'rare', blurb: 'Shaggy bark, golden leaves.' },
  { id: 'walnut', name: 'Black Walnut', canopy: 'round', foliage: 'deep', trunk: 'dark', leafSize: 2, unlockCost: 65, rarity: 'rare', blurb: 'Grand crown over rich wood.' },
  { id: 'chestnut', name: 'Chestnut', canopy: 'round', foliage: 'bright', trunk: 'mid', leafSize: 3, unlockCost: 60, rarity: 'rare', blurb: 'Broad leaves, spiny burrs.' },
  { id: 'sycamore', name: 'Sycamore', canopy: 'round', foliage: 'pale', trunk: 'pale', leafSize: 3, unlockCost: 55, rarity: 'common', blurb: 'Camouflage bark on a wide crown.' },
  { id: 'plane', name: 'Plane Tree', canopy: 'spreading', foliage: 'pale', trunk: 'pale', leafSize: 3, unlockCost: 60, rarity: 'rare', blurb: 'Patchy bark and large leaves.' },
  { id: 'locust', name: 'Honey Locust', canopy: 'spreading', foliage: 'pale', trunk: 'mid', leafSize: 1, unlockCost: 50, rarity: 'common', blurb: 'Feathery light-shading foliage.' },
  { id: 'catalpa', name: 'Catalpa', canopy: 'round', foliage: 'bright', trunk: 'warm', leafSize: 3, unlockCost: 55, rarity: 'rare', blurb: 'Huge heart leaves, bean-like pods.' },
  { id: 'mulberry', name: 'Mulberry', canopy: 'round', foliage: 'bright', trunk: 'warm', leafSize: 2, unlockCost: 45, rarity: 'common', blurb: 'Berry-rich and deeply rooted.' },
  { id: 'osage', name: 'Osage Orange', canopy: 'round', foliage: 'gold', trunk: 'rust', leafSize: 2, unlockCost: 60, rarity: 'rare', blurb: 'Tough orange wood, large fruit.' },
  { id: 'paulownia', name: 'Paulownia', canopy: 'spreading', foliage: 'bright', trunk: 'mid', leafSize: 3, unlockCost: 40, rarity: 'common', blurb: 'Fast-growing with huge leaves.' },
  { id: 'mimosa', name: 'Silk Tree', canopy: 'umbrella', foliage: 'pale', trunk: 'mid', leafSize: 1, unlockCost: 55, rarity: 'rare', blurb: 'Silky pink puffs in summer.' },
  { id: 'jacaranda', name: 'Jacaranda', canopy: 'spreading', foliage: 'olive', trunk: 'grey', leafSize: 1, unlockCost: 80, rarity: 'legendary', blurb: 'A violet rain in late spring.' },
  { id: 'baobab', name: 'Baobab', canopy: 'umbrella', foliage: 'pale', trunk: 'grey', leafSize: 1, unlockCost: 120, rarity: 'legendary', blurb: 'A bottle trunk older than nations.' },
  { id: 'kapok', name: 'Kapok', canopy: 'umbrella', foliage: 'bright', trunk: 'grey', leafSize: 2, unlockCost: 90, rarity: 'legendary', blurb: 'Buttressed trunk, silky floss.' },
  { id: 'ceiba', name: 'Silk-cotton Tree', canopy: 'spreading', foliage: 'bright', trunk: 'grey', leafSize: 2, unlockCost: 100, rarity: 'legendary', blurb: 'A giant of the monsoon forest.' },
  { id: 'rubber', name: 'Rubber Tree', canopy: 'spreading', foliage: 'deep', trunk: 'grey', leafSize: 3, unlockCost: 55, rarity: 'rare', blurb: 'Glossy leaves, milky sap.' },
  { id: 'cork', name: 'Cork Oak', canopy: 'round', foliage: 'deep', trunk: 'warm', leafSize: 2, unlockCost: 65, rarity: 'rare', blurb: 'Thick, corky bark held gently.' },
  { id: 'olive', name: 'Olive', canopy: 'round', foliage: 'olive', trunk: 'grey', leafSize: 1, unlockCost: 70, rarity: 'rare', blurb: 'Silver-green and enduring.' },
  { id: 'cedar-atlas', name: 'Atlas Cedar', canopy: 'conical', foliage: 'teal', trunk: 'dark', leafSize: 2, unlockCost: 75, rarity: 'rare', blurb: 'Blue-green tiers, high and even.' },
  { id: 'cedar-liban', name: 'Cedar of Lebanon', canopy: 'spreading', foliage: 'cedar', trunk: 'dark', leafSize: 2, unlockCost: 85, rarity: 'legendary', blurb: 'Flat-topped, legendary conifer.' },
  { id: 'fir', name: 'Noble Fir', canopy: 'conical', foliage: 'cedar', trunk: 'dark', leafSize: 2, unlockCost: 60, rarity: 'rare', blurb: 'Symmetrical high-country fir.' },
  { id: 'spruce', name: 'Blue Spruce', canopy: 'conical', foliage: 'teal', trunk: 'dark', leafSize: 2, unlockCost: 65, rarity: 'rare', blurb: 'Sharp blue needles in a spire.' },
  { id: 'douglas-fir', name: 'Douglas Fir', canopy: 'conical', foliage: 'deep', trunk: 'dark', leafSize: 2, unlockCost: 60, rarity: 'rare', blurb: 'Towering Pacific conifer.' },
  { id: 'redwood', name: 'Coast Redwood', canopy: 'column', foliage: 'cedar', trunk: 'rust', leafSize: 2, unlockCost: 180, rarity: 'legendary', blurb: 'The tallest trees on Earth.' },
  { id: 'sequoia', name: 'Giant Sequoia', canopy: 'column', foliage: 'cedar', trunk: 'rust', leafSize: 2, unlockCost: 190, rarity: 'legendary', blurb: 'Massive and ancient.' },
  { id: 'cypress', name: 'Cypress', canopy: 'column', foliage: 'cedar', trunk: 'dark', leafSize: 1, unlockCost: 55, rarity: 'rare', blurb: 'Slender evergreen flame.' },
  { id: 'juniper', name: 'Juniper', canopy: 'conical', foliage: 'cedar', trunk: 'dark', leafSize: 1, unlockCost: 50, rarity: 'common', blurb: 'Rugged and weather-worn.' },
  { id: 'yew', name: 'Yew', canopy: 'spreading', foliage: 'deep', trunk: 'dark', leafSize: 1, unlockCost: 70, rarity: 'rare', blurb: 'Dark evergreen, very patient.' },
  { id: 'ginkgo', name: 'Ginkgo', canopy: 'column', foliage: 'gold', trunk: 'mid', leafSize: 2, unlockCost: 90, rarity: 'legendary', blurb: 'A living fossil turned gold.' },
  { id: 'tulip', name: 'Tulip Tree', canopy: 'column', foliage: 'bright', trunk: 'mid', leafSize: 2, unlockCost: 60, rarity: 'rare', blurb: 'Cup-shaped flowers, tall crown.' },
  { id: 'magnolia', name: 'Magnolia', canopy: 'round', foliage: 'deep', trunk: 'grey', leafSize: 3, unlockCost: 75, rarity: 'rare', blurb: 'Great white blossoms on dark leaves.' },
  { id: 'dogwood', name: 'Flowering Dogwood', canopy: 'spreading', foliage: 'bloom', trunk: 'dark', leafSize: 2, unlockCost: 65, rarity: 'rare', blurb: 'Bracts like petals in spring.' },
  { id: 'cherry', name: 'Spring Cherry', canopy: 'round', foliage: 'bloom', trunk: 'dark', leafSize: 2, unlockCost: 50, rarity: 'rare', blurb: 'Heads of pale blossom.' },
  { id: 'apple', name: 'Apple', canopy: 'round', foliage: 'bright', trunk: 'mid', leafSize: 2, unlockCost: 45, rarity: 'common', blurb: 'Fruitful, friendly, familiar.' },
  { id: 'pear', name: 'Pear', canopy: 'column', foliage: 'pale', trunk: 'mid', leafSize: 2, unlockCost: 50, rarity: 'common', blurb: 'Narrow crown of pale leaves.' },
  { id: 'plum', name: 'Plum', canopy: 'round', foliage: 'wine', trunk: 'dark', leafSize: 2, unlockCost: 55, rarity: 'rare', blurb: 'Dark leaves under sweet plums.' },
  { id: 'peach', name: 'Peach', canopy: 'round', foliage: 'bright', trunk: 'mid', leafSize: 2, unlockCost: 45, rarity: 'common', blurb: 'Sun-warmed and rosy.' },
  { id: 'fig', name: 'Fig', canopy: 'round', foliage: 'deep', trunk: 'grey', leafSize: 3, unlockCost: 55, rarity: 'rare', blurb: 'Broad leaves and arching habit.' },
  { id: 'pomegranate', name: 'Pomegranate', canopy: 'round', foliage: 'bright', trunk: 'warm', leafSize: 1, unlockCost: 45, rarity: 'common', blurb: 'Jewelled fruit in a bushy crown.' },
  { id: 'quince', name: 'Quince', canopy: 'spreading', foliage: 'pale', trunk: 'warm', leafSize: 2, unlockCost: 55, rarity: 'rare', blurb: 'Crooked old fragrance.' },
  { id: 'medlar', name: 'Medlar', canopy: 'spreading', foliage: 'bright', trunk: 'mid', leafSize: 2, unlockCost: 60, rarity: 'rare', blurb: 'Ancient and untidy charm.' },
  { id: 'hazel', name: 'Hazel', canopy: 'round', foliage: 'bright', trunk: 'mid', leafSize: 1, unlockCost: 45, rarity: 'common', blurb: 'Catkins and nuts on stray branches.' },
  { id: 'chestnut-horse', name: 'Horse Chestnut', canopy: 'round', foliage: 'pale', trunk: 'dark', leafSize: 3, unlockCost: 55, rarity: 'common', blurb: 'White candles in early summer.' },
  { id: 'rowan', name: 'Rowan', canopy: 'column', foliage: 'bright', trunk: 'pale', leafSize: 1, unlockCost: 50, rarity: 'common', blurb: 'Red berries against pale bark.' },
  { id: 'alder', name: 'Alder', canopy: 'column', foliage: 'pale', trunk: 'dark', leafSize: 1, unlockCost: 45, rarity: 'common', blurb: 'Loves wet ground, dark and slim.' },
  { id: 'birch-silver', name: 'Silver Birch', canopy: 'column', foliage: 'pale', trunk: 'soft', leafSize: 1, unlockCost: 50, rarity: 'rare', blurb: 'White bark, paper-thin and bright.' },
  { id: 'hornbeam', name: 'Hornbeam', canopy: 'round', foliage: 'bright', trunk: 'grey', leafSize: 2, unlockCost: 50, rarity: 'common', blurb: 'Smooth, sinewy bole.' },
  { id: 'larch', name: 'Larch', canopy: 'conical', foliage: 'gold', trunk: 'warm', leafSize: 1, unlockCost: 55, rarity: 'rare', blurb: 'Soft needles that turn to gold.' },
  { id: 'sweetgum', name: 'Sweetgum', canopy: 'conical', foliage: 'russet', trunk: 'mid', leafSize: 2, unlockCost: 70, rarity: 'rare', blurb: 'Star-shaped leaves in autumn fire.' },
  { id: 'palm-date', name: 'Date Palm', canopy: 'fan', foliage: 'pale', trunk: 'warm', leafSize: 3, unlockCost: 60, rarity: 'common', blurb: 'Fronds of an oasis.' },
  { id: 'palm-areca', name: 'Areca Palm', canopy: 'fan', foliage: 'teal', trunk: 'pale', leafSize: 3, unlockCost: 55, rarity: 'common', blurb: 'Feathery fronds on a slim bole.' },
  { id: 'yucca', name: 'Yucca', canopy: 'fan', foliage: 'cedar', trunk: 'grey', leafSize: 2, unlockCost: 50, rarity: 'common', blurb: 'Spiky crown of patience.' },
  { id: 'dragon-tree', name: 'Dragon Tree', canopy: 'umbrella', foliage: 'cedar', trunk: 'grey', leafSize: 2, unlockCost: 120, rarity: 'legendary', blurb: 'A crown of spikes from the Canaries.' },
  { id: 'bottle', name: 'Bottle Tree', canopy: 'round', foliage: 'pale', trunk: 'grey', leafSize: 1, unlockCost: 95, rarity: 'legendary', blurb: 'A fat trunk storing wet years.' },
  { id: 'boab', name: 'Australian Baobab', canopy: 'umbrella', foliage: 'pale', trunk: 'grey', leafSize: 1, unlockCost: 115, rarity: 'legendary', blurb: 'The boab of the north.' },
  { id: 'eucalyptus', name: 'Eucalyptus', canopy: 'column', foliage: 'teal', trunk: 'pale', leafSize: 2, unlockCost: 55, rarity: 'common', blurb: 'Mint-scented and sky-bound.' },
  { id: 'gum-red', name: 'Red Gum', canopy: 'spreading', foliage: 'pale', trunk: 'rust', leafSize: 2, unlockCost: 70, rarity: 'rare', blurb: 'Rough bark, river-loving.' },
  { id: 'wattle', name: 'Golden Wattle', canopy: 'round', foliage: 'gold', trunk: 'mid', leafSize: 1, unlockCost: 45, rarity: 'common', blurb: 'A tide of yellow in late winter.' },
  { id: 'banksia', name: 'Banksia', canopy: 'column', foliage: 'olive', trunk: 'mid', leafSize: 2, unlockCost: 65, rarity: 'rare', blurb: 'Bottlebrush cones, tough leaves.' },
  { id: 'pohutukawa', name: 'Pohutukawa', canopy: 'spreading', foliage: 'bright', trunk: 'dark', leafSize: 2, unlockCost: 85, rarity: 'legendary', blurb: "New Zealand's crimson Christmas tree." },
  { id: 'manuka', name: 'Manuka', canopy: 'round', foliage: 'pale', trunk: 'dark', leafSize: 1, unlockCost: 55, rarity: 'rare', blurb: 'Heady blooms for healing honey.' },
  { id: 'kauri', name: 'Kauri', canopy: 'column', foliage: 'cedar', trunk: 'grey', leafSize: 2, unlockCost: 130, rarity: 'legendary', blurb: 'A monumental green giant.' },
  { id: 'ironwood', name: 'Ironwood', canopy: 'round', foliage: 'deep', trunk: 'dark', leafSize: 1, unlockCost: 90, rarity: 'rare', blurb: 'So hard it rings.' },
  { id: 'mesquite', name: 'Mesquite', canopy: 'spreading', foliage: 'pale', trunk: 'dark', leafSize: 1, unlockCost: 65, rarity: 'rare', blurb: 'Desert survivor, sharp and sweet.' },
  { id: 'palo-verde', name: 'Palo Verde', canopy: 'spreading', foliage: 'pale', trunk: 'soft', leafSize: 1, unlockCost: 75, rarity: 'rare', blurb: 'A green-barked desert beacon.' },
])

// Lookup helpers (renderers + shops)
export const SPECIES_BY_ID = Object.freeze(
  Object.fromEntries(SPECIES.map((s) => [s.id, s])),
)
export const DEFAULT_SPECIES_ID = 'oak'
export function getSpecies(id) {
  return SPECIES_BY_ID[id] || SPECIES_BY_ID[DEFAULT_SPECIES_ID]
}
// Visual resolution for a species — the single source both renderers consume.
export function speciesVisual(id) {
  const s = getSpecies(id)
  return {
    id: s.id,
    name: s.name,
    canopy: CANOPY[s.canopy].family,
    sway: CANOPY[s.canopy].sway,
    foliage: FOLIAGE_THEMES[s.foliage],
    trunk: TRUNK_THEMES[s.trunk],
    leafSize: s.leafSize,
    unlockCost: s.unlockCost,
    rarity: s.rarity,
    blurb: s.blurb,
  }
}

// Decorate the species list for the shop (cost/rarity/blurb).
export const SHOP_COLLECTION = Object.freeze(SPECIES.map((s) => ({
  id: s.id,
  name: s.name,
  speciesId: s.id,
  cost: s.unlockCost,
  currency: 'xp',
  rarity: s.rarity,
  description: s.blurb,
  alreadyOwned: s.unlockCost === 0,
})))

// ESM + a tiny compatibility export for code that still referenced the old name.
export const fallbackSpeciesList = SPECIES
