/**
 * createTimberloopStore — Timberloop / Focus Forge
 * 
 * Factory function that creates a properly configured Zustand store
 * with middleware, persistence, and conventions specific to this project.
 * 
 * Usage:
 *   const store = createTimberloopStore(initialState);
 *   export default store;
 */

import create from 'zustand';
import createPersist from 'zustand/middleware/persist';
import createThunk from 'zustand/middleware/thunk';

// ============================================
// Persistence Configuration
// ============================================

// Note: Only cache UI-local state to localStorage.
// NEVER persist authentication tokens, user IDs, or sensitive data.

const persistMiddleware = createPersist({
  name: 'timberloop-storage',
  // Only persist these keys — everything else is ephemeral
  partState: (state) => ({
    appearance: state.appearance,
    theme: state.theme,
    // UI preferences only
  }),
  // Store in sessionStorage for tab isolation, or localStorage for persistence
  // Use sessionStorage for: form-in-progress, temporary UI state
  // Use localStorage for: persistent preferences, theme choices
  storage: sessionStorage, // or localStorage
  // Rehydrate on mount
  resume: false, // Don't auto-resume; let apps decide
});

// ============================================
// Store Enhancer
// ============================================

/**
 * Creates a Zustand store with Timberloop conventions.
 * 
 * @param {Object} options - Store configuration
 * @param {Object} options.initialState - Initial state object
 * @param {Object} options.persist - Whether to persist (defaults to sessionStorage only)
 * @param {Function} options.enhancer - Additional enhancer(s)
 * @returns {Function} Zustand create function
 */
export function createTimberloopStore(options = {}) {
  const {
    initialState = {},
    persist = false,
    enhancer,
  } = options;

  // Build middleware stack
  const middleware = [persistMiddleware];

  if (persist) {
    middleware.push(
      // Add any additional persistence middleware here
    );
  }

  // Default enhancer chain
  const defaultEnhancer = (create) => (...args) =>
    create(...args, ...middleware);

  // Use provided enhancer or default
  const finalEnhancer = enhancer || defaultEnhancer;

  // Create the store
  const store = create(finalEnhancer)(initialState);

  return store;
}

// ============================================
// Utility: bindActions
// ============================================

/**
 * Automatically bind all action functions in a store.
 * Prevents `this` context issues when passing callbacks.
 * 
 * @param {Object} store - Zustand store instance
 * @returns {Object} Store with bound actions
 */
export function bindActions(store) {
  const bound = {};
  
  Object.keys(store.getState()).forEach((key) => {
    const value = store[key];
    if (typeof value === 'function') {
      bound[key] = value.bind(store);
    }
  });
  
  return bound;
}

// ============================================
// Example: Appearance Store (cached UI state)
// ============================================

/**
 * Appearance Store — Cached UI preferences only
 * 
 * This store manages client-side only state:
 * - Theme preference (light/dark/system)
 * - Visual preferences
 * - Never stores auth data or user profiles
 * 
 * @example
 * import { createTimberloopStore } from '@/State/utils';
 * 
 * const useAppearance = createTimberloopStore({
 *   name: 'appearance',
 *   persist: true, // Only this store persists
 *   ance: {
 *     theme: 'system', // 'light' | 'dark' | 'system'
 *     contrast: 'normal',
 *     reducedMotion: false,
 *   },
 * });
 * 
 * export default useAppearance;
 */

// ============================================
// Example: Session Store (authoritative sync)
// ============================================

/**
 * Session Store — Demonstrates server-synced pattern
 * 
 * Note: This is a conceptual pattern. Actual server sync
 * is handled via API calls in component effects.
 * 
 * @example
 * import { createTimberloopStore, bindActions } from '@/State/utils';
 * 
 * const useSession = createTimberloopStore({
 *   name: 'session',
 *   initialState: {
 *     currentSession: null,
 *     isFocused: false,
 *     error: null,
 *   },
 * });
 * 
 * // Bind actions for consistent this context
 * export const sessionActions = bindActions(useSession);
 * 
 * export default useSession;
 */

export {
  createTimberloopStore,
  bindActions,
  persistMiddleware,
};