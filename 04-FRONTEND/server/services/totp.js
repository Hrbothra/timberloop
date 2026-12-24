/**
 * totp.js — dependency-free RFC 6238 TOTP (2FA) + recovery codes + secret
 * encryption at rest (AES-256-GCM when FF_MFA_ENCRYPTION_KEY is provided).
 */

import {
  createCipheriv,
  createDecipheriv,
  createHash,
  createHmac,
  randomBytes,
  timingSafeEqual,
} from 'node:crypto'

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
const TOTP_PERIOD_SECONDS = 30
const TOTP_DIGITS = 6

export function base32Encode(buffer) {
  const bytes = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer)
  let bits = 0
  let value = 0
  let output = ''
  for (let i = 0; i < bytes.length; i += 1) {
    value = (value << 8) | bytes[i]
    bits += 8
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31]
      bits -= 5
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31]
  }
  return output
}

export function base32Decode(input) {
  const cleaned = String(input || '')
    .toUpperCase()
    .replace(/[^A-Z2-7]/g, '')
  let bits = 0
  let value = 0
  const out = []
  for (let i = 0; i < cleaned.length; i += 1) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i])
    if (idx === -1) continue
    value = (value << 5) | idx
    bits += 5
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff)
      bits -= 8
    }
  }
  return Buffer.from(out)
}

export function generateTotpSecret(byteLength = 20) {
  return base32Encode(randomBytes(byteLength))
}

export function generateTotpCode(secretBase32, timestampMs = Date.now(), { period = TOTP_PERIOD_SECONDS, digits = TOTP_DIGITS } = {}) {
  const key = base32Decode(secretBase32)
  const counter = Math.floor(timestampMs / 1000 / period)
  const counterBuf = Buffer.alloc(8)
  counterBuf.writeBigUInt64BE(BigInt(counter))

  const digest = createHmac('sha1', key).update(counterBuf).digest()
  const offset = digest[digest.length - 1] & 0x0f
  const binary =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff)

  const mod = 10 ** digits
  return String(binary % mod).padStart(digits, '0')
}

export function verifyTotpCode(secretBase32, code, timestampMs = Date.now(), { window = 1, period = TOTP_PERIOD_SECONDS, digits = TOTP_DIGITS } = {}) {
  const normalized = String(code || '').replace(/\s+/g, '')
  if (!/^\d{6}$/.test(normalized) && digits === 6) return false
  if (normalized.length !== digits || !/^\d+$/.test(normalized)) return false
  if (!secretBase32) return false

  const targetBuf = Buffer.from(normalized, 'utf8')
  for (let offset = -window; offset <= window; offset += 1) {
    const candidate = generateTotpCode(secretBase32, timestampMs + offset * period * 1000, { period, digits })
    const candidateBuf = Buffer.from(candidate, 'utf8')
    if (candidateBuf.length === targetBuf.length && timingSafeEqual(candidateBuf, targetBuf)) {
      return true
    }
  }
  return false
}

export function buildOtpAuthUri({ secret, email, issuer = 'Timberloop' }) {
  const label = encodeURIComponent(`${issuer}:${String(email || 'user').trim()}`)
  const params = new URLSearchParams({
    secret,
    issuer,
    algorithm: 'SHA1',
    digits: String(TOTP_DIGITS),
    period: String(TOTP_PERIOD_SECONDS),
  })
  return `otpauth://totp/${label}?${params.toString()}`
}

export function generateRecoveryCodes(count = 8) {
  const codes = []
  for (let i = 0; i < count; i += 1) {
    const raw = randomBytes(5).toString('hex').toUpperCase()
    codes.push(`${raw.slice(0, 5)}-${raw.slice(5, 10)}`)
  }
  return codes
}

export function hashRecoveryCode(code) {
  const normalized = String(code || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
  return createHash('sha256').update(normalized).digest('hex')
}

export function verifyAndConsumeRecoveryCode(hashedCodes, inputCode) {
  const list = Array.isArray(hashedCodes) ? hashedCodes : []
  const normalized = String(inputCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (normalized.length < 8) return { ok: false, remaining: list }
  const inputHash = Buffer.from(hashRecoveryCode(normalized), 'hex')
  let matchIndex = -1
  for (let i = 0; i < list.length; i += 1) {
    const candidate = String(list[i] || '')
    if (!/^[a-f0-9]{64}$/i.test(candidate)) continue
    const candBuf = Buffer.from(candidate, 'hex')
    if (candBuf.length === inputHash.length && timingSafeEqual(candBuf, inputHash)) {
      matchIndex = i
    }
  }
  if (matchIndex === -1) return { ok: false, remaining: list }
  return {
    ok: true,
    remaining: list.filter((_, idx) => idx !== matchIndex),
  }
}

function deriveKey(rawKey) {
  return createHash('sha256').update(String(rawKey)).digest()
}

export function encryptMfaSecret(secretBase32, env = process.env) {
  const rawKey = String(env.FF_MFA_ENCRYPTION_KEY || '').trim()
  if (!rawKey) {
    if (env.NODE_ENV === 'production') {
      throw new Error('FF_MFA_ENCRYPTION_KEY is required to store 2FA secrets in production.')
    }
    return `plain:${secretBase32}`
  }
  const key = deriveKey(rawKey)
  const iv = randomBytes(12)
  const cipher = createCipheriv('aes-256-gcm', key, iv)
  const encrypted = Buffer.concat([cipher.update(secretBase32, 'utf8'), cipher.final()])
  const tag = cipher.getAuthTag()
  return `enc:${iv.toString('hex')}:${tag.toString('hex')}:${encrypted.toString('hex')}`
}

export function decryptMfaSecret(stored, env = process.env) {
  if (!stored) return null
  if (stored.startsWith('plain:')) return stored.slice(6)
  if (!stored.startsWith('enc:')) return stored
  const rawKey = String(env.FF_MFA_ENCRYPTION_KEY || '').trim()
  if (!rawKey) {
    throw new Error('FF_MFA_ENCRYPTION_KEY is required to decrypt stored 2FA secrets.')
  }
  const parts = stored.split(':')
  if (parts.length !== 4) throw new Error('Malformed encrypted MFA secret.')
  const [, ivHex, tagHex, dataHex] = parts
  const key = deriveKey(rawKey)
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(ivHex, 'hex'))
  decipher.setAuthTag(Buffer.from(tagHex, 'hex'))
  const decrypted = Buffer.concat([decipher.update(Buffer.from(dataHex, 'hex')), decipher.final()])
  return decrypted.toString('utf8')
}
