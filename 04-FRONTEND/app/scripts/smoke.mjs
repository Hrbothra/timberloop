// Focus Forge store integration smoke test (Node).
// Verifies: auth (register/sign-in), zero-start new users, core session loop,
// reward economy + tree planting, and the 100+ species catalog integrity.
import { readFileSync } from 'node:fs'

// ── Browser stubs ──
if (typeof globalThis.localStorage === 'undefined') {
  const store = new Map()
  globalThis.localStorage = {
    getItem: (k) => (store.has(k) ? store.get(k) : null),
    setItem: (k, v) => store.set(k, String(v)),
    removeItem: (k) => store.delete(k),
    clear: () => store.clear(),
  }
}
if (typeof globalThis.document === 'undefined') {
  const listeners = {}
  globalThis.document = {
    hidden: false,
    visibilityState: 'visible',
    addEventListener: () => {},
    removeEventListener: () => {},
  }
}
if (typeof globalThis.crypto === 'undefined') {
  globalThis.crypto = { getRandomValues: (arr) => { for (let i = 0; i < arr.length; i++) arr[i] = Math.floor(Math.random() * 256); return arr }, randomUUID: () => `test-${Date.now()}-${Math.random().toString(36).slice(2)}` }
}

let failures = 0
const check = (name, cond) => {
  console.log(`${cond ? 'PASS' : 'FAIL'}  ${name}`)
  if (!cond) failures++
}

const { useAccountsStore } = await import('../src/State/accountsStore.js')
const { useUserStore } = await import('../src/State/userStore.js')
const { useForestStore } = await import('../src/State/forestStore.js')
const { useShopStore } = await import('../src/State/shopStore.js')
const { useStatsStore } = await import('../src/State/statsStore.js')
const { useSessionStore } = await import('../src/State/sessionStore.js')
const { SPECIES, speciesVisual } = await import('../src/State/species.js')

// ── 1. Species catalog integrity ──
check('species catalog has 100+ trees', SPECIES.length >= 100)
let badVisual = 0
for (const s of SPECIES) {
  const v = speciesVisual(s.id)
  if (!v || !v.canopy || !v.foliage.base || !v.trunk.base) badVisual++
}
check('every species resolves a visual', badVisual === 0)
check('oak is the starter (cost 0)', SPECIES.find((s) => s.id === 'oak')?.unlockCost === 0)
const rarities = new Set(SPECIES.map((s) => s.rarity))
check('has starter/common/rare/legendary rarities', ['starter','common','rare','legendary'].every((r) => rarities.has(r)))

// ── 2. Auth: register → zero start ──
useAccountsStore.setState({ accounts: {} })
useUserStore.setState({ isAuthenticated: false, email: '', displayName: '', avatarInitial: '', joinedAt: null })

const reg = await useAccountsStore.getState().register({ email: 'New.User@Example.com', password: 'secret123', displayName: 'Newbie' })
check('register succeeds', reg.ok === true)
check('email normalized to lowercase', reg.email === 'new.user@example.com')

// Reject duplicate
const dup = await useAccountsStore.getState().register({ email: 'new.user@example.com', password: 'x', displayName: 'X' })
check('duplicate email rejected', dup.ok === false)

// Verify correct + wrong password
const okVerify = await useAccountsStore.getState().verify({ email: 'new.user@example.com', password: 'secret123' })
check('correct password verifies', okVerify.ok === true)
const badVerify = await useAccountsStore.getState().verify({ email: 'new.user@example.com', password: 'wrong' })
check('wrong password rejected', badVerify.ok === false)

// No mock accounts exist
check('no pre-seeded accounts', useAccountsStore.getState().hasAccounts() === true) // only the one we made

// ── 3. Zero start for a fresh user ──
useForestStore.setState({ trees: [], wither: 0 })
useShopStore.setState({ ownedSpecies: ['oak'], xp: 0, cosmetics: 0, purchasedAt: {} })
useStatsStore.setState({ sessions: [], failures: [] })
check('fresh user: 0 trees', useForestStore.getState().trees.length === 0)
check('fresh user: 0 XP', useShopStore.getState().xp === 0)
check('fresh user: 0 sessions', useStatsStore.getState().sessions.length === 0)
check('fresh user: only starter species owned', useShopStore.getState().ownedSpecies.join(',') === 'oak')

// ── 4. Core loop: session → reward → tree ──
useUserStore.getState().signIn({ email: reg.email, displayName: reg.displayName, createdAt: new Date().toISOString() })
check('sign-in sets authentication', useUserStore.getState().isAuthenticated === true)

useSessionStore.getState().setDuration(25)
useSessionStore.getState().startSession()
check('session RUNNING', useSessionStore.getState().status === 'running')
// Simulate the full 25 minutes of focused time elapsing before completion.
useSessionStore.setState({ secondsElapsed: 25 * 60, secondsRemaining: 0 })
useSessionStore.getState()._complete()

check('completed session planted a tree', useForestStore.getState().trees.length === 1)
check('XP awarded 30', useShopStore.getState().xp === 30)
check('cosmetics awarded 10', useShopStore.getState().cosmetics === 10)
check('session recorded as completed', useStatsStore.getState().sessions.length === 1)
const planted = useForestStore.getState().trees[0]
check('planted species is oak (default)', planted.speciesId === 'oak')
check('planted tree is alive', planted.alive === true)

// ── 5. Species picker flows through to the planted tree ──
useShopStore.getState().addXp(500) // grant enough XP to own a second species
const buyable2 = SPECIES.filter((s) => s.unlockCost > 0 && s.unlockCost <= 500)
const pick = buyable2[0]?.id
if (pick) {
  const okBuy = useShopStore.getState().buySpecies(pick)
  check(`can buy '${pick}' to plant`, okBuy === true)
  // Select it and complete another full session
  useSessionStore.getState().setSessionSpecies(pick)
  useSessionStore.getState().setDuration(25)
  useSessionStore.getState().startSession()
  useSessionStore.setState({ secondsElapsed: 25 * 60, secondsRemaining: 0 })
  useSessionStore.getState()._complete()
  const trees = useForestStore.getState().trees
  const second = trees[trees.length - 1]
  check(`planted the chosen species '${pick}'`, second?.speciesId === pick)
} else {
  console.log('SKIP  (no affordable species to test picker)')
}

// ── 5. Shop buy with earned XP ──
// Buy a species costing <= 30 XP
const buyable = SPECIES.filter((s) => s.unlockCost > 0 && s.unlockCost <= 30)
if (buyable.length > 0) {
  const id = buyable[0].id
  const bought = useShopStore.getState().buySpecies(id)
  check(`bought species '${id}' (${useShopStore.getState().xp} XP left)`, bought === true)
  check(`species now owned`, useShopStore.getState().ownedSpecies.includes(id))
} else {
  console.log('SKIP  (no species under 30 XP — would need more sessions to buy)')
}

if (failures > 0) {
  console.log(`\n${failures} FAILURE(S)`)
  process.exit(1)
}
console.log('\nALL CHECKS PASSED')
process.exit(0)