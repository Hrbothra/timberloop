/**
 * Storage Utility — centralized safe read/write for localStorage/sessionStorage.
 *
 * Every operation is a no-op on failure (quota exceeded, private mode, disabled
 * storage, SSR) so a storage problem can never crash a store or the app.
 * Callers get `null`/`false` and can decide how to degrade.
 */

const DEFAULT_USER_KEY = 'ff-user-v2'

/** @returns {boolean} true when the provider looks usable. */
function usable(storage) {
  return Boolean(storage && typeof storage.getItem === 'function')
}

/**
 * Safely get an item from a storage provider.
 * @param {Storage} storage
 * @param {string} key
 * @returns {string|null}
 */
function safeGet(storage, key) {
  if (!usable(storage)) return null
  try {
    const item = storage.getItem(key)
    return item != null ? item : null
  } catch {
    return null
  }
}

/**
 * Safely set an item. Returns true on success.
 * @param {Storage} storage
 * @param {string} key
 * @param {string} value
 * @returns {boolean}
 */
function safeSet(storage, key, value) {
  if (!usable(storage)) return false
  try {
    storage.setItem(key, value)
    return true
  } catch {
    return false
  }
}

/** Safely remove an item. Returns true on success. */
function safeRemove(storage, key) {
  if (!usable(storage)) return false
  try {
    storage.removeItem(key)
    return true
  } catch {
    return false
  }
}

/**
 * Parse a Zustand-persisted JSON blob. Only `{ state, ... }` shapes are
 * accepted; anything else (legacy primitives, corrupt text) returns null.
 * @param {string|null} raw
 * @returns {object|null}
 */
function safeParseJSON(raw) {
  if (raw == null) return null
  try {
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === 'object' && parsed.state ? parsed : null
  } catch {
    return null
  }
}

/**
 * Serialize without throwing on circular references / BigInt.
 * @param {unknown} value
 * @returns {string|null}
 */
function safeStringify(value) {
  try {
    return JSON.stringify(value)
  } catch {
    return null
  }
}

/**
 * Read a persisted blob from a storage getter (Zustand persist v4/v5 style).
 * @param {(key: string) => string|null} getter
 * @param {string} [name]
 * @returns {object|null}
 */
function readFrom(getter, name = DEFAULT_USER_KEY) {
  try {
    return safeParseJSON(typeof getter === 'function' ? getter(name) : null)
  } catch {
    return null
  }
}

/**
 * Storage adapter that routes writes to localStorage or sessionStorage based
 * on the live "remember me" choice.
 *
 * @param {(key: string) => string|null} getter
 * @param {(value: string, key: string) => void} setter  (unused directly; kept
 *        for backwards compatibility with earlier call sites)
 * @param {(key: string) => void} remover
 * @param {() => boolean} [getRememberMode] Lazily read so toggling "remember
 *        me" after the store is created still takes effect.
 */
function createDynamicStorage(getter, setter, remover, getRememberMode = () => true) {
  const remember = () => {
    try {
      return Boolean(getRememberMode())
    } catch {
      return true
    }
  }

  return {
    getItem: (name) => {
      const key = name || DEFAULT_USER_KEY
      // Prefer the session copy when the user opted out of persistence.
      if (!remember()) {
        return readFrom(getter, key) || safeParseJSON(safeGet(sessionStorage, key))
      }
      return readFrom(getter, key) || safeParseJSON(safeGet(sessionStorage, key))
    },
    setItem: (name, value) => {
      const key = name || DEFAULT_USER_KEY
      const serialized = typeof value === 'string' ? value : safeStringify(value)
      if (serialized == null) return
      if (remember()) {
        safeSet(localStorage, key, serialized)
        safeRemove(sessionStorage, key)
      } else {
        safeSet(sessionStorage, key, serialized)
        safeRemove(localStorage, key)
      }
    },
    removeItem: (name) => {
      const key = name || DEFAULT_USER_KEY
      safeRemove(localStorage, key)
      safeRemove(sessionStorage, key)
    },
  }
}

export { readFrom, createDynamicStorage, safeGet, safeSet, safeRemove, safeParseJSON, safeStringify }
