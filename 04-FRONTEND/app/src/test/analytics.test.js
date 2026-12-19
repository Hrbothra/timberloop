import { describe, expect, it } from 'vitest'
import {
  computeStreak,
  filterSessionsByRange,
  formatRating,
  getLevelDetails,
  getTodayMinutes,
} from '../Utils/analytics.js'

function isoDaysAgo(days) {
  return new Date(Date.now() - days * 86400000).toISOString()
}

describe('Utils/analytics', () => {
  it('computes level details consistently with achievementsStore thresholds', () => {
    const lv1 = getLevelDetails(0)
    expect(lv1.level).toBe(1)
    expect(lv1.nextXp).toBe(300)
    expect(lv1.progress).toBe(0)

    const lv2 = getLevelDetails(450)
    expect(lv2.level).toBe(2)
    expect(lv2.nextLevel).toBe(3)
    expect(lv2.progress).toBeCloseTo(0.5, 4)

    const lv8 = getLevelDetails(3600)
    expect(lv8.level).toBe(8)
  })

  it('computes active streak across consecutive days and drops stale streaks', () => {
    const active = [
      { outcome: 'completed', startedAt: isoDaysAgo(0), minutes: 25 },
      { outcome: 'completed', startedAt: isoDaysAgo(1), minutes: 25 },
      { outcome: 'failed', startedAt: isoDaysAgo(2), minutes: 5 },
    ]
    expect(computeStreak(active)).toBe(2)

    const stale = [
      { outcome: 'completed', startedAt: isoDaysAgo(3), minutes: 25 },
      { outcome: 'completed', startedAt: isoDaysAgo(4), minutes: 25 },
    ]
    expect(computeStreak(stale)).toBe(0)
  })

  it('calculates today minutes and filters sessions by range', () => {
    const sessions = [
      { outcome: 'completed', startedAt: isoDaysAgo(0), minutes: 30 },
      { outcome: 'completed', startedAt: isoDaysAgo(0), minutes: 15 },
      { outcome: 'completed', startedAt: isoDaysAgo(10), minutes: 45 },
      { outcome: 'completed', startedAt: isoDaysAgo(45), minutes: 60 },
    ]
    expect(getTodayMinutes(sessions)).toBe(45)
    expect(filterSessionsByRange(sessions, '7d')).toHaveLength(2)
    expect(filterSessionsByRange(sessions, '30d')).toHaveLength(3)
    expect(filterSessionsByRange(sessions, 'all')).toHaveLength(4)
  })

  it('maps ratings to tiers cleanly', () => {
    expect(formatRating(1600).tier).toBe('Diamond')
    expect(formatRating(1350).tier).toBe('Platinum')
    expect(formatRating(1150).tier).toBe('Gold')
    expect(formatRating(950).tier).toBe('Silver')
    expect(formatRating(800).tier).toBe('Bronze')
  })
})
