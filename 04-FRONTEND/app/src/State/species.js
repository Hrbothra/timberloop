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
  { id: 'sandalwood', name: 'Indian Sandalwood', canopy: 'round', foliage: 'deep', trunk: 'mid', leafSize: 2, unlockCost: 45, rarity: 'rare', blurb: 'fragrant, slow, tropical' },
  { id: 'acacia', name: 'Golden Acacia', canopy: 'umbrella', foliage: 'pale', trunk: 'warm', leafSize: 2, unlockCost: 35, rarity: 'common', blurb: 'golden, wide, dry' },
  { id: 'neem', name: 'Neem', canopy: 'round', foliage: 'bright', trunk: 'dark', leafSize: 2, unlockCost: 40, rarity: 'common', blurb: 'medicinal, hardy, tropical' },
  { id: 'banyan', name: 'Banyan', canopy: 'spreading', foliage: 'deep', trunk: 'grey', leafSize: 3, unlockCost: 70, rarity: 'rare', blurb: 'roots, wide, tropical' },
  { id: 'teak', name: 'Teak', canopy: 'round', foliage: 'bright', trunk: 'mid', leafSize: 3, unlockCost: 65, rarity: 'rare', blurb: 'strong, tall, monsoon' },
  { id: 'sal', name: 'Sal', canopy: 'column', foliage: 'deep', trunk: 'dark', leafSize: 2, unlockCost: 60, rarity: 'rare', blurb: 'tall, hardwood, dense' },
  { id: 'mango', name: 'Mango', canopy: 'round', foliage: 'deep', trunk: 'dark', leafSize: 3, unlockCost: 50, rarity: 'common', blurb: 'sweet, sturdy, tropical' },
  { id: 'coconut', name: 'Coconut Palm', canopy: 'fan', foliage: 'pale', trunk: 'grey', leafSize: 3, unlockCost: 45, rarity: 'common', blurb: 'tall, curved, coastal' },
  { id: 'peepal', name: 'Sacred Fig', canopy: 'spreading', foliage: 'bright', trunk: 'grey', leafSize: 2, unlockCost: 55, rarity: 'rare', blurb: 'wide, sacred, ancient' },
  { id: 'jamun', name: 'Java Plum', canopy: 'round', foliage: 'deep', trunk: 'dark', leafSize: 3, unlockCost: 40, rarity: 'common', blurb: 'purple, dense, tropical' },
  { id: 'gulmohar', name: 'Flame Tree', canopy: 'spreading', foliage: 'russet', trunk: 'mid', leafSize: 3, unlockCost: 75, rarity: 'legendary', blurb: 'red, wide, summer' },
  { id: 'amla', name: 'Indian Gooseberry', canopy: 'round', foliage: 'pale', trunk: 'grey', leafSize: 1, unlockCost: 35, rarity: 'common', blurb: 'sour, hardy, small' },
  { id: 'cassia', name: 'Golden Shower', canopy: 'spreading', foliage: 'gold', trunk: 'mid', leafSize: 2, unlockCost: 60, rarity: 'rare', blurb: 'yellow, wide, tropical' },
  { id: 'frangipani', name: 'Frangipani', canopy: 'umbrella', foliage: 'bright', trunk: 'grey', leafSize: 2, unlockCost: 55, rarity: 'rare', blurb: 'white, fragrant, thick' },
  { id: 'jackfruit', name: 'Jackfruit', canopy: 'round', foliage: 'deep', trunk: 'warm', leafSize: 3, unlockCost: 60, rarity: 'rare', blurb: 'large, dense, tropical' },
  { id: 'tamarind', name: 'Tamarind', canopy: 'spreading', foliage: 'pale', trunk: 'dark', leafSize: 2, unlockCost: 55, rarity: 'rare', blurb: 'sour, fine, old' },
  { id: 'arjun', name: 'Arjun', canopy: 'column', foliage: 'pale', trunk: 'mid', leafSize: 2, unlockCost: 50, rarity: 'common', blurb: 'river, pale, medicinal' },
  { id: 'ashoka', name: 'Ashoka', canopy: 'column', foliage: 'deep', trunk: 'dark', leafSize: 2, unlockCost: 45, rarity: 'common', blurb: 'narrow, red, garden' },
  { id: 'palash', name: 'Flame of the Forest', canopy: 'round', foliage: 'russet', trunk: 'mid', leafSize: 2, unlockCost: 65, rarity: 'rare', blurb: 'scarlet, dry, medium' },
  { id: 'neelam', name: 'Blue Gum', canopy: 'column', foliage: 'teal', trunk: 'grey', leafSize: 2, unlockCost: 70, rarity: 'rare', blurb: 'blue, tall, fast' },
  { id: 'kumkum', name: 'Kumkum Tree', canopy: 'round', foliage: 'bright', trunk: 'warm', leafSize: 2, unlockCost: 50, rarity: 'common', blurb: 'red, small, tropical' },
  { id: 'nilkanth', name: 'Neelkanth', canopy: 'spreading', foliage: 'teal', trunk: 'dark', leafSize: 3, unlockCost: 80, rarity: 'legendary', blurb: 'blue, rare, wide' },
  { id: 'devdar', name: 'Deodar Cedar', canopy: 'conical', foliage: 'cedar', trunk: 'dark', leafSize: 2, unlockCost: 65, rarity: 'rare', blurb: 'drooping, scented, alpine' },
  { id: 'chir', name: 'Chir Pine', canopy: 'conical', foliage: 'deep', trunk: 'rust', leafSize: 2, unlockCost: 55, rarity: 'common', blurb: 'needles, alpine, tall' },
  { id: 'deodar-pine', name: 'Kail Pine', canopy: 'conical', foliage: 'teal', trunk: 'mid', leafSize: 2, unlockCost: 60, rarity: 'rare', blurb: 'blue, alpine, conical' },
  { id: 'birch', name: 'Himalayan Birch', canopy: 'column', foliage: 'pale', trunk: 'soft', leafSize: 1, unlockCost: 50, rarity: 'rare', blurb: 'white, papery, alpine' },
  { id: 'willow', name: 'Weeping Willow', canopy: 'weeping', foliage: 'pale', trunk: 'mid', leafSize: 2, unlockCost: 55, rarity: 'rare', blurb: 'drooping, water, soft' },
  { id: 'poplar', name: 'Poplar', canopy: 'column', foliage: 'bright', trunk: 'pale', leafSize: 1, unlockCost: 40, rarity: 'common', blurb: 'tall, narrow, fast' },
  { id: 'maple', name: 'Sugar Maple', canopy: 'round', foliage: 'russet', trunk: 'mid', leafSize: 2, unlockCost: 60, rarity: 'rare', blurb: 'red, broad, sweet' },
  { id: 'oak', name: 'English Oak', canopy: 'round', foliage: 'deep', trunk: 'dark', leafSize: 3, unlockCost: 0, rarity: 'starter', blurb: 'strong, lobed, old' },
  { id: 'oak-red', name: 'Red Oak', canopy: 'round', foliage: 'russet', trunk: 'dark', leafSize: 3, unlockCost: 55, rarity: 'rare', blurb: 'pointed, red, sturdy' },
  { id: 'oak-white', name: 'White Oak', canopy: 'round', foliage: 'pale', trunk: 'grey', leafSize: 3, unlockCost: 60, rarity: 'rare', blurb: 'pale, round, old' },
  { id: 'beech', name: 'Beech', canopy: 'round', foliage: 'bright', trunk: 'grey', leafSize: 2, unlockCost: 50, rarity: 'common', blurb: 'smooth, copper, tall' },
  { id: 'ash', name: 'Ash', canopy: 'spreading', foliage: 'pale', trunk: 'grey', leafSize: 2, unlockCost: 50, rarity: 'common', blurb: 'grey, airy, tall' },
  { id: 'elm', name: 'Elm', canopy: 'round', foliage: 'deep', trunk: 'mid', leafSize: 2, unlockCost: 50, rarity: 'common', blurb: 'vase, rough, hardy' },
  { id: 'linden', name: 'Linden', canopy: 'round', foliage: 'bright', trunk: 'mid', leafSize: 2, unlockCost: 55, rarity: 'common', blurb: 'heart, fragrant, shade' },
  { id: 'hickory', name: 'Shagbark Hickory', canopy: 'round', foliage: 'gold', trunk: 'mid', leafSize: 2, unlockCost: 60, rarity: 'rare', blurb: 'shaggy, golden, strong' },
  { id: 'walnut', name: 'Black Walnut', canopy: 'round', foliage: 'deep', trunk: 'dark', leafSize: 2, unlockCost: 65, rarity: 'rare', blurb: 'dark, nuts, wide' },
  { id: 'chestnut', name: 'Chestnut', canopy: 'round', foliage: 'bright', trunk: 'mid', leafSize: 3, unlockCost: 60, rarity: 'rare', blurb: 'spiny, broad, large' },
  { id: 'sycamore', name: 'Sycamore', canopy: 'round', foliage: 'pale', trunk: 'pale', leafSize: 3, unlockCost: 55, rarity: 'common', blurb: 'patchy, large, fast' },
  { id: 'plane', name: 'Plane Tree', canopy: 'spreading', foliage: 'pale', trunk: 'pale', leafSize: 3, unlockCost: 60, rarity: 'rare', blurb: 'mottled, wide, urban' },
  { id: 'locust', name: 'Honey Locust', canopy: 'spreading', foliage: 'pale', trunk: 'mid', leafSize: 1, unlockCost: 50, rarity: 'common', blurb: 'fine, light, thorny' },
  { id: 'catalpa', name: 'Catalpa', canopy: 'round', foliage: 'bright', trunk: 'warm', leafSize: 3, unlockCost: 55, rarity: 'rare', blurb: 'large, white, broad' },
  { id: 'mulberry', name: 'Mulberry', canopy: 'round', foliage: 'bright', trunk: 'warm', leafSize: 2, unlockCost: 45, rarity: 'common', blurb: 'sweet, fast, shade' },
  { id: 'osage', name: 'Osage Orange', canopy: 'round', foliage: 'gold', trunk: 'rust', leafSize: 2, unlockCost: 60, rarity: 'rare', blurb: 'orange, thorny, tough' },
  { id: 'paulownia', name: 'Paulownia', canopy: 'spreading', foliage: 'bright', trunk: 'mid', leafSize: 3, unlockCost: 40, rarity: 'common', blurb: 'huge, fast, purple' },
  { id: 'mimosa', name: 'Silk Tree', canopy: 'umbrella', foliage: 'pale', trunk: 'mid', leafSize: 1, unlockCost: 55, rarity: 'rare', blurb: 'pink, feathery, small' },
  { id: 'jacaranda', name: 'Jacaranda', canopy: 'spreading', foliage: 'olive', trunk: 'grey', leafSize: 1, unlockCost: 80, rarity: 'legendary', blurb: 'violet, fern, spring' },
  { id: 'baobab', name: 'Baobab', canopy: 'umbrella', foliage: 'pale', trunk: 'grey', leafSize: 1, unlockCost: 120, rarity: 'legendary', blurb: 'thick, water, savanna' },
  { id: 'kapok', name: 'Kapok', canopy: 'umbrella', foliage: 'bright', trunk: 'grey', leafSize: 2, unlockCost: 90, rarity: 'legendary', blurb: 'buttress, silky, giant' },
  { id: 'ceiba', name: 'Silk-cotton Tree', canopy: 'spreading', foliage: 'bright', trunk: 'grey', leafSize: 2, unlockCost: 100, rarity: 'legendary', blurb: 'buttress, wide, giant' },
  { id: 'rubber', name: 'Rubber Tree', canopy: 'spreading', foliage: 'deep', trunk: 'grey', leafSize: 3, unlockCost: 55, rarity: 'rare', blurb: 'glossy, milky, tall' },
  { id: 'cork', name: 'Cork Oak', canopy: 'round', foliage: 'deep', trunk: 'warm', leafSize: 2, unlockCost: 65, rarity: 'rare', blurb: 'thick, evergreen, dry' },
  { id: 'olive', name: 'Olive', canopy: 'round', foliage: 'olive', trunk: 'grey', leafSize: 1, unlockCost: 70, rarity: 'rare', blurb: 'silver, slow, dry' },
  { id: 'cedar-atlas', name: 'Atlas Cedar', canopy: 'conical', foliage: 'teal', trunk: 'dark', leafSize: 2, unlockCost: 75, rarity: 'rare', blurb: 'blue, tiered, alpine' },
  { id: 'cedar-liban', name: 'Cedar of Lebanon', canopy: 'spreading', foliage: 'cedar', trunk: 'dark', leafSize: 2, unlockCost: 85, rarity: 'legendary', blurb: 'flat, wide, old' },
  { id: 'fir', name: 'Noble Fir', canopy: 'conical', foliage: 'cedar', trunk: 'dark', leafSize: 2, unlockCost: 60, rarity: 'rare', blurb: 'even, needles, alpine' },
  { id: 'spruce', name: 'Blue Spruce', canopy: 'conical', foliage: 'teal', trunk: 'dark', leafSize: 2, unlockCost: 65, rarity: 'rare', blurb: 'blue, conical, cold' },
  { id: 'douglas-fir', name: 'Douglas Fir', canopy: 'conical', foliage: 'deep', trunk: 'dark', leafSize: 2, unlockCost: 60, rarity: 'rare', blurb: 'tall, straight, dense' },
  { id: 'redwood', name: 'Coast Redwood', canopy: 'column', foliage: 'cedar', trunk: 'rust', leafSize: 2, unlockCost: 180, rarity: 'legendary', blurb: 'tallest, red, fog' },
  { id: 'sequoia', name: 'Giant Sequoia', canopy: 'column', foliage: 'cedar', trunk: 'rust', leafSize: 2, unlockCost: 190, rarity: 'legendary', blurb: 'massive, thick, old' },
  { id: 'cypress', name: 'Cypress', canopy: 'column', foliage: 'cedar', trunk: 'dark', leafSize: 1, unlockCost: 55, rarity: 'rare', blurb: 'narrow, evergreen, dry' },
  { id: 'juniper', name: 'Juniper', canopy: 'conical', foliage: 'cedar', trunk: 'dark', leafSize: 1, unlockCost: 50, rarity: 'common', blurb: 'cones, tough, cold' },
  { id: 'yew', name: 'Yew', canopy: 'spreading', foliage: 'deep', trunk: 'dark', leafSize: 1, unlockCost: 70, rarity: 'rare', blurb: 'dark, dense, old' },
  { id: 'ginkgo', name: 'Ginkgo', canopy: 'column', foliage: 'gold', trunk: 'mid', leafSize: 2, unlockCost: 90, rarity: 'legendary', blurb: 'fan, golden, ancient' },
  { id: 'tulip', name: 'Tulip Tree', canopy: 'column', foliage: 'bright', trunk: 'mid', leafSize: 2, unlockCost: 60, rarity: 'rare', blurb: 'tulip, tall, straight' },
  { id: 'magnolia', name: 'Magnolia', canopy: 'round', foliage: 'deep', trunk: 'grey', leafSize: 3, unlockCost: 75, rarity: 'rare', blurb: 'white, glossy, garden' },
  { id: 'dogwood', name: 'Flowering Dogwood', canopy: 'spreading', foliage: 'bloom', trunk: 'dark', leafSize: 2, unlockCost: 65, rarity: 'rare', blurb: 'spring, red, small' },
  { id: 'cherry', name: 'Spring Cherry', canopy: 'round', foliage: 'bloom', trunk: 'dark', leafSize: 2, unlockCost: 50, rarity: 'rare', blurb: 'pink, fruit, spring' },
  { id: 'apple', name: 'Apple', canopy: 'round', foliage: 'bright', trunk: 'mid', leafSize: 2, unlockCost: 45, rarity: 'common', blurb: 'fruit, blossom, orchard' },
  { id: 'pear', name: 'Pear', canopy: 'column', foliage: 'pale', trunk: 'mid', leafSize: 2, unlockCost: 50, rarity: 'common', blurb: 'fruit, white, orchard' },
  { id: 'plum', name: 'Plum', canopy: 'round', foliage: 'wine', trunk: 'dark', leafSize: 2, unlockCost: 55, rarity: 'rare', blurb: 'fruit, early, orchard' },
  { id: 'peach', name: 'Peach', canopy: 'round', foliage: 'bright', trunk: 'mid', leafSize: 2, unlockCost: 45, rarity: 'common', blurb: 'sweet, pink, warm' },
  { id: 'fig', name: 'Fig', canopy: 'round', foliage: 'deep', trunk: 'grey', leafSize: 3, unlockCost: 55, rarity: 'rare', blurb: 'sweet, broad, warm' },
  { id: 'pomegranate', name: 'Pomegranate', canopy: 'round', foliage: 'bright', trunk: 'warm', leafSize: 1, unlockCost: 45, rarity: 'common', blurb: 'red, glossy, dry' },
  { id: 'quince', name: 'Quince', canopy: 'spreading', foliage: 'pale', trunk: 'warm', leafSize: 2, unlockCost: 55, rarity: 'rare', blurb: 'hard, pale, small' },
  { id: 'medlar', name: 'Medlar', canopy: 'spreading', foliage: 'bright', trunk: 'mid', leafSize: 2, unlockCost: 60, rarity: 'rare', blurb: 'brown, late, small' },
  { id: 'hazel', name: 'Hazel', canopy: 'round', foliage: 'bright', trunk: 'mid', leafSize: 1, unlockCost: 45, rarity: 'common', blurb: 'nuts, bushy, small' },
  { id: 'chestnut-horse', name: 'Horse Chestnut', canopy: 'round', foliage: 'pale', trunk: 'dark', leafSize: 3, unlockCost: 55, rarity: 'common', blurb: 'large, white, broad' },
  { id: 'rowan', name: 'Rowan', canopy: 'column', foliage: 'bright', trunk: 'pale', leafSize: 1, unlockCost: 50, rarity: 'common', blurb: 'red, feathery, hardy' },
  { id: 'alder', name: 'Alder', canopy: 'column', foliage: 'pale', trunk: 'dark', leafSize: 1, unlockCost: 45, rarity: 'common', blurb: 'river, fast, moist' },
  { id: 'birch-silver', name: 'Silver Birch', canopy: 'column', foliage: 'pale', trunk: 'soft', leafSize: 1, unlockCost: 50, rarity: 'rare', blurb: 'white, drooping, fast' },
  { id: 'hornbeam', name: 'Hornbeam', canopy: 'round', foliage: 'bright', trunk: 'grey', leafSize: 2, unlockCost: 50, rarity: 'common', blurb: 'hard, dense, hedge' },
  { id: 'larch', name: 'Larch', canopy: 'conical', foliage: 'gold', trunk: 'warm', leafSize: 1, unlockCost: 55, rarity: 'rare', blurb: 'falling, cones, cold' },
  { id: 'sweetgum', name: 'Sweetgum', canopy: 'conical', foliage: 'russet', trunk: 'mid', leafSize: 2, unlockCost: 70, rarity: 'rare', blurb: 'star, red, resin' },
  { id: 'palm-date', name: 'Date Palm', canopy: 'fan', foliage: 'pale', trunk: 'warm', leafSize: 3, unlockCost: 60, rarity: 'common', blurb: 'sweet, tall, desert' },
  { id: 'palm-areca', name: 'Areca Palm', canopy: 'fan', foliage: 'teal', trunk: 'pale', leafSize: 3, unlockCost: 55, rarity: 'common', blurb: 'feathery, slender, tropical' },
  { id: 'yucca', name: 'Yucca', canopy: 'fan', foliage: 'cedar', trunk: 'grey', leafSize: 2, unlockCost: 50, rarity: 'common', blurb: 'sword, dry, spikes' },
  { id: 'dragon-tree', name: 'Dragon Tree', canopy: 'umbrella', foliage: 'cedar', trunk: 'grey', leafSize: 2, unlockCost: 120, rarity: 'legendary', blurb: 'red, thick, island' },
  { id: 'bottle', name: 'Bottle Tree', canopy: 'round', foliage: 'pale', trunk: 'grey', leafSize: 1, unlockCost: 95, rarity: 'legendary', blurb: 'swollen, water, dry' },
  { id: 'boab', name: 'Australian Baobab', canopy: 'umbrella', foliage: 'pale', trunk: 'grey', leafSize: 1, unlockCost: 115, rarity: 'legendary', blurb: 'bottle, dry, outback' },
  { id: 'eucalyptus', name: 'Eucalyptus', canopy: 'column', foliage: 'teal', trunk: 'pale', leafSize: 2, unlockCost: 55, rarity: 'common', blurb: 'blue, fast, scented' },
  { id: 'gum-red', name: 'Red Gum', canopy: 'spreading', foliage: 'pale', trunk: 'rust', leafSize: 2, unlockCost: 70, rarity: 'rare', blurb: 'red, tall, river' },
  { id: 'wattle', name: 'Golden Wattle', canopy: 'round', foliage: 'gold', trunk: 'mid', leafSize: 1, unlockCost: 45, rarity: 'common', blurb: 'golden, fast, outback' },
  { id: 'banksia', name: 'Banksia', canopy: 'column', foliage: 'olive', trunk: 'mid', leafSize: 2, unlockCost: 65, rarity: 'rare', blurb: 'cone, leathery, outback' },
  { id: 'pohutukawa', name: 'Pohutukawa', canopy: 'spreading', foliage: 'bright', trunk: 'dark', leafSize: 2, unlockCost: 85, rarity: 'legendary', blurb: "New Zealand's crimson Christmas tree." },
  { id: 'manuka', name: 'Manuka', canopy: 'round', foliage: 'pale', trunk: 'dark', leafSize: 1, unlockCost: 55, rarity: 'rare', blurb: 'small, honey, hardy' },
  { id: 'kauri', name: 'Kauri', canopy: 'column', foliage: 'cedar', trunk: 'grey', leafSize: 2, unlockCost: 130, rarity: 'legendary', blurb: 'huge, old, evergreen' },
  { id: 'ironwood', name: 'Ironwood', canopy: 'round', foliage: 'deep', trunk: 'dark', leafSize: 1, unlockCost: 90, rarity: 'rare', blurb: 'hard, dense, slow' },
  { id: 'mesquite', name: 'Mesquite', canopy: 'spreading', foliage: 'pale', trunk: 'dark', leafSize: 1, unlockCost: 65, rarity: 'rare', blurb: 'sweet, thorny, desert' },
  { id: 'palo-verde', name: 'Palo Verde', canopy: 'spreading', foliage: 'pale', trunk: 'soft', leafSize: 1, unlockCost: 75, rarity: 'rare', blurb: 'green, tiny, desert' },
])

// Lookup helpers (renderers + shops)
export const SPECIES_BY_ID = Object.freeze(
  Object.fromEntries(SPECIES.map((s) => [s.id, s])),
)
export const DEFAULT_SPECIES_ID = 'oak'
export function getSpecies(id) {
  return SPECIES_BY_ID[id] || SPECIES_BY_ID[DEFAULT_SPECIES_ID]
}
// Withered variant — a tree that didn't take root (abandoned session). Both
// renderers resolve the same desaturated palette here so a dead tree reads as
// distinct from a living one regardless of species.
const WITHERED_FOLIAGE = Object.freeze({ base: '#9aa596', hl: '#adb7a8', dark: '#7c887a' })
const WITHERED_TRUNK = Object.freeze({ base: '#6e6259', hl: '#7a6f65', dark: '#5a5048' })

// ── Morphology detail (leaf, bark, branch, silhouette) ───────────────────
// Derived deterministically from each species' existing traits plus a stable
// hash of its id, so all 100+ species gain distinct anatomy without hand-editing
// every catalog entry. Both renderers read this same object.
function hashId(id) {
  let h = 2166136261
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i)
    h = Math.imul(h, 16777619) >>> 0
  }
  return h >>> 0
}

const LEAF_SHAPES = new Set(['oak', 'maple', 'oak-red', 'oak-white', 'sycamore', 'plane'])
const HEART_LEAVES = new Set(['beech', 'linden', 'catalpa', 'paulownia', 'tulip', 'dogwood', 'magnolia', 'redbud'])
const BARK_BY_TRUNK = Object.freeze({
  soft: 'peeling', pale: 'smooth', grey: 'smooth', mid: 'furrowed',
  dark: 'plated', warm: 'shaggy', rust: 'shaggy',
})
const HABIT_BY_CANOPY = Object.freeze({
  round: 'decurrent', spreading: 'spreading', column: 'fastigiate', conical: 'tiered',
  weeping: 'pendulous', umbrella: 'vase', fan: 'palmate',
})
const CROWN_RATIO = { round: 0.9, spreading: 1.35, column: 0.48, conical: 0.62, weeping: 1.05, umbrella: 1.3, fan: 0.85 }
const BRANCH_ANGLE = { round: 42, spreading: 58, column: 24, conical: 64, weeping: 78, umbrella: 52, fan: 70 }
const BRANCH_SPREAD = { round: 0.72, spreading: 1.0, column: 0.4, conical: 0.68, weeping: 0.78, umbrella: 0.95, fan: 0.85 }
const BARK_THICKNESS = { soft: 0.72, pale: 0.88, grey: 0.95, mid: 1.05, dark: 1.2, warm: 1.1, rust: 1.18 }

const FORM_BY_ID = Object.freeze({
  baobab: 'baobab', kapok: 'buttress', ceiba: 'buttress', kauri: 'buttress',
  willow: 'willow', banyan: 'banyan', peepal: 'banyan', birch: 'birch',
  acacia: 'umbrella',
  gulmohar: 'flowering', palash: 'flowering', cassia: 'flowering', jacaranda: 'flowering',
  dogwood: 'flowering', frangipani: 'flowering', magnolia: 'flowering',
})
const FLOWER_COLORS = Object.freeze({
  gulmohar: '#e2582f', palash: '#e2582f', cassia: '#f1c232', jacaranda: '#8f7ad1',
  dogwood: '#f4c2c2', frangipani: '#fff7ef', magnolia: '#fbf7ef',
})

export function speciesDetail(id) {
  const s = getSpecies(id)
  const seed = hashId(s.id)
  const habit = HABIT_BY_CANOPY[s.canopy] || 'decurrent'
  const branchAngle = Math.round(BRANCH_ANGLE[s.canopy] + (seed % 7) - 3)
  const form = FORM_BY_ID[s.id]
    || (s.canopy === 'fan' ? 'palm'
      : s.foliage === 'bloom' ? 'flowering'
        : s.canopy === 'conical' || s.foliage === 'cedar' || ['redwood', 'sequoia'].includes(s.id) ? 'conifer'
          : s.canopy === 'column' ? 'columnar' : 'broadleaf')
  const flowerColor = FLOWER_COLORS[s.id] || (s.foliage === 'bloom' ? '#f4c2c2' : null)
  const leafShape = form === 'palm' ? 'frond'
    : form === 'conifer' ? 'needle'
      : form === 'flowering' && ['cassia', 'jacaranda', 'gulmohar', 'palash'].includes(s.id) ? 'broad'
        : s.canopy === 'fan' ? 'frond'
          : s.canopy === 'conical' || s.foliage === 'cedar' ? 'needle'
            : LEAF_SHAPES.has(s.id) ? 'lobed'
              : HEART_LEAVES.has(s.id) ? 'heart' : 'broad'
  return {
    seed: seed % 997,
    form,
    flowerColor,
    silhouette: {
      family: s.canopy,
      habit,
      crownRatio: CROWN_RATIO[s.canopy] || 0.9,
      apex: s.canopy === 'conical' ? 'pointed' : s.canopy === 'column' ? 'narrow' : s.canopy === 'umbrella' ? 'flat-topped' : 'rounded',
    },
    leaf: {
      shape: leafShape,
      arrangement: s.canopy === 'conical' ? 'whorled' : ['spreading', 'umbrella'].includes(s.canopy) ? 'alternate' : (seed % 2 ? 'opposite' : 'alternate'),
      density: s.leafSize >= 3 ? 'dense' : s.leafSize === 2 ? 'moderate' : 'sparse',
      edge: leafShape === 'needle' || leafShape === 'frond' ? 'smooth' : leafShape === 'lobed' ? 'lobed' : (hashId(s.id + 'edge') % 3 === 0 ? 'serrated' : 'smooth'),
      clusters: 6 + s.leafSize * 5,
      accent: FOLIAGE_THEMES[s.foliage].hl,
    },
    bark: {
      texture: BARK_BY_TRUNK[s.trunk] || 'furrowed',
      ridges: 3 + (seed % 5),
      thickness: BARK_THICKNESS[s.trunk] || 1,
      base: TRUNK_THEMES[s.trunk].base,
      highlight: TRUNK_THEMES[s.trunk].hl,
      furrow: TRUNK_THEMES[s.trunk].dark,
    },
    branches: {
      habit,
      tiers: s.canopy === 'conical' ? 4 + (seed % 3) : s.canopy === 'column' ? 5 : 3 + (seed % 3),
      angleDeg: Math.max(18, Math.min(80, branchAngle)),
      spread: BRANCH_SPREAD[s.canopy] || 0.72,
      droop: s.canopy === 'weeping' ? 0.75 : 0.12,
    },
  }
}

// Visual resolution for a species — the single source both renderers consume.
export function speciesVisual(id, { withered = false } = {}) {
  const s = getSpecies(id)
  return {
    id: s.id,
    name: s.name,
    canopy: CANOPY[s.canopy].family,
    sway: CANOPY[s.canopy].sway,
    foliage: withered ? WITHERED_FOLIAGE : FOLIAGE_THEMES[s.foliage],
    trunk: withered ? WITHERED_TRUNK : TRUNK_THEMES[s.trunk],
    leafSize: s.leafSize,
    detail: speciesDetail(s.id),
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
