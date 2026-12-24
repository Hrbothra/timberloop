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
// Each theme carries a full light → shadow ramp. `base`, `hl` and `dark` stay
// backwards compatible; `deep` and `light` add depth layers for the renderer.
export const FOLIAGE_THEMES = Object.freeze({
  deep:   { deep: '#184a2a', base: '#2e8c47', hl: '#3fa35a', dark: '#1f6b33', light: '#6fbd80' },
  bright: { deep: '#1c532a', base: '#3f9c52', hl: '#57b366', dark: '#2c7a3c', light: '#86cf90' },
  pale:   { deep: '#436d35', base: '#74a85f', hl: '#8dbf7a', dark: '#5c8f4b', light: '#b9daa8' },
  gold:   { deep: '#785c1a', base: '#c9a03a', hl: '#ddb851', dark: '#a8842c', light: '#f1da8a' },
  russet: { deep: '#683818', base: '#b26a3a', hl: '#c9824c', dark: '#92522a', light: '#e3a877' },
  olive:  { deep: '#44441b', base: '#7a7a3a', hl: '#90904c', dark: '#5f5f2a', light: '#b6b679' },
  teal:   { deep: '#134a4a', base: '#2f8f8f', hl: '#42a8a8', dark: '#1f6f6f', light: '#79cbc7' },
  wine:   { deep: '#421d2a', base: '#7a3a52', hl: '#92506a', dark: '#5f2a3c', light: '#bb819a' },
  cedar:  { deep: '#113026', base: '#2f5f4f', hl: '#3f7a5f', dark: '#1f473a', light: '#6fa88b' },
  bloom:  { deep: '#c2747e', base: '#f4c2c2', hl: '#f7dada', dark: '#e09a9a', light: '#fdf1ec' }, // blossom
})

export const TRUNK_THEMES = Object.freeze({
  pale:  { base: '#b5956a', hl: '#c8ab82', dark: '#9a7c54', light: '#dfc4a0' },
  mid:   { base: '#8b6b4e', hl: '#a0805f', dark: '#6f5238', light: '#c0a283' },
  dark:  { base: '#5c4736', hl: '#6f5a46', dark: '#463224', light: '#8f7862' },
  grey:  { base: '#9a9690', hl: '#aea9a2', dark: '#7c7872', light: '#d0ccc5' },
  warm:  { base: '#a4773f', hl: '#bd8f54', dark: '#7d5a2a', light: '#dcb27b' },
  rust:  { base: '#8a4630', hl: '#a55c40', dark: '#6a3322', light: '#c98468' },
  soft:  { base: '#d9cfc2', hl: '#e6ddd2', dark: '#bfb3a2', light: '#f4efe8' },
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
  { id: 'sandalwood', name: 'Indian Sandalwood', canopy: 'round', foliage: 'deep', trunk: 'mid', leafSize: 2, unlockCost: 225, rarity: 'rare', blurb: 'fragrant, slow, tropical' },
  { id: 'acacia', name: 'Golden Acacia', canopy: 'umbrella', foliage: 'pale', trunk: 'warm', leafSize: 2, unlockCost: 175, rarity: 'common', blurb: 'golden, wide, dry' },
  { id: 'neem', name: 'Neem', canopy: 'round', foliage: 'bright', trunk: 'dark', leafSize: 2, unlockCost: 200, rarity: 'common', blurb: 'medicinal, hardy, tropical' },
  { id: 'banyan', name: 'Banyan', canopy: 'spreading', foliage: 'deep', trunk: 'grey', leafSize: 3, unlockCost: 350, rarity: 'rare', blurb: 'roots, wide, tropical' },
  { id: 'teak', name: 'Teak', canopy: 'round', foliage: 'bright', trunk: 'mid', leafSize: 3, unlockCost: 325, rarity: 'rare', blurb: 'strong, tall, monsoon' },
  { id: 'sal', name: 'Sal', canopy: 'column', foliage: 'deep', trunk: 'dark', leafSize: 2, unlockCost: 300, rarity: 'rare', blurb: 'tall, hardwood, dense' },
  { id: 'mango', name: 'Mango', canopy: 'round', foliage: 'deep', trunk: 'dark', leafSize: 3, unlockCost: 250, rarity: 'common', blurb: 'sweet, sturdy, tropical' },
  { id: 'coconut', name: 'Coconut Palm', canopy: 'fan', foliage: 'pale', trunk: 'grey', leafSize: 3, unlockCost: 225, rarity: 'common', blurb: 'tall, curved, coastal' },
  { id: 'peepal', name: 'Sacred Fig', canopy: 'spreading', foliage: 'bright', trunk: 'grey', leafSize: 2, unlockCost: 275, rarity: 'rare', blurb: 'wide, sacred, ancient' },
  { id: 'jamun', name: 'Java Plum', canopy: 'round', foliage: 'deep', trunk: 'dark', leafSize: 3, unlockCost: 200, rarity: 'common', blurb: 'purple, dense, tropical' },
  { id: 'gulmohar', name: 'Flame Tree', canopy: 'spreading', foliage: 'russet', trunk: 'mid', leafSize: 3, unlockCost: 375, rarity: 'legendary', blurb: 'red, wide, summer' },
  { id: 'amla', name: 'Indian Gooseberry', canopy: 'round', foliage: 'pale', trunk: 'grey', leafSize: 1, unlockCost: 175, rarity: 'common', blurb: 'sour, hardy, small' },
  { id: 'cassia', name: 'Golden Shower', canopy: 'spreading', foliage: 'gold', trunk: 'mid', leafSize: 2, unlockCost: 300, rarity: 'rare', blurb: 'yellow, wide, tropical' },
  { id: 'frangipani', name: 'Frangipani', canopy: 'umbrella', foliage: 'bright', trunk: 'grey', leafSize: 2, unlockCost: 275, rarity: 'rare', blurb: 'white, fragrant, thick' },
  { id: 'jackfruit', name: 'Jackfruit', canopy: 'round', foliage: 'deep', trunk: 'warm', leafSize: 3, unlockCost: 300, rarity: 'rare', blurb: 'large, dense, tropical' },
  { id: 'tamarind', name: 'Tamarind', canopy: 'spreading', foliage: 'pale', trunk: 'dark', leafSize: 2, unlockCost: 275, rarity: 'rare', blurb: 'sour, fine, old' },
  { id: 'arjun', name: 'Arjun', canopy: 'column', foliage: 'pale', trunk: 'mid', leafSize: 2, unlockCost: 250, rarity: 'common', blurb: 'river, pale, medicinal' },
  { id: 'ashoka', name: 'Ashoka', canopy: 'column', foliage: 'deep', trunk: 'dark', leafSize: 2, unlockCost: 225, rarity: 'common', blurb: 'narrow, red, garden' },
  { id: 'palash', name: 'Flame of the Forest', canopy: 'round', foliage: 'russet', trunk: 'mid', leafSize: 2, unlockCost: 325, rarity: 'rare', blurb: 'scarlet, dry, medium' },
  { id: 'neelam', name: 'Blue Gum', canopy: 'column', foliage: 'teal', trunk: 'grey', leafSize: 2, unlockCost: 350, rarity: 'rare', blurb: 'blue, tall, fast' },
  { id: 'kumkum', name: 'Kumkum Tree', canopy: 'round', foliage: 'bright', trunk: 'warm', leafSize: 2, unlockCost: 250, rarity: 'common', blurb: 'red, small, tropical' },
  { id: 'nilkanth', name: 'Neelkanth', canopy: 'spreading', foliage: 'teal', trunk: 'dark', leafSize: 3, unlockCost: 400, rarity: 'legendary', blurb: 'blue, rare, wide' },
  { id: 'devdar', name: 'Deodar Cedar', canopy: 'conical', foliage: 'cedar', trunk: 'dark', leafSize: 2, unlockCost: 325, rarity: 'rare', blurb: 'drooping, scented, alpine' },
  { id: 'chir', name: 'Chir Pine', canopy: 'conical', foliage: 'deep', trunk: 'rust', leafSize: 2, unlockCost: 275, rarity: 'common', blurb: 'needles, alpine, tall' },
  { id: 'deodar-pine', name: 'Kail Pine', canopy: 'conical', foliage: 'teal', trunk: 'mid', leafSize: 2, unlockCost: 300, rarity: 'rare', blurb: 'blue, alpine, conical' },
  { id: 'birch', name: 'Himalayan Birch', canopy: 'column', foliage: 'pale', trunk: 'soft', leafSize: 1, unlockCost: 250, rarity: 'rare', blurb: 'white, papery, alpine' },
  { id: 'willow', name: 'Weeping Willow', canopy: 'weeping', foliage: 'pale', trunk: 'mid', leafSize: 2, unlockCost: 275, rarity: 'rare', blurb: 'drooping, water, soft' },
  { id: 'poplar', name: 'Poplar', canopy: 'column', foliage: 'bright', trunk: 'pale', leafSize: 1, unlockCost: 200, rarity: 'common', blurb: 'tall, narrow, fast' },
  { id: 'maple', name: 'Sugar Maple', canopy: 'round', foliage: 'russet', trunk: 'mid', leafSize: 2, unlockCost: 300, rarity: 'rare', blurb: 'red, broad, sweet' },
  { id: 'oak', name: 'English Oak', canopy: 'round', foliage: 'deep', trunk: 'dark', leafSize: 3, unlockCost: 0, rarity: 'starter', blurb: 'strong, lobed, old' },
  { id: 'oak-red', name: 'Red Oak', canopy: 'round', foliage: 'russet', trunk: 'dark', leafSize: 3, unlockCost: 275, rarity: 'rare', blurb: 'pointed, red, sturdy' },
  { id: 'oak-white', name: 'White Oak', canopy: 'round', foliage: 'pale', trunk: 'grey', leafSize: 3, unlockCost: 300, rarity: 'rare', blurb: 'pale, round, old' },
  { id: 'beech', name: 'Beech', canopy: 'round', foliage: 'bright', trunk: 'grey', leafSize: 2, unlockCost: 250, rarity: 'common', blurb: 'smooth, copper, tall' },
  { id: 'ash', name: 'Ash', canopy: 'spreading', foliage: 'pale', trunk: 'grey', leafSize: 2, unlockCost: 250, rarity: 'common', blurb: 'grey, airy, tall' },
  { id: 'elm', name: 'Elm', canopy: 'round', foliage: 'deep', trunk: 'mid', leafSize: 2, unlockCost: 250, rarity: 'common', blurb: 'vase, rough, hardy' },
  { id: 'linden', name: 'Linden', canopy: 'round', foliage: 'bright', trunk: 'mid', leafSize: 2, unlockCost: 275, rarity: 'common', blurb: 'heart, fragrant, shade' },
  { id: 'hickory', name: 'Shagbark Hickory', canopy: 'round', foliage: 'gold', trunk: 'mid', leafSize: 2, unlockCost: 300, rarity: 'rare', blurb: 'shaggy, golden, strong' },
  { id: 'walnut', name: 'Black Walnut', canopy: 'round', foliage: 'deep', trunk: 'dark', leafSize: 2, unlockCost: 325, rarity: 'rare', blurb: 'dark, nuts, wide' },
  { id: 'chestnut', name: 'Chestnut', canopy: 'round', foliage: 'bright', trunk: 'mid', leafSize: 3, unlockCost: 300, rarity: 'rare', blurb: 'spiny, broad, large' },
  { id: 'sycamore', name: 'Sycamore', canopy: 'round', foliage: 'pale', trunk: 'pale', leafSize: 3, unlockCost: 275, rarity: 'common', blurb: 'patchy, large, fast' },
  { id: 'plane', name: 'Plane Tree', canopy: 'spreading', foliage: 'pale', trunk: 'pale', leafSize: 3, unlockCost: 300, rarity: 'rare', blurb: 'mottled, wide, urban' },
  { id: 'locust', name: 'Honey Locust', canopy: 'spreading', foliage: 'pale', trunk: 'mid', leafSize: 1, unlockCost: 250, rarity: 'common', blurb: 'fine, light, thorny' },
  { id: 'catalpa', name: 'Catalpa', canopy: 'round', foliage: 'bright', trunk: 'warm', leafSize: 3, unlockCost: 275, rarity: 'rare', blurb: 'large, white, broad' },
  { id: 'mulberry', name: 'Mulberry', canopy: 'round', foliage: 'bright', trunk: 'warm', leafSize: 2, unlockCost: 225, rarity: 'common', blurb: 'sweet, fast, shade' },
  { id: 'osage', name: 'Osage Orange', canopy: 'round', foliage: 'gold', trunk: 'rust', leafSize: 2, unlockCost: 300, rarity: 'rare', blurb: 'orange, thorny, tough' },
  { id: 'paulownia', name: 'Paulownia', canopy: 'spreading', foliage: 'bright', trunk: 'mid', leafSize: 3, unlockCost: 200, rarity: 'common', blurb: 'huge, fast, purple' },
  { id: 'mimosa', name: 'Silk Tree', canopy: 'umbrella', foliage: 'pale', trunk: 'mid', leafSize: 1, unlockCost: 275, rarity: 'rare', blurb: 'pink, feathery, small' },
  { id: 'jacaranda', name: 'Jacaranda', canopy: 'spreading', foliage: 'olive', trunk: 'grey', leafSize: 1, unlockCost: 400, rarity: 'legendary', blurb: 'violet, fern, spring' },
  { id: 'baobab', name: 'Baobab', canopy: 'umbrella', foliage: 'pale', trunk: 'grey', leafSize: 1, unlockCost: 600, rarity: 'legendary', blurb: 'thick, water, savanna' },
  { id: 'kapok', name: 'Kapok', canopy: 'umbrella', foliage: 'bright', trunk: 'grey', leafSize: 2, unlockCost: 450, rarity: 'legendary', blurb: 'buttress, silky, giant' },
  { id: 'ceiba', name: 'Silk-cotton Tree', canopy: 'spreading', foliage: 'bright', trunk: 'grey', leafSize: 2, unlockCost: 500, rarity: 'legendary', blurb: 'buttress, wide, giant' },
  { id: 'rubber', name: 'Rubber Tree', canopy: 'spreading', foliage: 'deep', trunk: 'grey', leafSize: 3, unlockCost: 275, rarity: 'rare', blurb: 'glossy, milky, tall' },
  { id: 'cork', name: 'Cork Oak', canopy: 'round', foliage: 'deep', trunk: 'warm', leafSize: 2, unlockCost: 325, rarity: 'rare', blurb: 'thick, evergreen, dry' },
  { id: 'olive', name: 'Olive', canopy: 'round', foliage: 'olive', trunk: 'grey', leafSize: 1, unlockCost: 350, rarity: 'rare', blurb: 'silver, slow, dry' },
  { id: 'cedar-atlas', name: 'Atlas Cedar', canopy: 'conical', foliage: 'teal', trunk: 'dark', leafSize: 2, unlockCost: 375, rarity: 'rare', blurb: 'blue, tiered, alpine' },
  { id: 'cedar-liban', name: 'Cedar of Lebanon', canopy: 'spreading', foliage: 'cedar', trunk: 'dark', leafSize: 2, unlockCost: 425, rarity: 'legendary', blurb: 'flat, wide, old' },
  { id: 'fir', name: 'Noble Fir', canopy: 'conical', foliage: 'cedar', trunk: 'dark', leafSize: 2, unlockCost: 300, rarity: 'rare', blurb: 'even, needles, alpine' },
  { id: 'spruce', name: 'Blue Spruce', canopy: 'conical', foliage: 'teal', trunk: 'dark', leafSize: 2, unlockCost: 325, rarity: 'rare', blurb: 'blue, conical, cold' },
  { id: 'douglas-fir', name: 'Douglas Fir', canopy: 'conical', foliage: 'deep', trunk: 'dark', leafSize: 2, unlockCost: 300, rarity: 'rare', blurb: 'tall, straight, dense' },
  { id: 'redwood', name: 'Coast Redwood', canopy: 'column', foliage: 'cedar', trunk: 'rust', leafSize: 2, unlockCost: 900, rarity: 'legendary', blurb: 'tallest, red, fog' },
  { id: 'sequoia', name: 'Giant Sequoia', canopy: 'column', foliage: 'cedar', trunk: 'rust', leafSize: 2, unlockCost: 950, rarity: 'legendary', blurb: 'massive, thick, old' },
  { id: 'cypress', name: 'Cypress', canopy: 'column', foliage: 'cedar', trunk: 'dark', leafSize: 1, unlockCost: 275, rarity: 'rare', blurb: 'narrow, evergreen, dry' },
  { id: 'juniper', name: 'Juniper', canopy: 'conical', foliage: 'cedar', trunk: 'dark', leafSize: 1, unlockCost: 250, rarity: 'common', blurb: 'cones, tough, cold' },
  { id: 'yew', name: 'Yew', canopy: 'spreading', foliage: 'deep', trunk: 'dark', leafSize: 1, unlockCost: 350, rarity: 'rare', blurb: 'dark, dense, old' },
  { id: 'ginkgo', name: 'Ginkgo', canopy: 'column', foliage: 'gold', trunk: 'mid', leafSize: 2, unlockCost: 450, rarity: 'legendary', blurb: 'fan, golden, ancient' },
  { id: 'tulip', name: 'Tulip Tree', canopy: 'column', foliage: 'bright', trunk: 'mid', leafSize: 2, unlockCost: 300, rarity: 'rare', blurb: 'tulip, tall, straight' },
  { id: 'magnolia', name: 'Magnolia', canopy: 'round', foliage: 'deep', trunk: 'grey', leafSize: 3, unlockCost: 375, rarity: 'rare', blurb: 'white, glossy, garden' },
  { id: 'dogwood', name: 'Flowering Dogwood', canopy: 'spreading', foliage: 'bloom', trunk: 'dark', leafSize: 2, unlockCost: 325, rarity: 'rare', blurb: 'spring, red, small' },
  { id: 'cherry', name: 'Spring Cherry', canopy: 'round', foliage: 'bloom', trunk: 'dark', leafSize: 2, unlockCost: 250, rarity: 'rare', blurb: 'pink, fruit, spring' },
  { id: 'apple', name: 'Apple', canopy: 'round', foliage: 'bright', trunk: 'mid', leafSize: 2, unlockCost: 225, rarity: 'common', blurb: 'fruit, blossom, orchard' },
  { id: 'pear', name: 'Pear', canopy: 'column', foliage: 'pale', trunk: 'mid', leafSize: 2, unlockCost: 250, rarity: 'common', blurb: 'fruit, white, orchard' },
  { id: 'plum', name: 'Plum', canopy: 'round', foliage: 'wine', trunk: 'dark', leafSize: 2, unlockCost: 275, rarity: 'rare', blurb: 'fruit, early, orchard' },
  { id: 'peach', name: 'Peach', canopy: 'round', foliage: 'bright', trunk: 'mid', leafSize: 2, unlockCost: 225, rarity: 'common', blurb: 'sweet, pink, warm' },
  { id: 'fig', name: 'Fig', canopy: 'round', foliage: 'deep', trunk: 'grey', leafSize: 3, unlockCost: 275, rarity: 'rare', blurb: 'sweet, broad, warm' },
  { id: 'pomegranate', name: 'Pomegranate', canopy: 'round', foliage: 'bright', trunk: 'warm', leafSize: 1, unlockCost: 225, rarity: 'common', blurb: 'red, glossy, dry' },
  { id: 'quince', name: 'Quince', canopy: 'spreading', foliage: 'pale', trunk: 'warm', leafSize: 2, unlockCost: 275, rarity: 'rare', blurb: 'hard, pale, small' },
  { id: 'medlar', name: 'Medlar', canopy: 'spreading', foliage: 'bright', trunk: 'mid', leafSize: 2, unlockCost: 300, rarity: 'rare', blurb: 'brown, late, small' },
  { id: 'hazel', name: 'Hazel', canopy: 'round', foliage: 'bright', trunk: 'mid', leafSize: 1, unlockCost: 225, rarity: 'common', blurb: 'nuts, bushy, small' },
  { id: 'chestnut-horse', name: 'Horse Chestnut', canopy: 'round', foliage: 'pale', trunk: 'dark', leafSize: 3, unlockCost: 275, rarity: 'common', blurb: 'large, white, broad' },
  { id: 'rowan', name: 'Rowan', canopy: 'column', foliage: 'bright', trunk: 'pale', leafSize: 1, unlockCost: 250, rarity: 'common', blurb: 'red, feathery, hardy' },
  { id: 'alder', name: 'Alder', canopy: 'column', foliage: 'pale', trunk: 'dark', leafSize: 1, unlockCost: 225, rarity: 'common', blurb: 'river, fast, moist' },
  { id: 'birch-silver', name: 'Silver Birch', canopy: 'column', foliage: 'pale', trunk: 'soft', leafSize: 1, unlockCost: 250, rarity: 'rare', blurb: 'white, drooping, fast' },
  { id: 'hornbeam', name: 'Hornbeam', canopy: 'round', foliage: 'bright', trunk: 'grey', leafSize: 2, unlockCost: 250, rarity: 'common', blurb: 'hard, dense, hedge' },
  { id: 'larch', name: 'Larch', canopy: 'conical', foliage: 'gold', trunk: 'warm', leafSize: 1, unlockCost: 275, rarity: 'rare', blurb: 'falling, cones, cold' },
  { id: 'sweetgum', name: 'Sweetgum', canopy: 'conical', foliage: 'russet', trunk: 'mid', leafSize: 2, unlockCost: 350, rarity: 'rare', blurb: 'star, red, resin' },
  { id: 'palm-date', name: 'Date Palm', canopy: 'fan', foliage: 'pale', trunk: 'warm', leafSize: 3, unlockCost: 300, rarity: 'common', blurb: 'sweet, tall, desert' },
  { id: 'palm-areca', name: 'Areca Palm', canopy: 'fan', foliage: 'teal', trunk: 'pale', leafSize: 3, unlockCost: 275, rarity: 'common', blurb: 'feathery, slender, tropical' },
  { id: 'yucca', name: 'Yucca', canopy: 'fan', foliage: 'cedar', trunk: 'grey', leafSize: 2, unlockCost: 250, rarity: 'common', blurb: 'sword, dry, spikes' },
  { id: 'dragon-tree', name: 'Dragon Tree', canopy: 'umbrella', foliage: 'cedar', trunk: 'grey', leafSize: 2, unlockCost: 600, rarity: 'legendary', blurb: 'red, thick, island' },
  { id: 'bottle', name: 'Bottle Tree', canopy: 'round', foliage: 'pale', trunk: 'grey', leafSize: 1, unlockCost: 475, rarity: 'legendary', blurb: 'swollen, water, dry' },
  { id: 'boab', name: 'Australian Baobab', canopy: 'umbrella', foliage: 'pale', trunk: 'grey', leafSize: 1, unlockCost: 575, rarity: 'legendary', blurb: 'bottle, dry, outback' },
  { id: 'eucalyptus', name: 'Eucalyptus', canopy: 'column', foliage: 'teal', trunk: 'pale', leafSize: 2, unlockCost: 275, rarity: 'common', blurb: 'blue, fast, scented' },
  { id: 'gum-red', name: 'Red Gum', canopy: 'spreading', foliage: 'pale', trunk: 'rust', leafSize: 2, unlockCost: 350, rarity: 'rare', blurb: 'red, tall, river' },
  { id: 'wattle', name: 'Golden Wattle', canopy: 'round', foliage: 'gold', trunk: 'mid', leafSize: 1, unlockCost: 225, rarity: 'common', blurb: 'golden, fast, outback' },
  { id: 'banksia', name: 'Banksia', canopy: 'column', foliage: 'olive', trunk: 'mid', leafSize: 2, unlockCost: 325, rarity: 'rare', blurb: 'cone, leathery, outback' },
  { id: 'pohutukawa', name: 'Pohutukawa', canopy: 'spreading', foliage: 'bright', trunk: 'dark', leafSize: 2, unlockCost: 425, rarity: 'legendary', blurb: "New Zealand's crimson Christmas tree." },
  { id: 'manuka', name: 'Manuka', canopy: 'round', foliage: 'pale', trunk: 'dark', leafSize: 1, unlockCost: 275, rarity: 'rare', blurb: 'small, honey, hardy' },
  { id: 'kauri', name: 'Kauri', canopy: 'column', foliage: 'cedar', trunk: 'grey', leafSize: 2, unlockCost: 650, rarity: 'legendary', blurb: 'huge, old, evergreen' },
  { id: 'ironwood', name: 'Ironwood', canopy: 'round', foliage: 'deep', trunk: 'dark', leafSize: 1, unlockCost: 450, rarity: 'rare', blurb: 'hard, dense, slow' },
  { id: 'mesquite', name: 'Mesquite', canopy: 'spreading', foliage: 'pale', trunk: 'dark', leafSize: 1, unlockCost: 325, rarity: 'rare', blurb: 'sweet, thorny, desert' },
  { id: 'palo-verde', name: 'Palo Verde', canopy: 'spreading', foliage: 'pale', trunk: 'soft', leafSize: 1, unlockCost: 375, rarity: 'rare', blurb: 'green, tiny, desert' },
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
const WITHERED_FOLIAGE = Object.freeze({ deep: '#687366', base: '#9aa596', hl: '#adb7a8', dark: '#7c887a', light: '#c4cdc0' })
const WITHERED_TRUNK = Object.freeze({ base: '#6e6259', hl: '#7a6f65', dark: '#5a5048', light: '#8e8378' })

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
  baobab: 'baobab', boab: 'baobab', bottle: 'bottle',
  kapok: 'buttress', ceiba: 'buttress', kauri: 'buttress',
  willow: 'willow', banyan: 'banyan', peepal: 'banyan',
  birch: 'birch', 'birch-silver': 'birch',
  acacia: 'umbrella', 'dragon-tree': 'dragon', yucca: 'yucca', sweetgum: 'broadleaf',
  gulmohar: 'flowering', palash: 'flowering', cassia: 'flowering', jacaranda: 'flowering',
  dogwood: 'flowering', frangipani: 'flowering', magnolia: 'flowering',
})
// Leaf silhouette overrides where the canopy family would pick the wrong shape.
const LEAF_BY_ID = Object.freeze({
  sweetgum: 'lobed', ginkgo: 'fan',
})
const FLOWER_COLORS = Object.freeze({
  gulmohar: '#e2582f', palash: '#e2582f', cassia: '#f1c232', jacaranda: '#8f7ad1',
  dogwood: '#f4c2c2', frangipani: '#fff7ef', magnolia: '#fbf7ef',
})

// ── Procedural tree parameters ────────────────────────────────────────────
// One shared parameter system drives every species. Family defaults set the
// silhouette and proportions; a small override table sharpens the identity of
// well-known species; a stable per-species hash adds controlled variation so
// two species in the same family never share an identical outline.
const FAMILY_TREE_PARAMS = Object.freeze({
  round: {
    heightScale: 0.94, crownW: 58, crownH: 52, crownLift: 0.98, trunkFrac: 0.42,
    trunkW: 6.4, trunkStyle: 'standard', taper: 0.36, trunkCurve: 0.9, lean: 0.5,
    rootVisibility: 0.55, clusterCount: 8, clusterSize: 1, xStretch: 1, yStretch: 0.95,
    irregularity: 0.15, asymmetry: 0.3, branchCount: 4, branchAngle: 52, branchDroop: 0.5,
    leafAccents: 4, shade: 0.6, highlights: 0.85, tiers: 0, tierDroop: 0.3,
    fronds: 0, frondSpread: 1.32, strands: 0, strandDrop: 0, aerialRoots: 0,
    backdropScale: 1, droopTwigs: 0,
  },
  spreading: {
    heightScale: 0.96, crownW: 78, crownH: 42, crownLift: 0.98, trunkFrac: 0.44,
    trunkW: 7.4, trunkStyle: 'standard', taper: 0.34, trunkCurve: 1.1, lean: 0.6,
    rootVisibility: 0.65, clusterCount: 10, clusterSize: 0.95, xStretch: 1, yStretch: 0.95,
    irregularity: 0.16, asymmetry: 0.4, branchCount: 5, branchAngle: 62, branchDroop: 0.3,
    leafAccents: 4, shade: 0.6, highlights: 0.85, tiers: 0, tierDroop: 0.3,
    fronds: 0, frondSpread: 1.32, strands: 0, strandDrop: 0, aerialRoots: 0,
    backdropScale: 1, droopTwigs: 0,
  },
  column: {
    heightScale: 1, crownW: 32, crownH: 60, crownLift: 0.95, trunkFrac: 0.3,
    trunkW: 4.8, trunkStyle: 'standard', taper: 0.32, trunkCurve: 0.7, lean: 0.4,
    rootVisibility: 0.45, clusterCount: 8, clusterSize: 0.9, xStretch: 1, yStretch: 0.8,
    irregularity: 0.15, asymmetry: 0.25, branchCount: 3, branchAngle: 34, branchDroop: 0.35,
    leafAccents: 3, shade: 0.55, highlights: 0.8, tiers: 0, tierDroop: 0.3,
    fronds: 0, frondSpread: 1.32, strands: 0, strandDrop: 0, aerialRoots: 0,
    backdropScale: 0.82, droopTwigs: 0,
  },
  conical: {
    heightScale: 0.98, crownW: 48, crownH: 64, crownLift: 0.92, trunkFrac: 0.24,
    trunkW: 5.2, trunkStyle: 'standard', taper: 0.32, trunkCurve: 0.5, lean: 0.3,
    rootVisibility: 0.4, clusterCount: 0, clusterSize: 1, xStretch: 1, yStretch: 1,
    irregularity: 0.12, asymmetry: 0.18, branchCount: 0, branchAngle: 62, branchDroop: 0.2,
    leafAccents: 0, shade: 0.6, highlights: 0.8, tiers: 5, tierDroop: 0.34,
    fronds: 0, frondSpread: 1.32, strands: 0, strandDrop: 0, aerialRoots: 0,
    backdropScale: 1, droopTwigs: 0,
  },
  weeping: {
    heightScale: 0.95, crownW: 60, crownH: 36, crownLift: 0.92, trunkFrac: 0.42,
    trunkW: 6.4, trunkStyle: 'standard', taper: 0.36, trunkCurve: 1, lean: 0.6,
    rootVisibility: 0.6, clusterCount: 9, clusterSize: 0.95, xStretch: 1.05, yStretch: 0.9,
    irregularity: 0.15, asymmetry: 0.3, branchCount: 4, branchAngle: 66, branchDroop: 1,
    leafAccents: 0, shade: 0.6, highlights: 0.8, tiers: 0, tierDroop: 0.3,
    fronds: 0, frondSpread: 1.32, strands: 14, strandDrop: 26, aerialRoots: 0,
    backdropScale: 1, droopTwigs: 0,
  },
  umbrella: {
    heightScale: 0.9, crownW: 70, crownH: 26, crownLift: 1.18, trunkFrac: 0.56,
    trunkW: 6.6, trunkStyle: 'standard', taper: 0.36, trunkCurve: 1, lean: 0.6,
    rootVisibility: 0.5, clusterCount: 9, clusterSize: 0.92, xStretch: 1.35, yStretch: 0.95,
    irregularity: 0.15, asymmetry: 0.35, branchCount: 5, branchAngle: 74, branchDroop: 0.1,
    leafAccents: 3, shade: 0.6, highlights: 0.85, tiers: 0, tierDroop: 0.3,
    fronds: 0, frondSpread: 1.32, strands: 0, strandDrop: 0, aerialRoots: 0,
    backdropScale: 1, droopTwigs: 0,
  },
  fan: {
    heightScale: 0.96, crownW: 64, crownH: 44, crownLift: 0.5, trunkFrac: 0.7,
    trunkW: 4, trunkStyle: 'palm', taper: 0.78, trunkCurve: 2.4, lean: 1.4,
    rootVisibility: 0.25, clusterCount: 0, clusterSize: 1, xStretch: 1, yStretch: 1,
    irregularity: 0.14, asymmetry: 0.2, branchCount: 0, branchAngle: 70, branchDroop: 0.2,
    leafAccents: 0, shade: 0.55, highlights: 0.8, tiers: 0, tierDroop: 0.3,
    fronds: 10, frondSpread: 1.36, strands: 0, strandDrop: 0, aerialRoots: 0,
    backdropScale: 1, droopTwigs: 0,
  },
})

const TREE_OVERRIDES = Object.freeze({
  oak: { heightScale: 1, crownW: 68, crownH: 50, crownLift: 0.98, trunkFrac: 0.44, trunkW: 8.6, taper: 0.4, rootVisibility: 0.9, branchCount: 5, branchAngle: 58, asymmetry: 0.5, clusterCount: 9, leafAccents: 5, irregularity: 0.17 },
  'oak-red': { crownW: 64, crownH: 50, crownLift: 0.97, trunkFrac: 0.43, trunkW: 8, branchCount: 4, clusterCount: 9, leafAccents: 5 },
  'oak-white': { crownW: 66, crownH: 50, crownLift: 0.97, trunkFrac: 0.43, trunkW: 8.2, branchCount: 4, clusterCount: 9, leafAccents: 5 },
  maple: { heightScale: 0.96, crownW: 64, crownH: 48, crownLift: 0.98, trunkFrac: 0.43, trunkW: 6.8, branchCount: 4, branchAngle: 54, clusterCount: 10, clusterSize: 0.92, leafAccents: 7, irregularity: 0.16, highlights: 0.95 },
  hornbeam: { heightScale: 0.92, crownW: 56, crownH: 48, crownLift: 0.95, trunkFrac: 0.42, trunkW: 6.2, clusterCount: 10, asymmetry: 0.2, irregularity: 0.13, leafAccents: 3, branchCount: 3 },
  beech: { crownW: 62, crownH: 50, crownLift: 0.97, trunkFrac: 0.43, trunkW: 7, leafAccents: 4 },
  elm: { crownW: 66, crownH: 48, crownLift: 0.97, trunkFrac: 0.43, branchAngle: 60, branchDroop: 0.9, asymmetry: 0.4, clusterCount: 9 },
  birch: { heightScale: 1, crownW: 44, crownH: 46, crownLift: 0.9, trunkFrac: 0.42, trunkW: 4.2, trunkStyle: 'slender', taper: 0.3, rootVisibility: 0.3, clusterCount: 5, clusterSize: 0.78, xStretch: 0.95, yStretch: 0.95, irregularity: 0.2, asymmetry: 0.4, branchCount: 5, branchAngle: 64, branchDroop: 1.3, leafAccents: 3, shade: 0.45, highlights: 0.7, backdropScale: 0.72, droopTwigs: 3 },
  'birch-silver': { heightScale: 1, crownW: 46, crownH: 46, crownLift: 0.9, trunkFrac: 0.42, trunkW: 4, trunkStyle: 'slender', taper: 0.3, clusterCount: 5, clusterSize: 0.78, irregularity: 0.2, branchCount: 5, branchAngle: 64, branchDroop: 1.3, leafAccents: 3, shade: 0.45, backdropScale: 0.72, droopTwigs: 3 },
  willow: { crownW: 62, crownH: 36, trunkFrac: 0.42, trunkW: 6.6, trunkCurve: 1.4, branchAngle: 72, branchDroop: 1.4, clusterCount: 9, strands: 15, strandDrop: 27 },
  poplar: { crownW: 26, crownH: 64, trunkFrac: 0.28, trunkW: 4.4, clusterSize: 0.88, yStretch: 0.78, leafAccents: 3, backdropScale: 0.8 },
  cypress: { crownW: 19, crownH: 68, trunkFrac: 0.16, trunkW: 4.6, tiers: 7, tierDroop: 0.16 },
  redwood: { heightScale: 1.04, crownW: 34, crownH: 62, crownLift: 0.94, trunkFrac: 0.3, trunkW: 9.5, rootVisibility: 0.9, tiers: 7, tierDroop: 0.22 },
  sequoia: { heightScale: 1.02, crownW: 38, crownH: 60, crownLift: 0.94, trunkFrac: 0.3, trunkW: 11.5, taper: 0.44, rootVisibility: 0.95, tiers: 7, tierDroop: 0.26 },
  baobab: { heightScale: 0.82, crownW: 66, crownH: 28, crownLift: 1.2, trunkFrac: 0.5, trunkW: 11.5, trunkStyle: 'bottle', taper: 0.3, rootVisibility: 0.5, branchCount: 5, branchAngle: 78, branchDroop: 0.15, clusterCount: 8, clusterSize: 0.9, leafAccents: 3, trunkCurve: 0.6, shade: 0.65 },
  boab: { heightScale: 0.82, crownW: 68, crownH: 28, crownLift: 1.2, trunkFrac: 0.5, trunkW: 12, trunkStyle: 'bottle', taper: 0.3, branchCount: 5, branchAngle: 78, branchDroop: 0.15, clusterCount: 8, clusterSize: 0.9, leafAccents: 3, trunkCurve: 0.6, shade: 0.65 },
  bottle: { heightScale: 0.86, crownW: 52, crownH: 28, crownLift: 1.15, trunkFrac: 0.48, trunkW: 10.2, trunkStyle: 'bottle', taper: 0.3, branchCount: 4, branchAngle: 74, clusterCount: 7, clusterSize: 0.92, leafAccents: 3, shade: 0.65 },
  banyan: { crownW: 82, crownH: 44, heightScale: 0.96, trunkW: 8.2, trunkFrac: 0.44, rootVisibility: 1, branchCount: 5, branchAngle: 66, branchDroop: 0.5, aerialRoots: 6, clusterCount: 10 },
  peepal: { crownW: 80, crownH: 42, trunkW: 7.6, trunkFrac: 0.44, rootVisibility: 0.9, branchCount: 5, branchAngle: 64, branchDroop: 0.5, aerialRoots: 4, clusterCount: 10 },
  kapok: { crownW: 80, crownH: 42, heightScale: 0.98, trunkW: 8.6, trunkStyle: 'buttress', trunkFrac: 0.48, rootVisibility: 1, branchCount: 5, branchAngle: 64, branchDroop: 0.4, clusterCount: 10 },
  ceiba: { crownW: 80, crownH: 42, heightScale: 0.98, trunkW: 8.8, trunkStyle: 'buttress', trunkFrac: 0.48, rootVisibility: 1, branchCount: 5, branchAngle: 64, branchDroop: 0.4, clusterCount: 10 },
  kauri: { crownW: 60, crownH: 40, heightScale: 0.94, trunkW: 8.6, trunkStyle: 'buttress', trunkFrac: 0.4, rootVisibility: 1, branchCount: 4, clusterCount: 9 },
  acacia: { heightScale: 0.92, crownW: 72, crownH: 26, crownLift: 1.18, trunkFrac: 0.56, trunkW: 6.4, branchCount: 5, branchAngle: 76, branchDroop: 0.1, clusterCount: 10, leafAccents: 3 },
  frangipani: { trunkW: 6.2, crownW: 58, crownH: 26, crownLift: 1.15, trunkFrac: 0.46, branchCount: 4, branchAngle: 68, branchDroop: 0.2, clusterCount: 7 },
  'dragon-tree': { trunkStyle: 'stout', trunkW: 9, heightScale: 0.9, crownW: 54, crownH: 26, crownLift: 1.15, trunkFrac: 0.5, branchCount: 4, branchAngle: 72, leafAccents: 0, clusterCount: 7 },
  yucca: { heightScale: 1, crownW: 62, crownH: 40, trunkFrac: 0.52, trunkW: 6.2, trunkStyle: 'yucca', fronds: 13, rootVisibility: 0.35, trunkCurve: 0.4, lean: 0.2 },
  coconut: { heightScale: 1, crownW: 68, crownH: 44, trunkFrac: 0.72, trunkW: 4.8, trunkCurve: 3.2, lean: 2, fronds: 10 },
  'palm-date': { heightScale: 0.92, crownW: 64, crownH: 42, trunkFrac: 0.66, trunkW: 5.6, trunkCurve: 1, lean: 0.6, fronds: 11 },
  'palm-areca': { heightScale: 0.96, crownW: 60, crownH: 40, trunkFrac: 0.66, trunkW: 3.6, trunkCurve: 1.8, lean: 1.2, fronds: 11 },
  chir: { crownW: 50, crownH: 60, trunkFrac: 0.34, trunkW: 5.6, tiers: 4, tierDroop: 0.36 },
  devdar: { tiers: 6, tierDroop: 0.62, crownW: 48, crownH: 66, trunkFrac: 0.24, trunkW: 5.4 },
  'deodar-pine': { tiers: 5, tierDroop: 0.32, crownW: 44, crownH: 64, trunkW: 5.2 },
  fir: { tiers: 6, tierDroop: 0.28, crownW: 46, crownH: 68, trunkW: 5.4 },
  spruce: { tiers: 6, tierDroop: 0.32, crownW: 42, crownH: 68, trunkW: 5.2 },
  'douglas-fir': { tiers: 6, tierDroop: 0.36, crownW: 48, crownH: 68, trunkW: 5.6 },
  'cedar-atlas': { tiers: 5, tierDroop: 0.24, crownW: 56, crownH: 50, trunkW: 5.6 },
  'cedar-liban': { heightScale: 0.94, tiers: 5, tierDroop: 0.18, crownW: 70, crownH: 38, trunkFrac: 0.42, trunkW: 6.4 },
  larch: { tiers: 4, tierDroop: 0.32, crownW: 44, crownH: 60, trunkW: 5 },
  juniper: { heightScale: 0.86, crownW: 36, crownH: 48, tiers: 4, tierDroop: 0.28, trunkW: 4.6 },
  sweetgum: { heightScale: 0.94, crownW: 50, crownH: 52, trunkFrac: 0.4, trunkW: 5.8, clusterCount: 8, yStretch: 0.85, leafAccents: 5, backdropScale: 0.9 },
  ginkgo: { crownW: 40, crownH: 54, crownLift: 0.97, trunkFrac: 0.36, trunkW: 5.4, clusterCount: 9, clusterSize: 0.95, yStretch: 0.92, leafAccents: 6, backdropScale: 0.9 },
})

const FRUIT_COLORS = Object.freeze({
  apple: '#d94b3d', pear: '#d6c85a', plum: '#6f4a8e', peach: '#f09a76', cherry: '#b3252f',
  fig: '#6b4463', pomegranate: '#c0392b', mango: '#e3a33b', jackfruit: '#b3a23f', jamun: '#5b3a8a',
  osage: '#d98b2b', quince: '#dfc35b', medlar: '#9b6b3d', mulberry: '#7b3f72', hazel: '#b08850',
  walnut: '#8a6a44', chestnut: '#8a5a34', 'chestnut-horse': '#8a5a34', tamarind: '#8a5a34', olive: '#463a5c',
})

function hashRand(seed, salt) {
  let h = seed >>> 0
  for (let i = 0; i < salt.length; i++) {
    h ^= salt.charCodeAt(i)
    h = Math.imul(h, 16777619) >>> 0
  }
  h ^= h >>> 15
  h = Math.imul(h, 2246822519) >>> 0
  h ^= h >>> 13
  h = Math.imul(h, 3266489917) >>> 0
  h ^= h >>> 16
  return (h >>> 0) / 4294967296
}
function round1(v) { return Math.round(v * 10) / 10 }
function round2(v) { return Math.round(v * 100) / 100 }

function resolveSpeciesForm(s) {
  return FORM_BY_ID[s.id]
    || (s.canopy === 'fan' ? 'palm'
      : s.foliage === 'bloom' ? 'flowering'
        : s.canopy === 'conical' || s.foliage === 'cedar' || ['redwood', 'sequoia'].includes(s.id) ? 'conifer'
          : s.canopy === 'column' ? 'columnar' : 'broadleaf')
}

function resolveLeafShape(s, form) {
  if (LEAF_BY_ID[s.id]) return LEAF_BY_ID[s.id]
  if (form === 'palm' || form === 'yucca') return 'frond'
  if (form === 'conifer') return 'needle'
  if (form === 'flowering' && ['cassia', 'jacaranda', 'gulmohar', 'palash'].includes(s.id)) return 'broad'
  if (s.canopy === 'fan') return 'frond'
  if (s.canopy === 'conical' || s.foliage === 'cedar') return 'needle'
  if (LEAF_SHAPES.has(s.id)) return 'lobed'
  if (HEART_LEAVES.has(s.id)) return 'heart'
  return 'broad'
}

/** Shared procedural tree parameters for a species (family defaults + override + stable hash jitter). */
export function speciesTreeParams(id) {
  const s = getSpecies(id)
  const seed = hashId(s.id)
  const form = resolveSpeciesForm(s)
  const family = s.canopy
  const leafShape = resolveLeafShape(s, form)
  const base = { ...(FAMILY_TREE_PARAMS[family] || FAMILY_TREE_PARAMS.round), ...(TREE_OVERRIDES[s.id] || {}) }
  const jitter = (salt, amount) => (hashRand(seed, salt) * 2 - 1) * amount
  const params = {
    ...base,
    family,
    form,
    conifer: form === 'conifer',
    leafShape,
    leafStyle: leafShape === 'lobed' ? (['maple'].includes(s.id) ? 'maple' : s.id === 'sweetgum' ? 'star' : 'oak') : leafShape,
    leafDensity: s.leafSize,
    heightScale: round2(base.heightScale * (1 + jitter('height', 0.03))),
    crownW: round1(base.crownW * (1 + jitter('crownW', 0.045))),
    crownH: round1(base.crownH * (1 + jitter('crownH', 0.045))),
    trunkW: round2(base.trunkW * (1 + jitter('trunkW', 0.06))),
    trunkCurve: round2(base.trunkCurve * (1 + jitter('curve', 0.25))),
    lean: round2(base.lean * (1 + jitter('lean', 0.3))),
    asymmetry: round2(Math.max(0.08, base.asymmetry * (1 + jitter('asym', 0.25)))),
    irregularity: round2(Math.max(0.08, base.irregularity * (1 + jitter('irr', 0.15)))),
    clusterCount: Math.max(3, Math.round(base.clusterCount + (base.clusterCount > 0 ? (hashRand(seed, 'clusters') < 0.5 ? -1 : 1) * (hashRand(seed, 'clusters2') < 0.55 ? 0 : 1) : 0))),
    branchCount: base.branchCount > 0 ? Math.max(1, base.branchCount + (hashRand(seed, 'branches') < 0.4 ? 1 : 0)) : 0,
    tiers: base.tiers > 0 ? Math.max(3, base.tiers + (hashRand(seed, 'tiers') < 0.35 ? 1 : 0)) : 0,
    fronds: base.fronds > 0 ? Math.max(4, base.fronds + (hashRand(seed, 'fronds') < 0.4 ? 1 : 0)) : 0,
    barkTexture: base.trunkStyle === 'palm' ? 'palm' : base.trunkStyle === 'bottle' ? 'smooth' : (BARK_BY_TRUNK[s.trunk] || 'furrowed'),
    flowerColor: FLOWER_COLORS[s.id] || (s.foliage === 'bloom' ? '#fff4ee' : null),
    fruitColor: FRUIT_COLORS[s.id] || null,
    seed,
  }
  return params
}

export function speciesDetail(id) {
  const s = getSpecies(id)
  const seed = hashId(s.id)
  const habit = HABIT_BY_CANOPY[s.canopy] || 'decurrent'
  const branchAngle = Math.round(BRANCH_ANGLE[s.canopy] + (seed % 7) - 3)
  const form = resolveSpeciesForm(s)
  const flowerColor = FLOWER_COLORS[s.id] || (s.foliage === 'bloom' ? '#fff4ee' : null)
  const leafShape = resolveLeafShape(s, form)
  const params = speciesTreeParams(s.id)
  return {
    seed: seed % 997,
    form,
    flowerColor,
    fruitColor: FRUIT_COLORS[s.id] || null,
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
    params,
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
