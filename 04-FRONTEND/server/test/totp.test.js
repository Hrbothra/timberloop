import { describe, expect, it } from 'vitest'
import {
  base32Decode,
  base32Encode,
  buildOtpAuthUri,
  decryptMfaSecret,
  encryptMfaSecret,
  generateRecoveryCodes,
  generateTotpCode,
  generateTotpSecret,
  hashRecoveryCode,
  verifyAndConsumeRecoveryCode,
  verifyTotpCode,
} from '../services/totp.js'

describe('TOTP 2FA service', () => {
  it('round-trips Base32 encoding and decoding', () => {
    const raw = Buffer.from('12345678901234567890', 'utf8')
    const encoded = base32Encode(raw)
    expect(encoded).toBe('GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ')
    expect(base32Decode(encoded).equals(raw)).toBe(true)
  })

  it('matches RFC 6238 SHA-1 test vector for T=59s', () => {
    const secret = base32Encode(Buffer.from('12345678901234567890', 'utf8'))
    expect(generateTotpCode(secret, 59_000, { digits: 8 })).toBe('94287082')
    expect(generateTotpCode(secret, 59_000, { digits: 6 })).toBe('287082')
  })

  it('verifies codes within ±1 step window and rejects stale or malformed codes', () => {
    const secret = generateTotpSecret()
    const now = 1_700_000_000_000
    const current = generateTotpCode(secret, now)
    const prev = generateTotpCode(secret, now - 30_000)
    const stale = generateTotpCode(secret, now - 120_000)

    expect(verifyTotpCode(secret, current, now)).toBe(true)
    expect(verifyTotpCode(secret, prev, now)).toBe(true)
    expect(verifyTotpCode(secret, stale, now)).toBe(false)
    expect(verifyTotpCode(secret, 'abcdef', now)).toBe(false)
    expect(verifyTotpCode(secret, '123', now)).toBe(false)
  })

  it('builds a valid otpauth URI', () => {
    const uri = buildOtpAuthUri({ secret: 'JBSWY3DPEHPK3PXP', email: 'a@b.com', issuer: 'Timberloop' })
    expect(uri).toContain('otpauth://totp/')
    expect(uri).toContain('secret=JBSWY3DPEHPK3PXP')
    expect(uri).toContain('issuer=Timberloop')
  })

  it('hashes, verifies, and consumes single-use recovery codes', () => {
    const codes = generateRecoveryCodes(4)
    expect(codes).toHaveLength(4)
    const hashes = codes.map(hashRecoveryCode)

    const used = verifyAndConsumeRecoveryCode(hashes, codes[1])
    expect(used.ok).toBe(true)
    expect(used.remaining).toHaveLength(3)

    const replay = verifyAndConsumeRecoveryCode(used.remaining, codes[1])
    expect(replay.ok).toBe(false)
  })

  it('encrypts and decrypts MFA secrets with AES-256-GCM when key is set', () => {
    const secret = generateTotpSecret()
    const env = { NODE_ENV: 'production', FF_MFA_ENCRYPTION_KEY: 'super-secret-mfa-key-for-tests' }
    const encrypted = encryptMfaSecret(secret, env)
    expect(encrypted.startsWith('enc:')).toBe(true)
    expect(encrypted).not.toContain(secret)
    expect(decryptMfaSecret(encrypted, env)).toBe(secret)
    expect(() => encryptMfaSecret(secret, { NODE_ENV: 'production' })).toThrow(/FF_MFA_ENCRYPTION_KEY/)
  })
})
