import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import { useAccountsStore } from './accountsStore.js'
import { createDynamicStorage, safeSet, safeRemove } from '../Utils/storage.js'

/**
 * USER — the logged-in identity.
 *
 * State is stored per-account (keyed by email) and only populated after a
 * successful register/sign-in. A brand-new account starts completely zeroed:
 * no trees, no XP, no cosmetics, no history. There is no mock or demo user.
 *
 * "Remember me" controls persistence: when checked, the identity persists in
 * localStorage (survives browser restarts); when unchecked, it uses
 * sessionStorage (lasts only for the tab session, cleared on close).
 */

function zeroProfile() {
  return {
    isAuthenticated: false,
    email: '',
    displayName: '',
    avatarInitial: '',
    joinedAt: null,
    role: 'user',
  }
}

// The mode is set right before each sign-in; the storage adapter below reads
// it to decide which backing store to use. Defaults to localStorage (remember).
let rememberMode = true
export function setRememberMode(remember) {
  rememberMode = !!remember
}

// ── Storage utilities ─────────────────────────────────────────────────────

/** Dynamic storage adapter using safe utilities.
 * `rememberMode` is read lazily on every operation — passing its value at
 * store-creation time froze the adapter to the initial `true`, so the
 * "remember me" opt-out never actually used sessionStorage. */
function createDynamicStorageAdapter(getter, setter, remover) {
  return createDynamicStorage(getter, setter, remover, () => rememberMode)
}

// ── Zustand store ─────────────────────────────────────────────────────────

export const useUserStore = create(
  persist(
    (set) => ({
      ...zeroProfile(),

      // Called after a successful register OR verify. `remember` selects the
      // persistence scope via setRememberMode (must run before set so the
      // adapter routes the write correctly).
      signIn: ({ email, displayName, createdAt, role }, remember = true) => {
        setRememberMode(remember)
        set({
          isAuthenticated: true,
          email,
          displayName,
          avatarInitial: (displayName || email || '?')[0].toUpperCase(),
          joinedAt: createdAt || null,
          role: role === 'admin' ? 'admin' : 'user',
        })
      },

      signOut: () => {
        set({ ...zeroProfile() })
        // Safe storage removal using unified utilities
        safeRemove(localStorage, 'ff-user-v2')
        safeRemove(sessionStorage, 'ff-user-v2')
      },

      setDisplayName: (displayName) => {
        const clean = String(displayName || '').trim()
        if (!clean) return
        set({ displayName: clean, avatarInitial: clean[0].toUpperCase() })
        const email = useUserStore.getState().email
        if (email) {
          const acc = useAccountsStore.getState().accounts[email.toLowerCase()]
          if (acc) useAccountsStore.setState((s) => ({
            accounts: { ...s.accounts, [email.toLowerCase()]: { ...acc, displayName: clean } }
          }))
        }
      },

      ensureJoined: () => set((s) => (s.joinedAt ? {} : { joinedAt: new Date().toISOString() })),

      setAvatarInitial: (initial) => {
        const clean = String(initial || '').trim().slice(0, 2).toUpperCase()
        if (clean) set({ avatarInitial: clean })
      },
    }),
    {
      name: 'ff-user-v2',
      // Use the unified dynamic storage adapter
      storage: createDynamicStorageAdapter(
        (k) => localStorage.getItem(k),
        (s, k) => {
          const serialized = typeof s === 'string' ? s : JSON.stringify(s)
          safeSet(localStorage, k, serialized)
          safeRemove(sessionStorage, k)
          if (!rememberMode) {
            safeSet(sessionStorage, k, serialized)
          }
        },
        (k) => {
          safeRemove(localStorage, k)
          safeRemove(sessionStorage, k)
        }
      ),
      partialize: (s) => ({
        isAuthenticated: s.isAuthenticated,
        email: s.email,
        displayName: s.displayName,
        avatarInitial: s.avatarInitial,
        joinedAt: s.joinedAt,
        role: s.role,
      }),
    }
  )
)

// Export a helper for external use: check if user is signed in
export const isSignedIn = () => useUserStore.getState().isAuthenticated