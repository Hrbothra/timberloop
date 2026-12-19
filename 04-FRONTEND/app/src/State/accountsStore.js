import { create } from 'zustand'
import { persist } from 'zustand/middleware'

/**
 * AUTH — local accounts layer.
 *
 * The backend HTTP auth isn't wired up yet (Q8/Q9/Q10 open), so this is a
 * self-contained account registry that makes the Login/Register experience
 * real: users create an account, sign in and out, and every new account
 * starts from a clean, zeroed state. There are NO pre-seeded or mock
 * accounts — everyone registers fresh.
 *
 * This local fallback uses PBKDF2-SHA256. The server remains authoritative
 * for public accounts and uses bcrypt; local records are never sent to it.
 */

const PBKDF2_ITERATIONS = 600_000
const MAX_PASSWORD_LENGTH = 128

function randomSalt() {
  const bytes = new Uint8Array(16)
  if (!globalThis.crypto?.getRandomValues) throw new Error('Secure password storage is unavailable in this browser.')
  crypto.getRandomValues(bytes)
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

async function hashPassword(password, salt) {
  if (!globalThis.crypto?.subtle) throw new Error('Secure password storage is unavailable in this browser.')
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits'])
  const bits = await crypto.subtle.deriveBits(
    { name: 'PBKDF2', hash: 'SHA-256', salt: Uint8Array.from(salt.match(/.{2}/g), (byte) => parseInt(byte, 16)), iterations: PBKDF2_ITERATIONS },
    key,
    256,
  )
  return Array.from(new Uint8Array(bits), (b) => b.toString(16).padStart(2, '0')).join('')
}

async function legacyHashPassword(password, salt) {
  const data = new TextEncoder().encode(`${salt}:${password}`)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, '0')).join('')
}

function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase()
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

/** Trim helper for display name. */
export function sanitizeName(name) {
  return String(name || '').replace(/\s+/g, ' ').trim()
}

export const useAccountsStore = create(
  persist(
    (set, get) => ({
      // email (normalized) -> { nameHash, saltHash, displayName, createdAt }
      accounts: {},

      register: async ({ email, password, displayName }) => {
        const normalized = normalizeEmail(email)
        if (!EMAIL_RE.test(normalizeEmail(email))) return { ok: false, error: 'Enter a valid email address.' }
        if (!password || password.length < 8 || password.length > MAX_PASSWORD_LENGTH) return { ok: false, error: `Password must be 8 to ${MAX_PASSWORD_LENGTH} characters.` }
        if (!globalThis.crypto?.subtle || !globalThis.crypto?.getRandomValues) return { ok: false, error: 'Secure password storage is unavailable in this browser.' }
        const name = sanitizeName(displayName || email.split('@')[0])
        if (get().accounts[normalized]) return { ok: false, error: 'An account with that email already exists.' }

        const salt = randomSalt()
        const hash = await hashPassword(password, salt)
        set((s) => ({
          accounts: {
            ...s.accounts,
            [normalized]: {
              displayName: name,
              algorithm: 'PBKDF2-SHA256',
              iterations: PBKDF2_ITERATIONS,
              salt,
              hash,
              createdAt: new Date().toISOString(),
            },
          },
        }))
        return { ok: true, email: normalized, displayName: name }
      },

      verify: async ({ email, password }) => {
        const normalized = normalizeEmail(email)
        const acc = get().accounts[normalized]
        if (!acc) return { ok: false, error: 'No account found for that email.' }
        if (typeof password !== 'string' || password.length > MAX_PASSWORD_LENGTH) return { ok: false, error: 'Incorrect password.' }
        const legacy = !acc.algorithm && typeof acc.salt === 'string' && typeof acc.hash === 'string'
        if (!legacy && (acc.algorithm !== 'PBKDF2-SHA256' || acc.iterations !== PBKDF2_ITERATIONS)) return { ok: false, error: 'Incorrect password.' }
        const hash = legacy ? await legacyHashPassword(password, acc.salt) : await hashPassword(password, acc.salt)
        if (hash !== acc.hash) return { ok: false, error: 'Incorrect password.' }
        if (legacy) {
          const salt = randomSalt()
          const upgradedHash = await hashPassword(password, salt)
          set((state) => ({
            accounts: {
              ...state.accounts,
              [normalized]: { ...state.accounts[normalized], algorithm: 'PBKDF2-SHA256', iterations: PBKDF2_ITERATIONS, salt, hash: upgradedHash },
            },
          }))
        }
        return { ok: true, email: normalized, displayName: acc.displayName, createdAt: acc.createdAt }
      },

      // No hard-coded accounts. Ever.
      hasAccounts: () => Object.keys(get().accounts).length > 0,

      clearAccounts: () => set({ accounts: {} }),
    }),
    {
      name: 'ff-accounts-v1',
      partialize: (s) => ({ accounts: s.accounts }),
    },
  ),
)
