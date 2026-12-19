import { describe, expect, it } from 'vitest'
import { createAuthToken, hashAuthToken, isAuthToken } from '../services/authTokens.js'

describe('authentication tokens', () => {
  it('creates random 256-bit tokens and stores only a stable digest', () => {
    const first = createAuthToken()
    const second = createAuthToken()
    expect(isAuthToken(first)).toBe(true)
    expect(first).not.toBe(second)
    expect(hashAuthToken(first)).toMatch(/^[a-f0-9]{64}$/)
    expect(hashAuthToken(first)).not.toBe(first)
  })

  it('rejects malformed tokens before database access', () => {
    expect(isAuthToken(null)).toBe(false)
    expect(isAuthToken('not-a-token')).toBe(false)
  })
})
