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
 * Passwords are stored as salted SHA-256 hashes (Web Crypto, PBKDF2-lite).
 * Never in plaintext. When the real auth API ships, this module becomes the
 * client that speaks to it — the store surface stays identical.
 */

// ── Hashing (salted SHA-256 via Web Crypto) ────────────────────────────────
function randomSalt() {
  const bytes = new Uint8Array(16)
  if (globalThis.crypto?.getRandomValues) {
    crypto.getRandomValues(bytes)
  } else {
    for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256)
  }
  return Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('')
}

async function hashPassword(password, salt) {
  const data = new TextEncoder().encode(`${salt}:${password}`)
  if (globalThis.crypto?.subtle) {
    const buf = await crypto.subtle.digest('SHA-256', data)
    return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('')
  }
  // Fallback (non-secure contexts) — still not stored in plaintext.
  let h = 5381
  for (const b of data) h = ((h << 5) + h + b) >>> 0
  return `fallback-${h.toString(16)}-${salt}`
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
        if (!EMAIL_RE.test(email)) return { ok: false, error: 'Enter a valid email address.' }
        if (!password || password.length < 8) return { ok: false, error: 'Password must be at least 8 characters.' }
        const name = sanitizeName(displayName || email.split('@')[0])
        if (get().accounts[normalized]) return { ok: false, error: 'An account with that email already exists.' }

        const salt = randomSalt()
        const hash = await hashPassword(password, salt)
        set((s) => ({
          accounts: {
            ...s.accounts,
            [normalized]: {
              displayName: name,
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
        const hash = await hashPassword(password, acc.salt)
        if (hash !== acc.hash) return { ok: false, error: 'Incorrect password.' }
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