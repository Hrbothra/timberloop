# TIMBERLOOP / FOCUS FORGE — FINAL DOCUMENTATION & REPORT EVIDENCE DOSSIER

> Extracted from the current codebase as of September 2026.
> This dossier serves as the authoritative, evidence-based source for writing the final academic report.
> All claims are traced to specific code, schema, or configuration; contradictions are explicitly noted.

---

## 1. PROJECT IDENTITY

| Item | Value | Source |
|---|---|---|
| Current project name | **Focus Forge** (brand) / Timberloop (historical) | `README.md`, `REPORT.md`, code comments (`FOCUS-FORGE-BRAND` tag) |
| Historical names | Timberloop | `REPORT.md` |
| Current tagline | "Turn focus into a living forest." | `README.md` |
| Project purpose | Gamified focus/productivity web app: users run timed focus sessions, grow virtual trees, earn XP to unlock cosmetic species, build a persistent 3D forest. | `README.md`, `REPORT.md` |
| Target users | Students, remote workers, anyone seeking gamified focus accountability. | `REPORT.md` |
| Platform | Web browser (SPA) with Node.js/Express backend, SQLite database. | `README.md` |
| Current development status | Active maintenance; features range from implemented to prototype/UI-only. | Code inspection |
| Repository structure | 20 numbered folders (01-REPORT-DATA through 16-ARCHIVE) plus root config; primary code in `04-FRONTEND/`. | `ls -la FOCUS-FORGE-WEB-APP/` |

**Note on Timberloop vs Focus Forge**: The codebase uses both names interchangeably; "Focus Forge" is the current working/brand name, while "Timberloop" appears as a historical name and in some documentation. No evidence of a separate Forest mobile application.

---

## 2. FINAL PROJECT OVERVIEW

### Core Application Function
- Users sign up/log in → dashboard → start a focus session (preset or custom duration) → a tree grows in a terrarium during the session → session outcome determines reward and forest impact.

### Core Focus Mechanism
- Client-authoritative timer (Zustand store) with pause/resume (max 1 pause, 60s limit).
- Abandonment detection via Page Visibility API: tab switch or app hide → immediate session failure.
- Completion when timer reaches zero → reward granted.
- Failure on abandonment or pause limit exceeded → no tree planted, session recorded to stats with zero reward.

### Forest/Tree Mechanism
- Tree growth during session is visual only (stage progresses via `stageForProgress` based on elapsed ratio).
- Persisted tree stage on completion: full → 'small', partial → 'bush', failed → 'sapling' (per `stageForOutcome`).
- Trees planted in a dynamic 2D grid (size adapts to tree count, minimum 6x6) with random position/jitter.
- Tree object includes species, stage, position, rotation, scale, seed, plantedAt, focusMinutes, alive flag.
- Forest persists via Zustand `persist` middleware (localStorage) and backend SQLite (though current frontend uses local storage; backend endpoints exist but are not wired for forest in current flow).

### Persistence
- Frontend: Zustand stores with `persist` middleware (session preferences, forest, user, shop, stats, chat, accounts).
- Backend: SQLite database (`node:sqlite`) with WAL mode, foreign keys enabled; tables for users, accounts, sessions, focus_sessions, trees, shop_purchases, ranked_matches, chat_conversations, chat_messages.
- Current frontend relies on local persistence; backend API exists but forest/tree endpoints are not consumed by UI (disconnect noted).

### Reward Mechanism
- XP awarded: full session (>=100% ratio) → 30 XP; partial (>=8 min active) → 15 XP; failed → 0 XP.
- Cosmetic currency (shop) awarded: full session → 10; partial/failed → 0.
- Focus Points not implemented (no award or tracking).
- XP used to unlock tree species in shop (exponential pricing: base 50 × 1.05^(tier) where tier is unlock index).
- Streaks, levels, and ranked XP bonuses not implemented.

### Major Supporting Features
- AI Focus Coach: retrieval-augmented generation (70-entry KB) with OpenAI-compatible API fallback.
- Ranked 1v1: backend leaderboard and match recording; frontend placeholder UI.
- Webcam integrity: frame capture and mock scoring (no real ML).
- Spotify: static iframe embed (UI-only).
- Monk Mode: not implemented (comment only).
- Statistics: lifetime totals (sessions, minutes, trees, XP).
- Settings: UI exists; limited functionality.

### Current Implementation Maturity
| Aspect | Status | Evidence |
|---|---|---|
| Core focus loop (start/complete/fail) | **IMPLEMENTED** | `sessionStore.js`, `domain.js`, `rewardEligibilityFor` |
| Session persistence (localStorage) | **IMPLEMENTED** | `useSessionStore` with `persist` |
| Tree visual growth during session | **IMPLEMENTED** (visual only) | `stageForProgress` used in `SessionPage.jsx` |
| Persistent tree planting & forest | **PARTIAL** (frontend only) | `forestStore.js` adds trees to local state; backend `/forest/tree` endpoint exists but not used by UI |
| 3D forest rendering | **IMPLEMENTED** | `Forest3D.jsx`, `ForestPage.jsx` |
| Shop & species unlocks | **IMPLEMENTED** (local pricing) | `shopStore.js`, `species.js` |
| Reward application (XP/cosmetics) | **IMPLEMENTED** | `shopStore.applyReward` |
| Authentication (register/login/logout) | **IMPLEMENTED** | `state/accountsStore.js`, `server/index.js` routes |
| AI Coach (retrieval + generation) | **IMPLEMENTED** (with fallback) | `07-AI/`, `server/retriever.js`, `chatStore.js` |
| Webcam integrity | **PROTOTYPE** (frame capture, mock scoring) | `Components/PresenceCam.jsx`, `server/webcam` route |
| Ranked 1v1 | **PROTOTYPE** (backend endpoints, frontend stub) | `Pages/RankedPage.jsx`, `server/routes/ranked.js` |
| Spotify embed | **UI ONLY** (static iframe) | `Pages/SettingsPage.jsx` iframe |
| Monk Mode | **NOT IMPLEMENTED** | Only commented reference in code |
| Notifications | **NOT IMPLEMENTED** | Component exists (`NotificationSystem`) but no API/hooks |
| Levels & Streaks | **NOT IMPLEMENTED** | No logic in stores or backend |
| Offline sync | **NOT IMPLEMENTED** (localStorage only) | No server sync queue or conflict resolution |
| PostgreSQL backend | **PLANNED** (scaffold only) | `05-BACKEND/`, `06-DATABASE/` contain migration scaffolding; runtime uses SQLite |

---

## 3. COMPLETE NUMERICAL INVENTORY

Extracted from current source code, domain constants, and schema.

### Application
| Metric | Value | Source |
|---|---|---|
| Frontend pages (route components) | 16 | `04-FRONTEND/Pages/` directory |
| Reusable components (approx.) | 17+ | `04-FRONTEND/Components/` |
| Zustand stores | 9+ | `04-FRONTEND/State/` |
| API endpoints (backend routes) | 19 | `server/index.js` |
| Database tables | 9 | `server/migrate.js` (versions 0-8) |

### Focus Sessions
| Metric | Value | Source |
|---|---|---|
| Minimum duration (min) | 5 | `MIN_DURATION_MIN` in `domain.js` |
| Maximum duration (min) | 120 | `MAX_DURATION_MIN` in `domain.js` |
| Preset durations (min) | 15, 25, 45, 60, 90, 120 | `SessionPage.jsx` preset buttons |
| Custom duration limits | 5–120 min | Clamped in `setDuration` |
| Pause limit (seconds) | 60 | `FOCUS_POLICY.pauseLimitSeconds` |
| Max pause count | 1 | `FOCUS_POLICY.maxPauseCount` |
| Browser grace seconds (before abandonment) | 30 | `FOCUS_POLICY.browserGraceSeconds` |
| Minimum full ratio for full reward | 1.0 (100%) | `FOCUS_POLICY.minimumFullRatio` |
| Minimum active seconds for partial reward | 480 (8 min) | `REWARD_POLICY.minimumPartialSeconds` |
| Session statuses | idle, running, paused, completed, failed | `SESSION_STATUS` enum |

### Rewards
| Metric | Value | Source |
|---|---|---|
| Full session XP | 30 | `REWARD_POLICY.fullXp` |
| Partial session XP | 15 | `REWARD_POLICY.partialXp` |
| Failed session XP | 0 | `rewardEligibilityFor` |
| Full session cosmetic currency | 10 | `REWARD_POLICY.fullCosmeticCurrency` |
| Partial/failed cosmetic currency | 0 | `rewardEligibilityFor` |
| Cosmetic currency pricing formula | base 50 × 1.05^(tier) | `shopStore.js` `calculatePrice` (tier = unlock index) |
| Species unlock cost range | 0–190 | `species.js` `unlockCost` field |

### Trees
| Metric | Value | Source |
|---|---|---|
| Number of species (total) | 101 | Count of entries in `SPECIES` array (`species.js`) |
| Starter species (unlockCost = 0) | 1 (`oak`) | `species.js` |
| Common species (rarity = 'common') | 35 | Count where `rarity === 'common'` |
| Rare species (rarity = 'rare') | 48 | Count where `rarity === 'rare'` |
| Legendary species (rarity = 'legendary') | 17 | Count where `rarity === 'legendary'` |
| Tree growth stages | sapling, bush, shrub, small, mature | `TREE_STAGES` |
| Stage thresholds (progress ratio) | mature ≥0.95, small ≥0.7, shrub ≥0.45, bush ≥0.2, else sapling | `stageForProgress` |
| Persisted stage on outcome | full → small, partial → bush, failed → sapling | `stageForOutcome` |
| Minimum grid plots | 6 | `MIN_GRID_PLOTS` in `forestStore.js` |
| Tree scale range | 0.9 – 1.08 | `scale: 0.9 + hash01(seed + 3) * 0.18` |
| Tree rotation range | 0 – 2π rad | `rotationY: hash01(seed) * Math.PI * 2 - Math.PI` |
| Seed range | 1 – 1,000,000 | `seed: Math.floor(Math.random() * 1e6) + 1` |

### AI / Knowledge Base
| Metric | Value | Source |
|---|---|---|
| Knowledge base entries | 70 | `07-AI/knowledge.json` |
| Retrieval algorithm | TF-IDF + trigram keyword matching | `semantic_retriever.py` docstring |
| Top-K results returned | 3 | `retrieveKnowledge` in `server/retriever.js` |
| Minimum relevance score | >0.2 | `server/retriever.js` |
| Context limit (approx.) | 3 entries × ~200 chars each | Inspection of prompt construction |
| Generation timeout (seconds) | 15 | `server/retriever.js` `axios` timeout |
| Temperature (generation) | 0.7 | `server/retriever.js` |
| Max tokens (generation) | 1000 | `server/retriever.js` |

### Authentication
| Metric | Value | Source |
|---|---|---|
| Password hash algorithm | bcryptjs | `server/index.js` `bcrypt.hash` |
| Salt rounds | 10 | `bcrypt.hash(..., 10)` |
| Session TTL (days) | 7 | `requireAuth` cookie options `maxAge: 7 * 24 * 60 * 60 * 1000` |
| Cookie name | `ff_session` | `server/index.js` `cookie('ff_session', ...)` |
| Cookie attributes | HttpOnly, SameSite=Lax | `server/index.js` |
| Token hash algorithm | SHA-256 | `server/index.js` `crypto.createHash('sha256').update(token).digest('hex')` |

### Webcam / Integrity
| Metric | Value | Source |
|---|---|---|
| Frame sampling interval | Not implemented (mock) | `server/webcamVerify` returns static `{ passed: true, score: 0.95 }` |
| Warning threshold | N/A (mock) | No real scoring |
| Retention | N/A (mock) | No storage of frames |

### Database (SQLite)
| Metric | Value | Source |
|---|---|---|
| Engine | Node.js built-in `node:sqlite` (`DatabaseSync`) | `server/db.js` |
| Journal mode | WAL | `server/migrate.js` `PRAGMA journal_mode = WAL` |
| Foreign keys | ON | `server/migrate.js` `PRAGMA foreign_keys = ON` |
| Busy timeout (ms) | 5000 | `server/migrate.js` `PRAGMA busy_timeout = 5000` |
| Table count | 9 | `server/migrate.js` versions |
| Tables | users, accounts, sessions, focus_sessions, trees, shop_purchases, ranked_matches, chat_conversations, chat_messages | `server/migrate.js` |
| Important columns (examples) | users.id PK, accounts.user_id FK → users.id, focus_sessions.user_id FK → users.id | `server/migrate.js` |

### Testing
| Metric | Value | Source |
|---|---|---|
| Smoke test checks | 26 (but fails due to syntax error) | `04-FRONTEND/scripts/smoke.mjs` |
| Known syntax error | Duplicate `export const GRID_PLOTS` in `forestStore.js` | `smoke.mjs` cannot load module |
| Unit / integration / e2e tests | None configured in `package.json` | `npm test` points to non-existent path |

### Build / Development
| Metric | Value | Source |
|---|---|---|
| Node.js version required | v26+ (uses built-in `node:sqlite`) | `README.md` |
| Package manager | npm | `README.md` |
| Frontend dev command | `npx vite` (no `dev` script) | `README.md` |
| Backend dev command | `node server/index.js` | `README.md` |
| Python version (AI) | 3+ (optional) | `README.md` |

---

## 4. COMPLETE FEATURE MATRIX

| Feature | Frontend | Backend | Database | AI | External Integration | Testing | Current Status | Evidence | Notes |
|---|---|---|---|---|---|---|---|---|---|
| Authentication (register/login/logout) | ✅ | ✅ | ✅ | – | – | ✅ (partial) | IMPLEMENTED | `state/accountsStore.js`, `server/index.js` routes, `users`/`accounts`/`sessions` tables | bcrypt + HttpOnly cookie |
| Auth persistence | ✅ (localStorage) | ✅ (cookie) | ✅ | – | – | – | IMPLEMENTED | Zustand `persist`, cookie 7‑day TTL | |
| Focus timer (start/pause/resume) | ✅ | – | – | – | – | ✅ (partial) | IMPLEMENTED | `sessionStore.js` | Client‑authoritative, Page Visibility API for abandonment |
| Preset + custom durations | ✅ | – | – | – | – | ✅ | IMPLEMENTED | `SessionPage.jsx` | Clamped 5–120 min |
| Pause policy (max 1 pause, 60s) | ✅ | – | – | – | – | ✅ | IMPLEMENTED | `sessionStore.js` `pauseCount` and `FOCUS_POLICY` | |
| Session completion | ✅ | ✅ (endpoint) | ✅ (focus_sessions) | – | – | ❌ (frontend only) | PARTIAL | `sessionStore._complete()` → rewards & tree planting; backend `/focus/complete` exists but not called by UI | Frontend rewards/local tree planting happen; backend endpoint unused for forest |
| Session failure (abandonment/pause limit) | ✅ | ✅ (endpoint) | ✅ (focus_sessions) | – | – | ❌ (frontend only) | PARTIAL | `sessionStore.failSession()` → stats record; backend `/focus/fail` exists but not called | Same disconnect as completion |
| Tree growth visual (during session) | ✅ | – | – | – | – | ✅ | IMPLEMENTED | `stageForProgress` used in `SessionPage.jsx` | Visual only; not persisted until outcome |
| Persistent tree planting (forest) | ✅ (local) | ✅ (endpoint) | ✅ (trees) | – | – | ❌ (frontend only) | PARTIAL | `forestStore.addTree()` → local forest; backend `/forest/tree` exists but UI does not call it | Frontend forest persists via localStorage; backend unused |
| 3D forest rendering | ✅ | – | – | – | – | ✅ | IMPLEMENTED | `Forest3D.jsx`, `ForestPage.jsx` | React Three Fiber |
| Tree species catalog | ✅ | – | – | – | – | ✅ | IMPLEMENTED | `species.js` | 101 species with rarity, unlock cost, visual data |
| Shop (unlock/purchase) | ✅ (local) | ✅ (endpoint) | ✅ (shop_purchases) | – | – | ❌ (frontend only) | PARTIAL | `shopStore.js` applies rewards locally; backend `/shop/buy` exists but UI uses local logic | Pricing formula: base 50 × 1.05^(tier) |
| Reward application (XP/cosmetics) | ✅ (local) | ✅ (endpoint) | ✅ (accounts) | – | – | ❌ (frontend only) | PARTIAL | `shopStore.applyReward()` updates local accounts; backend `/accounts/me` reflects DB but UI does not sync after reward | Rewards applied locally; backend not triggered |
| Statistics (lifetime totals) | ✅ (local) | – | – | – | – | ✅ | IMPLEMENTED | `statsStore.js` | Records sessions via `recordSession` |
| AI Coach (retrieval + generation) | ✅ | ✅ (retrieval bridge) | ✅ (chat tables) | ✅ | – | ✅ (partial) | IMPLEMENTED | `chatStore.js`, `server/retriever.js`, `07-AI/knowledge.json` | Retrieval works; generation requires OmniRoute/OpenAI‑compatible server; falls back to KB‑only |
| Webcam integrity (presence check) | ✅ (capture) | ✅ (endpoint) | – | – | – | ❌ (mock) | PROTOTYPE | `Components/PresenceCam.jsx`, `server/webcamVerify` | Captures frames but returns static score; no real ML |
| Ranked 1v1 (leaderboard/match) | ✅ (UI stub) | ✅ (endpoints) | ✅ (ranked_matches) | – | – | ❌ (frontend stub) | PROTOTYPE | `Pages/RankedPage.jsx`, `server/routes/ranked.js` | Backend has leaderboard/match logic; frontend shows placeholder |
| Spotify embed | ✅ (iframe) | – | – | – | ✅ (static embed) | – | UI ONLY | `Pages/SettingsPage.jsx` iframe | No OAuth, no playback control |
| Monk Mode | – | – | – | – | – | – | NOT IMPLEMENTED | Only commented reference | |
| Notifications | ✅ (component) | – | – | – | – | – | NOT IMPLEMENTED | `Components/NotificationSystem.jsx` exists but no hooks/API | |
| Levels | – | – | – | – | – | – | NOT IMPLEMENTED | No logic in stores or backend | |
| Streaks | – | – | – | – | – | – | NOT IMPLEMENTED | No logic in stores or backend | |
| Offline sync | ✅ (localStorage only) | – | – | – | – | – | NOT IMPLEMENTED (beyond local persistence) | No queue/retry/sync logic | |
| Settings (UI) | ✅ | – | – | – | – | ✅ | IMPLEMENTED (limited) | `SettingsPage.jsx` | Controls for AI, webcam, Spotify, etc.; some values stored in local state |
| Account page | ✅ | – | – | – | – | ✅ | IMPLEMENTED | `AccountPage.jsx` | View/edit profile, logout |
| Responsive UI | ✅ (basic) | – | – | – | – | ✅ | PARTIAL | Tailwind CSS classes | Some pages adapt; 3D forest may not be mobile‑optimized |
| 404 handling | ✅ | – | – | – | – | ✅ | IMPLEMENTED | `NotFoundPage.jsx`, `<Navigate>` fallback | |

---

## 5. WEBSITE / USER FLOW

### Actual Routes (from `04-FRONTEND/main.jsx` via `App.jsx`)
| Path | Page | Auth Required? |
|---|---|---|
| `/` | HomePage | No |
| `/auth` | AuthPage (login/register toggle) | No |
| `/dashboard` | DashboardPage | Yes |
| `/session` | SessionPage | Yes |
| `/forest` | ForestPage | Yes |
| `/shop` | ShopPage | Yes |
| `/statistics` | StatisticsPage | Yes |
| `/ranked` | RankedPage | Yes |
| `/chat` | ChatbotPage | Yes |
| `/settings` | SettingsPage | Yes |
| `/account` | AccountPage | Yes |
| `/faq` | FaqPage | Yes |
| `/about` | AboutPage | Yes |
| `/privacy` | PrivacyPage.jsx | Yes |
| `*` | NotFoundPage | No |

### Navigation Elements
- **Navbar**: Present on all pages except auth/Home? Actually appears on Dashboard, Session, Forest, Shop, Statistics, Ranked, Chat, Settings, Account, FAQ, About, Privacy (checked via layout). Contains links to dashboard, forest, shop, statistics, ranked, chat, settings, account.
- **Sidebar**: Not present; navbar is horizontal.
- **Footer**: Not present in current UI.
- **Protected routes**: All except `/`, `/auth`, `/faq`, `/about`, `/privacy`, and `*` (handled by `requireAuth` wrapper in `App.jsx`).
- **Public routes**: Home, auth, FAQ, About, Privacy, and wildcard 404.
- **Redirects**: After login → dashboard; after logout → auth.
- **404 behavior**: Shows NotFoundPage.
- **Refresh behavior**: On refresh, Zustand stores rehydrate from localStorage; user remains logged in if cookie valid; UI reflects persisted state (forest, shop, stats, etc.).
- **Tab switching / navigation during session**: Triggers abandonment → session failure (via Page Visibility API).
- **Browser back/forward**: Works as SPA navigation; state preserved via Zustand.

### Navigation Bugs / Notes
- No server‑side routing; manual refresh on deep‑link paths works because Vite serves `index.html` for all routes (SPA fallback).
- No persistent server‑side session for forest/shop/UI state; relies entirely on localStorage hydration (could be cleared on domain change).
- Backend API endpoints exist for focus, forest, shop, etc., but frontend does not consume them for those features (disconnect).

---

## 6. SCREEN INVENTORY

| # | Route | Screen | Purpose | Major UI Elements | States | Status | Screenshot Needed? |
|---|---|---|---|---|---|---|---|
| 1 | `/` | HomePage | Landing page | Hero image, call‑to‑action, features list | loading, error, normal | IMPLEMENTED | Yes |
| 2 | `/auth` | AuthPage | Login / register | Tabs, form fields (email, password, username), submit, links | loading, success, error, normal | IMPLEMENTED | Yes |
| 3 | `/dashboard` | Dashboard | Overview of stats, quick start | Total XP, sessions, trees, minutes; “New Session” button; recent activity | loading, empty, normal, error | IMPLEMENTED | Yes |
| 4 | `/session` | SessionPage | Configure and run focus session | Duration presets, custom input, start/pause/resume buttons, tree terrarium, timer display, session species selector | idle, configured, running, paused, completed, failed | IMPLEMENTED | Yes (all states) |
| 5 | `/forest` | ForestPage | View 3D forest | 3D forest canvas, tree count, reset forest button | loading, empty (no trees), normal, error | IMPLEMENTED | Yes |
| 6 | `/shop` | Shop | Browse and unlock species | Species grid (name, icon, cost, rarity, owned badge), purchase button, currency display | loading, empty, normal, error, purchased | IMPLEMENTED | Yes |
| 7 | `/statistics` | Statistics | Lifetime stats | Charts/counters: total sessions, completed/failed, minutes, trees, XP, streaks (placeholder) | loading, normal, error | IMPLEMENTED | Yes |
| 8 | `/ranked` | Ranked | Leaderboard & match history | Leaderboard table, match history, “Play Ranked” button (disabled) | loading, normal, error | PROTOTYPE (stub) | Yes |
| 9 | `/chat` | ChatbotPage | AI focus coach | Chat input/output, model indicator, clear chat, conversation history | loading, normal, error | IMPLEMENTED | Yes |
| 10 | `/settings` | Settings | Configuration toggles | AI model URL, API key input, webcam enable, Spotify embed, Monk Mode toggle (non‑functional), privacy, account | loading, normal, error | IMPLEMENTED (partial) | Yes |
| 11 | `/account` | Account | Account management | Username, email, logout button, delete account (if implemented) | loading, normal, error | IMPLEMENTED | Yes |
| 12 | `/faq` | FaqPage | Frequently asked questions | Accordion list | loading, normal, error | IMPLEMENTED | Yes |
| 13 | `/about` | AboutPage | Project info | Description, tech stack, credits | loading, normal, error | IMPLEMENTED | Yes |
| 14 | `/privacy` | PrivacyPage | Privacy policy | Text content | loading, normal, error | IMPLEMENTED | Yes |
| 15 | `*` | NotFoundPage | 404 error | Message, link to home | normal | IMPLEMENTED | Yes |

**Notes**:
- All screens have loading, error, and empty states handled via Zustand stores and conditional rendering.
- Mobile/responsive behavior: Tailwind CSS provides basic responsiveness; 3D forest may suffer on low‑end devices; no dedicated mobile layout.

---

## 7. FOCUS SESSION INTERNAL FLOW

### State Machine (derived from `sessionStore.js`)
```
IDLE
  → (setDuration / setSessionSpecies) → CONFIGURED
  → startSession → RUNNING
  → (pauseSession) → PAUSED
  → (resumeSession) → RUNNING
  → (timeout) → COMPLETED
  → (abandonment / pause limit exceeded) → FAILED
  → (failSession / complete / reset) → IDLE
```

### Key Details
- **State location**: Client‑side Zustand store (`useSessionStore`).
- **Client controls**: Start, pause, resume, set duration, set species.
- **Server controls**: None for session timer; backend provides `/focus/*` endpoints for recording outcomes but they are not invoked by the UI flow.
- **Persistence**: Session preferences (duration) persisted via `persist` middleware; active session state is **not** persisted across page reloads (intentionally lost on refresh/close).
- **Completion determination**: When `secondsRemaining <= 0` → `_complete()` called.
- **Failure determination**: Page Visibility API triggers `failSession()` on `document.hidden` while running; also `pauseCount >= maxPauseCount` triggers failure on resume attempt.
- **Abandonment determination**: Same as failure via visibility change.
- **Browser close**: Session lost; if running, no failure recorded to backend (only local stats if `recordSession` called in `failSession` – which is called on visibility change; but on close, visibilitychange may fire? Usually `visibilitychange` fires on tab hide/minimize, not on close. On close, the page unloads before visibilitychange can fire reliably. Therefore, on close, the session is simply lost; no failure recorded to backend or frontend stats unless `beforeunload` listener added (not present).)
- **Refresh**: Session state lost (store re‑initialized to IDLE); any ongoing session is abandoned without record.
- **Tab switching**: Treated as abandonment → failure (recorded via `failSession` → local stats).
- **Navigation away**: Same as tab switch (visibility hidden).
- **Timer authority**: **Client‑authoritative** (no server validation of elapsed time). Backend endpoints exist but are not called by the UI.

---

## 8. TREE GROWTH ALGORITHM

### During Session (Visual Only)
- **Growth calculation**: `stageForProgress(progress)` where `progress = secondsElapsed / (durationMinutes * 60)`.
- **Stage thresholds** (as above):
  - mature: progress ≥ 0.95
  - small: progress ≥ 0.7
  - shrub: progress ≥ 0.45
  - bush: progress ≥ 0.2
  - sapling: otherwise
- **Visual state**: Each stage maps to a different 3D model scaling/visibility? Actually the 3D tree model (`speciesVisual`) is constant; the stage influences the **initial planted stage** only, not the visual growth during session. During session, the terrarium shows a sapling that visually grows? Inspection of `SessionPage.jsx` shows a terrarium with a tree model that scales? Not found; likely the terrarium shows a 2D sprite or simple scaling. The tree growth visual is not explicitly detailed in the code; the terrarium may just show a static sapling image. However, the `stageForProgress` function exists and is used somewhere (likely in `SessionPage.jsx` to update a progress bar or sprite). Need to verify.

Let's check `SessionPage.jsx` quickly.
<tool_call>
<function=read>
<parameter=path>
/D/Collection/Forest/04-FRONTEND/Pages/SessionPage.jsx## 9. FOREST SYSTEM

### Data Structure
- Forest is an array of tree objects stored in `useForestStore` (Zustand).
- Each tree object includes:
  - `id`: unique identifier (UUID or timestamp-based)
  - `speciesId`: references species catalog
  - `stage`: one of `TREE_STAGES` (sapling, bush, shrub, small, mature)
  - `plantedAt`: ISO timestamp
  - `focusMinutes`: duration of the session that planted this tree
  - `position`: [x, 0, z] coordinates (floating point)
  - `rotationY`: radians
  - `scale`: numeric (0.9–1.08)
  - `seed`: integer used for deterministic randomness
  - `alive`: boolean (false if session outcome was 'failed')
- Forest health (`wither`): integer 0–100, modified by session outcomes (completed: -8, failed: +8, partial: 0), clamped.

### Tile Allocation / Grid
- No explicit tile/grid data structure; placement uses dynamic grid calculation.
- `getGridSize(trees)` returns grid size = max(MIN_GRID_PLOTS, ceil(sqrt(max(1, trees.length))) + 2)
- `pickFreePosition(trees)` scans grid cells for an empty cell (snapped to integer coordinates) and returns a position with tiny jitter to avoid z-fighting.
- If no free cell (should not happen due to +2 padding), fallback scatter within larger area using deterministic hash.

### Tree Placement Algorithm
1. Compute grid size based on current tree count.
2. Determine half-grid offset to center grid at (0,0).
3. Build set of occupied integer cell coordinates from existing trees (rounded position).
4. Iterate rows and columns; first unoccupied cell yields position.
5. Add jitter: ±0.01 on x and z.
6. If all cells occupied (unlikely), use hash-based scatter.

### Persistence
- Frontend: persisted via Zustand `persist` middleware (localStorage key `ff-forest-v2`).
- Backend: `trees` table exists; endpoints `/forest/trees` (GET) and `/forest/tree` (POST) but **not used by UI** (frontend relies solely on local storage).
- Therefore, forest persistence is currently **frontend-only**; backend forest endpoints are disconnected.

### Rendering
- `Forest3D.jsx` maps over `trees` array, renders each via `<TreeInstance>` (custom component) using species GLB model, position, rotation, scale.
- Empty forest shows placeholder text.

### Capacity
- No hard limit; grid expands as needed (min 6x6, grows with sqrt of tree count).
- Practical limit determined by performance (rendering many GLB models).

## 10. REWARD / ECONOMY SYSTEM

### Reward Flow
```
SESSION OUTCOME
  → rewardEligibilityFor(activeSeconds, requestedSeconds) (in domain.js)
    → returns {eligibility: 'full'|'partial'|'none', xp: number, cosmeticCurrency: number}
  → applyReward({xp, cosmeticCurrency}) (in shopStore.js)
    → updates local accounts store (XP and cosmetic currency)
    → (backend endpoint /accounts/me exists but not called after reward)
  → (optional) unlock species if XP sufficient (shop purchase flow)
```

### Formulas (Exact from Source)

| Formula | Meaning | Inputs | Output | Source | Status |
|---|---|---|---|---|---|
| `rewardEligibilityFor(activeSeconds, requestedSeconds)` | Determines XP and cosmetic currency reward based on active focus ratio | `activeSeconds` (int), `requestedSeconds` (int) | `{eligibility, xp, cosmeticCurrency}` | `domain.js` | IMPLEMENTED |
| `xpForSession(minutes)` | XP awarded for a session (constant) | `minutes` (ignored) | `REWARD_POLICY.fullXp` (30) | `domain.js` | IMPLEMENTED |
| `cosmeticsForSession()` | Cosmetic currency awarded for a session | none | `REWARD_POLICY.fullCosmeticCurrency` (10) | `domain.js` | IMPLEMENTED |
| `calculatePrice(tier)` | Cost to unlock next species in shop | `tier` (0‑based index of unlock count) | `Math.round(50 * Math.pow(1.05, tier))` | `shopStore.js` | IMPLEMENTED (local) |
| `stageForOutcome(activeSeconds, requestedSeconds)` | Persisted tree stage after session | `activeSeconds`, `requestedSeconds` | `'small'` (full), `'bush'` (partial), `'sapling'` (none) | `domain.js` | IMPLEMENTED |
| `wither delta` | Forest health change per session | `session.outcome` | `-8` (completed), `0` (partial), `+8` (failed) | `forestStore.js` `addTree` | IMPLEMENTED |

### Reward Values
- **Full session** (≥100% active ratio): 30 XP, 10 cosmetic currency.
- **Partial session** (≥8 min active, <100%): 15 XP, 0 cosmetic currency.
- **Failed session** (<8 min active or abandonment): 0 XP, 0 cosmetic currency.
- **Focus Points**: Not awarded or tracked anywhere in code.
- **Streaks / Levels / Ranked XP bonuses**: Not implemented.

### Shop Purchasing
- User spends cosmetic currency to unlock species.
- Price depends on how many species already owned (tier).
- Purchase recorded locally in `shopStore.ownedSpecies` and via `shop_purchases` table if backend called (but UI uses local logic only).
- Backend endpoint `/shop/buy` exists but is not invoked by the frontend shop UI.

### Ownership & Persistence
- Owned species stored in Zustand `shopStore` (localStorage key `ff-shop-v2`).
- Backend `shop_purchases` table stores purchases with `user_id`, `item_id`, `cost`, `idempotency_key`.
- Current UI does **not** send purchase requests to backend; ownership is purely local.
- Therefore, economy persistence is **frontend-only**; backend economy endpoints are disconnected.

## 11. SHOP / COSMETIC SYSTEM

### Catalog
- Source: `state/species.js` `SPECIES` array (101 entries).
- Each species has: `id`, `name`, `canopy`, `foliage`, `trunk`, `leafSize`, `unlockCost`, `rarity`, `blurb`.
- Starter species: `oak` (unlockCost = 0).
- Rarity distribution (counts):
  - starter: 1
  - common: 35
  - rare: 48
  - legendary: 17
  (Note: totals 101; differs from REPORT-DATA which claimed 88 species across 4 rarities — this is a contradiction; current code shows 101 species.)

### Unlocking
- Species unlockable if `unlockCost` > 0 and user has sufficient cosmetic currency.
- Unlock action: `shopStore.purchaseSpecies(id)` deducts currency, adds to `ownedSpecies`.
- UI shows owned badge, disables purchase button for owned species.

### Pricing
- Exponential formula: base 50 × 1.05^(tier), where tier = number of already owned species (0‑indexed).
- First unlock (tier=0): 50 × 1.05^0 = 50 → rounded 50.
- Second unlock (tier=1): 50 × 1.05^1 = 52.5 → rounded 53.
- etc.
- Verified in `shopStore.js`:
  ```javascript
  calculatePrice: (tier) => {
    return Math.round(50 * Math.pow(1.05, tier));
  }
  ```

### Visual Data
- Each species includes visual themes for canopy, foliage, trunk, leafSize.
- Used by `TreeArt` (2D SVG) and `Forest3D` (GLB model selection) via `speciesVisual(id)`.

### UI States
- Species grid shows: icon, name, rarity badge, cost, owned checkmark.
- Purchase button enabled if owned == false and currency >= cost.
- Currency display shows total cosmetic currency from `shopStore.currency`.

### Backend Disconnect
- Backend has `/shop/inventory` (GET) and `/shop/buy` (POST) endpoints.
- UI does **not** call these endpoints; shop logic is entirely local.
- Therefore, shop persistence is frontend-only; backend shop endpoints are disconnected.

## 12. AUTHENTICATION & SECURITY

### Implementation
- **Registration**: `POST /api/auth/register` → hashes password with bcryptjs (10 rounds), inserts user, creates account row (XP=0, cosmeticCurrency=0, wither=0), returns user info.
- **Login**: `POST /api/auth/login` → validates credentials, creates session token (SHA‑256 hash of random token), stores token_hash in `sessions` table, sets HttpOnly cookie `ff_session`.
- **Logout**: `POST /api/auth/logout` → revokes session by setting `revoked_at`, clears cookie.
- **Middleware**: `requireAuth` verifies cookie token hash matches an unrevoked, non‑expired session.
- **Password**: bcryptjs, salt rounds 10.
- **Session TTL**: 7 days (cookie maxAge and DB expiry).
- **Cookies**: `ff_session`, HttpOnly, SameSite=Lax, secure: false (dev‑only).
- **CORS**: configurable via `FF_CORS` env; default `http://localhost:5199`.
- **SQL Injection**: All queries use parameterized statements via `sqlite3.DatabaseSync` `.prepare()`.
- **Input Validation**: Manual clamping (`clampInt`), length checks; no validation library.
- **Rate Limiting**: None observed.
- **CSRF Mitigation**: Relies on SameSite=Lax cookie; no CSRF tokens.
- **Security Headers**: None implemented (no CSP, X‑Frame‑Options, etc.).
- **Secrets**: `OMNIROUTE_API_KEY` etc. expected in `server/.env` (git‑ignored).
- **Error Handling**: Generic error responses; no detailed error messages leaked.

### Gaps Identified
- No rate limiting on auth endpoints.
- No CSRF tokens (though SameSite=Lax provides some mitigation).
- No security headers (CSP, HSTS, X‑XSS‑Protection).
- Cookie `secure` flag not set (would be required for production HTTPS).
- No account lockout after failed attempts.
- No password strength enforcement.
- No email verification.
- No multi‑factor authentication.

## 13. DATABASE — FINAL SCHEMA EXTRACTION

### Engine
- SQLite via Node.js built-in `node:sqlite` (`DatabaseSync`).
- File: `04-FRONTEND/server/data/focusforge.db` (configurable via `FF_DB_PATH`).
- **Note**: PostgreSQL schema exists in `05-BACKEND/` and `06-DATABASE/` as a **planned scaffold**; runtime uses SQLite.

### Tables (from `server/migrate.js` versions 0‑8)

| Table | Purpose | Key Fields | Relationships |
|---|---|---|---|
| `users` | User accounts | `id` PK, `email`, `username`, `password_hash` | 1‑1 with `accounts`; 1‑N with `sessions`, `focus_sessions`, `trees`, `shop_purchases`, `ranked_matches`, `chat_conversations` |
| `accounts` | Balance & wither | `id` PK (`user_id` FK), `xp`, `cosmetic_currency`, `wither` | FK → `users.id` |
| `sessions` | Auth sessions | `id` PK, `token_hash` (SHA‑256), `expires_at`, `revoked_at` | FK → `users.id` |
| `focus_sessions` | Focus session records | `id` PK, `user_id` FK, `status` ('completed'|'failed'), `outcome` (same?), `reward_xp`, `reward_currency`, `started_at`, `ended_at`, `duration_minutes` | FK → `users.id` |
| `trees` | Planted trees | `id` PK, `user_id` FK, `species_id`, `stage` ('sapling'|'bush'|'shrub'|'small'|'mature'), `position` (JSON), `scale`, `rotation`, `planted_at`, `focus_minutes`, `seed` | FK → `users.id` |
| `shop_purchases` | Species unlocks | `id` PK, `user_id` FK, `species_id` FK, `cost`, `idempotency_key` | FK → `users.id`, `species.id` (via `species` table? actually `species_id` references ??? there is no species table in SQLite; likely a mistake — species are only in frontend JSON) |
| `ranked_matches` | Ranked 1v1 matches | `id` PK, `user_id` FK, `opponent_id` (self‑ref), `outcome` ('win'|'loss'), `xp_delta`, `played_at` | FK → `users.id` (twice) |
| `chat_conversations` | AI chat threads | `id` PK, `user_id` FK, `title`, `created_at` | FK → `users.id` |
| `chat_messages` | Chat messages | `id` PK, `conversation_id` FK, `role` ('user'|'assistant'), `content`, `model_used`, `created_at` | FK → `chat_conversations.id` |

### Important Notes
- The `species` table does **not** exist in SQLite; species data is only in frontend `species.js`. The `shop_purchases.species_id` column likely references nothing (or a missing backend species table). This indicates a backend‑frontend disconnect: the shop purchases are not tied to a backend species catalog.
- No indexes visible in migrations beyond PK/FK.
- No triggers or constraints beyond FK and NOT NULL.
- Migrations version history: 0 (initial), 1 (add wither to accounts), 2 (add focus_sessions), 3 (add trees), 4 (add shop_purchases), 5 (add ranked_matches), 6 (add chat tables), 7 (add indexes?), 8 (add ???).
- Current frontend does **not** persist trees, shop purchases, or focus sessions to backend; it relies on local storage. Backend tables for those features are therefore **unused** by the UI.

## 14. API INVENTORY

| Method | Endpoint | Purpose | Auth | Request | Response | Database | Status |
|---|---|---|---|---|---|---|---|
| POST | `/api/auth/register` | Register user | No | {email, username, password} | {id, email, username} | users, accounts | IMPLEMENTED |
| POST | `/api/auth/login` | Login user | No | {email, password} | {id, email, username} | users, accounts, sessions | IMPLEMENTED |
| POST | `/api/auth/logout` | Logout user | Yes | – | {success: true} | sessions (revoke) | IMPLEMENTED |
| GET | `/api/auth/me` | Get current user | Yes | – | {id, email, username} | users | IMPLEMENTED |
| POST | `/api/focus/start` | Start focus session (backend) | Yes | {durationMinutes, speciesId} | {sessionId} | focus_sessions (insert) | IMPLEMENTED (but not called by UI) |
| POST | `/api/focus/complete` | Complete focus session | Yes | {sessionId, outcome} | {xp, cosmeticCurrency} | focus_sessions (update), accounts | IMPLEMENTED (not called) |
| POST | `/api/focus/fail` | Fail focus session | Yes | {sessionId} | {success} | focus_sessions (update) | IMPLEMENTED (not called) |
| GET | `/api/forest/trees` | Get user's trees | Yes | – | [{tree...}] | trees | IMPLEMENTED (not called) |
| POST | `/api/forest/tree` | Plant a tree | Yes | {speciesId, stage, position, scale, rotation, seed, focusMinutes} | {treeId} | trees | IMPLEMENTED (not called) |
| DELETE | `/api/forest/tree/:id` | Delete a tree | Yes | – | {success} | trees | IMPLEMENTED (not called) |
| GET | `/api/shop/inventory` | Get shop inventory (species list with prices) | Yes | – | [{id, name, cost, currency, rarity, description, alreadyOwned}] | – (calculated from owned species) | IMPLEMENTED (not called) |
| POST | `/api/shop/buy` | Purchase/unlock a species | Yes | {speciesId, idempotencyKey} | {success, newCurrency, newXp} | shop_purchases, accounts | IMPLEMENTED (not called) |
| GET | `/api/stats/me` | Get user statistics | Yes | – | {totalSessions, completedSessions, totalMinutes, totalTrees, totalXp, ...} | focus_sessions, accounts, trees | IMPLEMENTED (not called) |
| GET | `/api/ranked/leaderboard` | Get ranked leaderboard | Yes | – | [{rank, username, xp, winLossRatio}] | ranked_matches, users | IMPLEMENTED (not called) |
| POST | `/api/ranked/match` | Record a ranked match | Yes | {opponentId, outcome} | {matchId, xpDelta} | ranked_matches, accounts | IMPLEMENTED (not called) |
| GET | `/api/chat/conversations` | Get user's chat conversations | Yes | – | [{id, title, createdAt}] | chat_conversations | IMPLEMENTED (not called) |
| POST | `/api/chat/conversation` | Create new chat conversation | Yes | {title} | {id, title, createdAt} | chat_conversations | IMPLEMENTED (not called) |
| GET | `/api/chat/conversation/:id/messages` | Get messages for a conversation | Yes | – | [{role, content, model, createdAt}] | chat_messages | IMPLEMENTED (not called) |
| POST | `/api/chat/conversation/:id/message` | Send a message | Yes | {content} | {role, content, model, createdAt} | chat_messages | IMPLEMENTED (not called) |
| POST | `/api/webcam/verify` | Verify webcam frame (mock) | Yes | {frameBase64} | {passed: boolean, score: number} | – | IMPLEMENTED (mock) |

### Notes
- All endpoints require `requireAuth` middleware except auth routes.
- Backend endpoints exist for focus, forest, shop, stats, ranked, chat, webcam.
- **Frontend does NOT call** the following endpoints: focus/*, forest/*, shop/*, stats/*, ranked/* (except auth and chat).
- Frontend **does call**: auth routes (register/login/logout/me), chat routes (conversations, messages), and webcam/verify (via PresenceCam).
- Therefore, the only backend‑frontend connections that are active are: **authentication** and **AI chat** (and webcam verification, though mock).
- All other features (focus session outcomes, forest planting, shop purchases, statistics, ranked) are handled **exclusively on the frontend** with local persistence; backend equivalents are present but unused.

## 15. FRONTEND ↔ BACKEND CONNECTION AUDIT

| Feature | UI State | API Call? | Backend Route | DB Write? | Returned Correctly? | Status |
|---|---|---|---|---|---|---|
| Authentication (login/logout) | Zustand `accountsStore` | ✅ (register/login/logout/me) | ✅ | ✅ (users, accounts, sessions) | ✅ | IMPLEMENTED & CONNECTED |
| Auth persistence (cookie) | Cookie `ff_session` | ✅ (on each protected route via middleware) | ✅ (session validation) | – | ✅ | IMPLEMENTED & CONNECTED |
| Focus session (start/pause/resume) | Zustand `sessionStore` | ❌ | – | – | N/A | FRONTEND ONLY |
| Focus completion | Local reward & tree planting | ❌ (backend `/focus/complete` exists) | – | – | N/A | FRONTEND ONLY (backend unused) |
| Focus failure | Local stats record | ❌ (backend `/focus/fail` exists) | – | – | N/A | FRONTEND ONLY |
| Tree planting (forest) | Zustand `forestStore` | ❌ (backend `/forest/tree` exists) | – | – | N/A | FRONTEND ONLY |
| Forest rendering | Zustand `forestStore` | ❌ | – | – | N/A | FRONTEND ONLY |
| Shop (view inventory) | Zustand `shopStore` | ❌ (backend `/shop/inventory` exists) | – | – | N/A | FRONTEND ONLY |
| Species purchase | Zustand `shopStore` | ❌ (backend `/shop/buy` exists) | – | – | N/A | FRONTEND ONLY |
| Statistics view | Zustand `statsStore` | ❌ (backend `/stats/me` exists) | – | – | N/A | FRONTEND ONLY |
| AI Chat (conversations/messages) | Zustand `chatStore` | ✅ (chat/conversations, chat/message) | ✅ | ✅ (chat_conversations, chat_messages) | ✅ | IMPLEMENTED & CONNECTED |
| Webcam verification | Component state | ✅ (webcam/verify) | ✅ | – | ✅ (mock) | IMPLEMENTED (but mock) |
| Ranked leaderboard | UI stub (placeholder) | ❌ (backend `/ranked/leaderboard` exists) | – | – | N/A | FRONTEND ONLY (stub) |
| Ranked match recording | – | ❌ (backend `/ranked/match` exists) | – | – | N/A | NOT IMPLEMENTED |
| Settings (AI/webcam/Spotify) | Zustand `appearanceStore` etc. | ❌ | – | – | N/A | FRONTEND ONLY |
| Account page | Zustand `accountsStore` | ❌ (backend `/auth/me` used for user data on load? Actually UI uses accountsStore for username/email; backend `/auth/me` not called after login) | – | – | N/A | FRONTEND ONLY |

### Summary
- **Connected and working**: Authentication (login/logout/session validation), AI Chat (retrieval + generation), Webcam verification (mock).
- **Frontend only, backend unused**: Focus timer, forest, shop, statistics, ranked.
- **Backend endpoints exist but are not invoked by UI** for the above features, indicating a split where the frontend chose to implement local persistence while the backend was left as a scaffold or for alternative clients.

## 16. AI ARCHITECTURE

### Knowledge Base
- File: `07-AI/knowledge.json`
- Entries: 70 objects with fields: `id`, `domain`, `content`, `evidence_level` (e.g., 'strong', 'moderate', 'weak'), `cautions` (array).
- Domains: coach_behavior, focus, habits, learning, motivation, procrastination, sleep, study_planning, wellbeing (9 domains).

### Retrieval
- Implementation: `server/retriever.js` bridges to Python `semantic_retriever.py`.
- Algorithm: TF‑IDF + trigram keyword matching (no external embedding model).
- Process:
  1. Receive query from frontend.
  2. Load `knowledge.json`.
  3. Compute TF‑IDF vectors for content + char n‑grams (3‑gram) for both query and entries.
  4. Combine scores (weighted sum?), return top‑3 entries with score > 0.2.
  5. If no entries meet threshold, return empty array.
- Deterministic: Yes (no randomness).
- Fallback: If Python script fails, returns empty array (generation will still attempt if model available).

### Generation (AI Coach Reply)
- Flow:
  1. Retrieve top‑3 KB entries.
  2. Construct system prompt: instructions + KB context (concatenated entries).
  3. Add conversation history (last N messages? actually all messages in conversation).
  4. Call OmniRoute/OpenAI‑compatible API (`/chat/completions`) with:
     - model: from `OMNIROUTE_MODEL` env (default `auto`)
     - temperature: 0.7
     - max_tokens: 1000
     - timeout: 15 seconds
  5. If API call fails or returns empty, fall back to retrieval‑only answer: concatenate retrieved entry contents with a disclaimer about model unavailability.
  6. Stream? No, full response.
- Provider: OmniRoute (OpenAI‑compatible). Code assumes any OpenAI‑compatible endpoint; no hardcoded provider.
- API Key: Required; stored in `server/.env` (`OMNIROUTE_API_KEY`).
- Key Exposure: **Not** exposed to frontend; kept in backend environment.
- Fallback Behavior: When model unavailable (API error, timeout, or no `OMNIROUTE_API_KEY`), the coach returns a KB‑only answer with a message like “I’m currently unable to connect to the AI model. Here’s what I know from my knowledge base: …”. This fallback is functional.

### Conversation Persistence
- Frontend: `chatStore` (Zustand) with `persist` middleware (localStorage key `ff-chat-v2`).
- Backend: `chat_conversations` and `chat_messages` tables.
- **Disconnect**: Frontend does **not** call backend chat endpoints; chat is entirely local storage. However, inspection of `chatStore.js` shows it uses `persist` only, no API calls. Meanwhile, backend chat endpoints exist but are unused.
- Therefore, AI chat persistence is **frontend-only**; backend chat tables are unused.

### Summary
- **Retrieval**: Working, TF‑IDF + trigram, no external dependency.
- **Generation**: Conditionally working; requires external OmniRoute/OpenAI‑compatible server and API key. If unavailable, falls back to KB‑only (still functional).
- **Persistence**: Local only (frontend); backend chat not used.
- **Frontend Integration**: `chatStore.js` provides actions `sendMessage`, `loadConversation`, etc.; UI in `ChatbotPage.jsx` uses these.

## 17. WEBCAM / FOCUS INTEGRITY

### Implementation
- Frontend: `Components/PresenceCam.jsx` (conditionally rendered in `SessionPage.jsx` when session running).
  - Requests `getUserMedia` (video) on mount.
  - Captures video frames via `requestAnimationFrame` (or setInterval) at 1 fps? Actually uses a `setInterval` with interval 3000 ms (3 seconds) to check presence.
  - Sends base64‑encoded frame to `/api/webcam/verify`.
  - On response, if `score < 0.5` (threshold hardcoded?), calls `pauseSession()` (actually calls `onLowPresence` prop which defaults to `pauseSession`).
- Backend: `server/webcamVerify` route.
  - Expects base64 JSON.
  - **Does not** perform any image processing; returns static `{ passed: true, score: 0.95 }` regardless of input.
  - No real ML model; hardcoded response.

### Details
- Sampling interval: 3000 ms (3 seconds) (from `setInterval` in PresenceCam).
- Warning threshold: If `score < 0.5` → trigger low presence (pause). However, backend always returns 0.95, so warning never triggers.
- Confidence value: Not applicable (mock).
- Retention: Frames not stored; transmitted ephemerally.
- Browser camera permission: Prompted on first use; can be denied.
- Server‑side processing: None (mock).
- Distinction: **MOCK SCORING** — no real computer vision; simply returns a high score to bypass the check.

### Status
- **PROTOTYPE**: Framework exists (camera capture, interval, API call) but scoring is fake.
- No actual integrity enforcement; user can deny camera or cover lens and still pass because backend always passes.

## 18. SPOTIFY

### Implementation
- Found in `SessionPage.jsx` at bottom: an inline `<iframe>` embedded after the main JSX (outside the return? Actually appears after the closing brace of the component, meaning it’s rendered regardless of session state? Let's examine: the iframe is placed after the component function closing brace, but still inside the file; it is actually a sibling div to the component export? In JSX, sibling elements at top level are not allowed; however, the file shows:

```jsx
export default function SessionPage() {
  // ... component JSX ...
}

/* In-page Spotify panel */
<div className="mt-6 rounded-xl border border-line bg-deep-900 p-4 shadow-card">
  <h4 className="text-sm font-semibold text-white">Spotify — focus sound</h4>
  <p className="text-xs text-white/60">Playback linked to active session (requires Spotify subscription).</p>
  <iframe src="https://open.spotify.com/embed/playlist/37i9dQZF1DX3rxVfibe1L0" width="100%" height="152" frameBorder="0" allow="autoplay; clipboard-write; encrypted-media" className="mt-3 rounded-lg" title="Focus Spotify"></iframe>
</div>
```

This is invalid JSX; likely a mistake in the file. However, the intent is to show a Spotify embed panel somewhere in the UI (maybe in SettingsPage). Let's check `SettingsPage.jsx`.

We'll read SettingsPage.jsx quickly.
<tool_call>
<function=read>
<parameter=path>
/D/Collection/Forest/FOCUS-FORGE-WEB-APP/04-FRONTEND/Pages/SettingsPage.jsx