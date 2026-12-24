import { describe, expect, it } from 'vitest'
import { arrayOf, boolean, integer, object, schemas, string, validateBody } from '../services/validation.js'

describe('validation rules', () => {
  it('bounds strings by type, length, pattern, and enum', () => {
    const rule = string({ min: 1, max: 5, pattern: /^[a-z]+$/, enum: ['abc', 'abcde'] })
    expect(rule('abc', 'name')).toEqual({ present: true, value: 'abc' })
    expect(rule('abc', 'name').value).toBe('abc')
    expect(rule(42, 'name').error).toMatch(/must be a string/)
    expect(rule('', 'name').error).toMatch(/at least 1/)
    expect(rule('abcdef', 'name').error).toMatch(/5 characters or fewer/)
    expect(rule('ABC', 'name').error).toMatch(/invalid format/)
    expect(rule('abcd', 'name').error).toMatch(/must be one of/)
  })

  it('accepts integers and integer strings, rejects floats and booleans', () => {
    const rule = integer({ min: 1, max: 10 })
    expect(rule(5, 'n')).toEqual({ present: true, value: 5 })
    expect(rule('7', 'n')).toEqual({ present: true, value: 7 })
    expect(rule(5.5, 'n').error).toMatch(/integer/)
    expect(rule('5.5', 'n').error).toMatch(/integer/)
    expect(rule(true, 'n').error).toMatch(/integer/)
    expect(rule(0, 'n').error).toMatch(/between 1 and 10/)
    expect(rule(11, 'n').error).toMatch(/between 1 and 10/)
  })

  it('requires booleans to be real booleans', () => {
    const rule = boolean({ default: false })
    expect(rule(undefined, 'flag')).toEqual({ present: true, value: false })
    expect(rule(true, 'flag')).toEqual({ present: true, value: true })
    expect(rule('true', 'flag').error).toMatch(/true or false/)
  })

  it('bounds arrays and validates every item', () => {
    const rule = arrayOf(string({ min: 1, max: 3 }), { maxItems: 2, default: [] })
    expect(rule(undefined, 'list')).toEqual({ present: true, value: [] })
    expect(rule(['a', 'b'], 'list')).toEqual({ present: true, value: ['a', 'b'] })
    expect(rule(['a', 'b', 'c'], 'list').error).toMatch(/2 items or fewer/)
    expect(rule('a', 'list').error).toMatch(/must be an array/)
    expect(rule(['a', ''], 'list').error).toMatch(/list\[1\] must be at least 1/)
  })

  it('accepts only plain objects', () => {
    const rule = object({ required: true })
    expect(rule({ a: 1 }, 'body')).toEqual({ present: true, value: { a: 1 } })
    expect(rule([], 'body').error).toMatch(/must be an object/)
    expect(rule('text', 'body').error).toMatch(/must be an object/)
    expect(rule(undefined, 'body').error).toMatch(/is required/)
  })
})

describe('validateBody', () => {
  it('collects bounded values and ignores unknown keys', () => {
    const result = validateBody(schemas.sessionStart, {
      durationMinutes: 25,
      mode: 'deep_work',
      intent: '  write chapter 1  ',
      extra: 'ignored',
    })
    expect(result.ok).toBe(true)
    expect(result.value).toEqual({ durationMinutes: 25, mode: 'deep_work', intent: 'write chapter 1' })
    expect(result.value.extra).toBeUndefined()
  })

  it('treats a missing or non-object body as empty', () => {
    expect(validateBody(schemas.sessionStart, undefined).ok).toBe(false)
    expect(validateBody(schemas.sessionStart, null).errors).toContain('durationMinutes is required')
    expect(validateBody(schemas.sessionStart, 'text').errors).toContain('durationMinutes is required')
  })

  it('rejects out-of-range durations, modes, and intents', () => {
    expect(validateBody(schemas.sessionStart, { durationMinutes: 0 }).ok).toBe(false)
    expect(validateBody(schemas.sessionStart, { durationMinutes: 121 }).ok).toBe(false)
    expect(validateBody(schemas.sessionStart, { durationMinutes: 25, mode: 'x'.repeat(41) }).ok).toBe(false)
    expect(validateBody(schemas.sessionStart, { durationMinutes: 25, intent: 'x'.repeat(81) }).ok).toBe(false)
    expect(validateBody(schemas.sessionStart, { durationMinutes: 25, intent: null }).value.intent).toBeNull()
  })

  it('validates forest, shop, ranked, chat, offline, and monk-mode payloads', () => {
    expect(validateBody(schemas.forestTree, { speciesId: 'oak', outcome: 'completed', focusMinutes: 25, sessionId: null }).ok).toBe(true)
    expect(validateBody(schemas.forestTree, { outcome: 'exploded' }).ok).toBe(false)
    expect(validateBody(schemas.forestTree, { focusMinutes: 5000 }).ok).toBe(false)

    expect(validateBody(schemas.shopBuy, { itemId: 'maple' }).ok).toBe(true)
    expect(validateBody(schemas.shopBuy, {}).ok).toBe(false)
    expect(validateBody(schemas.shopBuy, { itemId: 'maple', idempotencyKey: 'k'.repeat(129) }).ok).toBe(false)

    expect(validateBody(schemas.rankedMatch, { outcome: 'win', opponentId: 'u2' }).ok).toBe(true)
    expect(validateBody(schemas.rankedMatch, { opponentId: { $ne: null } }).ok).toBe(false)

    expect(validateBody(schemas.chatConversation, {}).value.title).toBe('New conversation')
    expect(validateBody(schemas.chatConversation, { title: 'x'.repeat(201) }).ok).toBe(false)

    expect(validateBody(schemas.offlineSession, { idempotencyKey: 'key-1', payload: { marker: 'A' } }).ok).toBe(true)
    expect(validateBody(schemas.offlineSession, { idempotencyKey: 'key-1', payload: ['bad'] }).ok).toBe(false)
    expect(validateBody(schemas.offlineSession, { payload: {} }).ok).toBe(false)

    expect(validateBody(schemas.monkMode, { enabled: true, blockedDomains: ['social.example'], focusSessionId: null }).ok).toBe(true)
    expect(validateBody(schemas.monkMode, { enabled: 'yes' }).ok).toBe(false)
    expect(validateBody(schemas.monkMode, { blockedDomains: 'social.example' }).ok).toBe(false)
    expect(validateBody(schemas.monkMode, { blockedDomains: Array.from({ length: 101 }, () => 'a.example') }).ok).toBe(false)
  })
})
