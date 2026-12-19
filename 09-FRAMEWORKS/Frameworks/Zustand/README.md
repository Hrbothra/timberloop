# Zustand Conventions — Timberloop / Focus Forge

This directory contains Zustand-specific state management patterns, store organization, and guidance.

## Store Organization

All Zustand stores live in `04-FRONTEND/State/` with clear, domain-specific naming:

| Store File | Responsibility | Authoritative Source |
|---|---|---|
| `userStore.js` | User profile, auth status | Backend API (sessions) |
| `sessionStore.js` | Focus session state (running/paused/completed) | Backend `/api/session/*` |
| `forestStore.js` | Forest progression, tree growth, species | Backend `/api/forest/*` |
| `shopStore.js` | Inventory, purchases, catalogue | Backend `/api/shop/*` |
| `statsStore.js` | Statistics summaries, daily/weekly metrics | Backend `/api/stats/*` |
| `appearanceStore.js` | Theme, visual preferences | Local/cached, no backend sync |
| `rewardPipeline.js` | XP/currency calculation, reward policy | Domain constants (shared) |
| `roadmapStore.js` | Goals, roadmaps, dependencies, milestones | Backend `/api/planning/*` |
| `goalStore.js` | Individual goals and progress | Backend `/api/planning/*` |
| `themeStore.js` | Theme (light/dark/system), appearance | Local preference |

## Store Pattern: Cached vs Authoritative

### Cached State (UI-local, no backend sync)

```js
// Example: appearanceStore.js
create((set) => ({
  theme: 'system', // 'light' | 'dark' | 'system'
  setTheme: (theme) => set({ theme }),
  toggleTheme: () =>
    set((state) => {
      const themes = ['light', 'dark', 'system']
      const currentIndex = themes.indexOf(state.theme)
      return { theme: themes[(currentIndex + 1) % themes.length] }
    }),
}))
```

### Authoritative State (Backend-synced)

```js
// Example: sessionStore.js — demonstrates server sync
create((set, get) => ({
  currentSession: null,
  isFocused: false,
  
  // Initialise from server on mount
  init: async () => {
    const resp = await fetch('/api/session/active')
    const data = await resp.json()
    set({ currentSession: data.session, isFocused: data.active })
  },
  
  // Start session — writes to backend
  start: async () => {
    const resp = await fetch('/api/session/start', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ duration: 25 }) // minutes
    })
    const { sessionId, status } = await resp.json()
    set({ currentSession: { sessionId, status, startedAt: Date.now() }, isFocused: true })
  },
  
  // Complete session — writes to backend, applies reward policy
  complete: async () => {
    const resp = await fetch('/api/session/complete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
    })
    const { reward, newBalances } = await resp.json()
    set(state => ({
      ...state,
      rewards: { ...state.rewards, ...reward },
      balances: { ...state.balances, ...newBalances },
      currentSession: null,
      isFocused: false,
    }))
  },
}))
```

## Store Middleware (recommended)

- **Serialization middleware**: Ensure stores can be persisted/rehydrated
- **Bound action middleware**: Auto-bind actions to avoid `this` context issues
- **Storage middleware**: Optional localStorage sync for cached state only (never auth data)

```js
// Example middleware setup
import createMiddleware from 'zustand/middleware'
import createPersist from 'zustand/persist'

const authMiddleware = (set, get, api) => {
  // Sync authenticated user on store init
  // Never persists tokens to localStorage
}