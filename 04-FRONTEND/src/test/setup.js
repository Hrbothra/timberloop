import '@testing-library/jest-dom';

/**
 * The jsdom build used by vitest here does not expose Web Storage, so any
 * store using zustand's `persist` middleware throws
 * "Cannot read properties of undefined (reading 'setItem')" on first write.
 * A minimal in-memory implementation is enough for tests: persisting across
 * reloads is the browser's job, not the test's.
 */
function createMemoryStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(String(key)) ? store.get(String(key)) : null),
    setItem: (key, value) => void store.set(String(key), String(value)),
    removeItem: (key) => void store.delete(String(key)),
    clear: () => store.clear(),
    key: (index) => [...store.keys()][index] ?? null,
    get length() {
      return store.size;
    },
  };
}

for (const name of ['localStorage', 'sessionStorage']) {
  if (typeof globalThis[name] === 'undefined') {
    Object.defineProperty(globalThis, name, {
      value: createMemoryStorage(),
      configurable: true,
      writable: true,
    });
  }
}
