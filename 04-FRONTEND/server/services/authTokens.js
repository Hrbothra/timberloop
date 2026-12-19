import { createHash, randomBytes } from 'node:crypto'

export function createAuthToken() {
  return randomBytes(32).toString('hex')
}

export function hashAuthToken(token) {
  return createHash('sha256').update(token).digest('hex')
}

export function isAuthToken(token) {
  return typeof token === 'string' && /^[a-f0-9]{64}$/.test(token)
}
