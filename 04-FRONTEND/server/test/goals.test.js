import { describe, it, expect } from 'vitest'
import { validateGoalInput } from '../services/goalService.js'

describe('Goal validation rules', () => {
  it('rejects empty title', () => {
    const errors = validateGoalInput({ title: '' })
    expect(errors.length).toBeGreaterThan(0)
    expect(errors[0]).toContain('title')
  })

  it('rejects whitespace-only title', () => {
    const errors = validateGoalInput({ title: '   ' })
    expect(errors.length).toBeGreaterThan(0)
  })

  it('rejects title over 120 chars', () => {
    const errors = validateGoalInput({ title: 'a'.repeat(121) })
    expect(errors.length).toBeGreaterThan(0)
  })

  it('accepts title between 1 and 120 characters', () => {
    expect(validateGoalInput({ title: 'Read 20 pages' }).length).toBe(0)
    expect(validateGoalInput({ title: 'a'.repeat(120) }).length).toBe(0)
  })

  it('accepts valid priority values 1, 2, 3', () => {
    for (const p of [1, 2, 3]) {
      const errors = validateGoalInput({ title: 'Test Goal', priority: p })
      expect(errors.length).toBe(0)
    }
  })

  it('rejects invalid priority numbers', () => {
    expect(validateGoalInput({ title: 'Test', priority: 0 }).length).toBeGreaterThan(0)
    expect(validateGoalInput({ title: 'Test', priority: 4 }).length).toBeGreaterThan(0)
    expect(validateGoalInput({ title: 'Test', priority: 1.5 }).length).toBeGreaterThan(0)
  })

  it('accepts valid YYYY-MM-DD target_date', () => {
    const errors = validateGoalInput({ title: 'Test', target_date: '2030-01-01' })
    expect(errors.length).toBe(0)
  })

  it('rejects invalid date format', () => {
    const errors = validateGoalInput({ title: 'Test', target_date: '01-01-2030' })
    expect(errors.length).toBeGreaterThan(0)
    expect(errors[0]).toContain('YYYY-MM-DD')
  })

  it('rejects description over 2000 chars', () => {
    const errors = validateGoalInput({ title: 'Test', description: 'x'.repeat(2001) })
    expect(errors.length).toBeGreaterThan(0)
  })

  it('rejects category over 40 chars', () => {
    const errors = validateGoalInput({ title: 'Test', category: 'x'.repeat(41) })
    expect(errors.length).toBeGreaterThan(0)
  })
})
