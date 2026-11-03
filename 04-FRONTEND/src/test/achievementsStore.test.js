import { describe, it, expect, beforeEach, vi } from 'vitest'

/**
 * Achievements store contract: level thresholds, unlock evaluation against the
 * live sibling stores, and idempotency of `checkAndUnlock`.
 *
 * The sibling stores are mocked at module level so the test controls exactly
 * what "app state" the evaluator sees.
 */
const state = {
  sessions: [],
  trees: [],
  ownedSpecies: [],
  xp: 0,
  totalSpecies: 6,
}

vi.mock('../../State/statsStore.js', () => ({
  useStatsStore: { getState: () => ({ sessions: state.sessions }) },
}))
vi.mock('../../State/forestStore.js', () => ({
  useForestStore: { getState: () => ({ trees: state.trees }) },
}))
vi.mock('../../State/shopStore.js', () => ({
  useShopStore: { getState: () => ({ ownedSpecies: state.ownedSpecies, xp: state.xp }) },
}))
vi.mock('../../State/species.js', () => ({
  SPECIES: [
    { id: 'oak', rarity: 'common' },
    { id: 'pine', rarity: 'common' },
    { id: 'birch', rarity: 'common' },
    { id: 'maple', rarity: 'rare' },
    { id: 'cedar', rarity: 'rare' },
    { id: 'elder', rarity: 'legendary' },
  ],
}))

const { useAchievementsStore, levelFromXp, ACHIEVEMENT_DEFS } = await import('../../State/achievementsStore.js')

/** ISO timestamp for `daysAgo` days ago at noon UTC. */
function day(daysAgo) {
  return new Date(Date.now() - daysAgo * 86400000).toISOString()
}

describe('levelFromXp', () => {
  it('follows the documented thresholds', () => {
    expect(levelFromXp(0)).toBe(1)
    expect(levelFromXp(299)).toBe(1)
    expect(levelFromXp(300)).toBe(2)
    expect(levelFromXp(600)).toBe(3)
    expect(levelFromXp(1000)).toBe(4)
    expect(levelFromXp(1500)).toBe(5)
    expect(levelFromXp(2100)).toBe(6)
    expect(levelFromXp(2800)).toBe(7)
  })

  it('keeps leveling past the last fixed step', () => {
    expect(levelFromXp(3599)).toBe(7)
    expect(levelFromXp(3600)).toBe(8)
    expect(levelFromXp(99999)).toBeGreaterThan(8)
  })
})

describe('achievementsStore.checkAndUnlock', () => {
  beforeEach(() => {
    state.sessions = []
    state.trees = []
    state.ownedSpecies = []
    state.xp = 0
    useAchievementsStore.getState().resetAll()
  })

  const countUnlocked = () => Object.keys(useAchievementsStore.getState().unlocked).length

  it('starts at zero and unlocks the same set twice-safely', () => {
    expect(countUnlocked()).toBe(0)
    // Every definition is uniquely identified, otherwise unlocks collide.
    const ids = ACHIEVEMENT_DEFS.map((d) => d.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('unlocks achievements at their thresholds', () => {
    // 3 consecutive days × 25 min = 75 min total, 3 sessions.
    state.sessions = [
      { startedAt: day(0), minutes: 25 },
      { startedAt: day(1), minutes: 25 },
      { startedAt: day(2), minutes: 25 },
    ]
    state.trees = [{ id: 't1' }]
    state.ownedSpecies = ['oak', 'pine', 'birch', 'maple', 'cedar']
    state.xp = 1500 // level 5

    const unlocked = useAchievementsStore.getState().checkAndUnlock()

    expect(unlocked).toEqual(
      expect.arrayContaining(['first_session', 'focus_1h', 'streak_3', 'first_tree', 'species_5', 'level_5']),
    )
    // Not yet earned: 10h focus, 7-day streak, 10 species, level 7.
    expect(unlocked).not.toContain('focus_10h')
    expect(unlocked).not.toContain('streak_7')
    expect(unlocked).not.toContain('species_10')
    expect(unlocked).not.toContain('level_7')
  })

  it('is idempotent — a second pass unlocks nothing new', () => {
    state.sessions = [{ startedAt: day(0), minutes: 60 }]
    const first = useAchievementsStore.getState().checkAndUnlock()
    expect(first.length).toBeGreaterThan(0)
    expect(useAchievementsStore.getState().checkAndUnlock()).toEqual([])
    expect(countUnlocked()).toBe(first.length)
  })

  it('drops a streak that has gone cold', () => {
    // Only completed today renders a live streak of 1; a gap ends the count.
    state.sessions = [
      { startedAt: day(0), minutes: 10 },
      { startedAt: day(5), minutes: 10 },
      { startedAt: day(6), minutes: 10 },
      { startedAt: day(7), minutes: 10 },
    ]
    const unlocked = useAchievementsStore.getState().checkAndUnlock()
    expect(unlocked).toContain('first_session')
    expect(unlocked).not.toContain('streak_3')
  })

  it('unlocks the legendary achievement only with a legendary species', () => {
    state.ownedSpecies = ['oak', 'pine']
    expect(useAchievementsStore.getState().checkAndUnlock()).not.toContain('unlock_legendary')

    state.ownedSpecies = ['oak', 'elder']
    expect(useAchievementsStore.getState().checkAndUnlock()).toContain('unlock_legendary')
  })

  it('rejects unknown ids in unlockManually and reports state via isUnlocked', () => {
    const store = useAchievementsStore.getState()
    expect(store.unlockManually('nope')).toBe(false)
    expect(store.unlockManually('first_tree')).toBe(true)
    expect(useAchievementsStore.getState().isUnlocked('first_tree')).toBe(true)
    expect(useAchievementsStore.getState().isUnlocked('streak_30')).toBe(false)
  })
})
