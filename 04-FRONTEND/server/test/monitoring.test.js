import { describe, expect, it } from 'vitest'
import { monitoringSnapshot, recordAiFallback, recordError, recordRequest, resetMonitoring } from '../services/monitoring.js'
import { expectedScore, nextRating } from '../services/rankedService.js'

describe('monitoring counters', () => {
  it('counts requests by status class, errors and AI fallbacks', () => {
    resetMonitoring()
    recordRequest(200)
    recordRequest(201)
    recordRequest(404)
    recordError()
    recordAiFallback()
    const snap = monitoringSnapshot(Date.now() + 2000)
    expect(snap.requests.total).toBe(3)
    expect(snap.requests.errors).toBe(1)
    expect(snap.requests.byStatus).toEqual({ '2xx': 2, '4xx': 1 })
    expect(snap.aiFallbacks).toBe(1)
    expect(snap.uptimeSec).toBeGreaterThanOrEqual(2)
    expect(typeof snap.memoryRssMb).toBe('number')
    resetMonitoring()
  })
})

describe('ELO helpers', () => {
  it('gives an even chance to equal ratings', () => {
    expect(expectedScore(1000, 1000)).toBeCloseTo(0.5, 6)
    expect(nextRating(1000, 1, 0.5)).toBe(1012)
    expect(nextRating(1000, 0, 0.5)).toBe(988)
  })

  it('favours the higher-rated player and moves ratings symmetrically', () => {
    const a = expectedScore(1200, 1000)
    const b = expectedScore(1000, 1200)
    expect(a).toBeGreaterThan(0.5)
    expect(a + b).toBeCloseTo(1, 6)
    // Upset win: the lower-rated player gains more points than the favourite would.
    expect(nextRating(1000, 1, b) - 1000).toBeGreaterThan(nextRating(1200, 1, a) - 1200)
  })
})
