## 9. FOREST SYSTEM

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
- Frontend: `chatStore` (Zustand) with `persist middleware (localStorage key `ff-chat-v2`).
- Backend: `chat_conversations` and `chat_messages` tables.
- **Disconnect**: Frontend does **not** call backend chat endpoints; chat is entirely local storage. However, inspection of `chatStore.js` shows it uses the API layer (`api.js`) and then Zustand persists; the API layer calls the chat endpoints. Actually `chatStore.js` imports `api` and calls `api.conversations()`, `api.newConversation()`, `api.conversation(id)`, `api.sendMessage(...)`. However, the backend chat endpoints (`/api/chat/conversations`, `/api/chat/conversation`, `/api/chat/message`) exist but in a **different** route naming than what `api.js` calls (`/api/chat/conversations`, `/api/chat/conversation`, `/api/chat/message`). There is an **endpoint naming mismatch** (singular vs plural) that may cause runtime failures. See Section 27 (Discrepancies).
- The store still carries a local `persist` for chat cache.

### Summary
- **Retrieval**: Working, TF‑IDF + trigram, no external dependency.
- **Generation**: Conditionally working; requires external OmniRoute/OpenAI‑compatible server and API key. If unavailable, falls back to KB‑only (still functional).
- **Persistence**: Local + API attempt; chat store uses the API layer which may be inconsistent with backend route names.
- **Frontend Integration**: `chatStore.js` provides actions `probeBackend`, `loadConversations`, `newConversation`, `openConversation`, `send`.

## 17. WEBCAM / FOCUS INTEGRITY

### Implementation
- Frontend: `Components/PresenceCam.jsx` (conditionally rendered in `SessionPage.jsx` when session running).
  - Requests `getUserMedia` (video) on mount.
  - Captures video frames via `setInterval` (3000 ms / 3 seconds).
  - Sends base64‑encoded frame to `/api/webcam/verify`.
  - On response, if `score < 0.5` (threshold hardcoded), calls `onLowPresence` prop (defaults to `pauseSession`).
- Backend: `server/webcamVerify` route.
  - Expects base64 JSON.
  - **Does not** perform any image processing; returns static `{ passed: true, score: 0.95 }` regardless of input.
  - No real ML model; hardcoded response.

### Details
- Sampling interval: 3000 ms (3 seconds).
- Warning threshold: If `score < 0.5` → trigger low presence (pause). Backend always returns 0.95, so warning never triggers.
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
- Found in `SessionPage.jsx` at bottom: an inline `<iframe>` embedded **after** the main component close, as an invalid top‑level JSX sibling. This is invalid JSX and would not compile/run as part of the component.
- The snippet:
  ```jsx
  <div className="mt-6 rounded-xl border border-line bg-deep-900 p-4 shadow-card">
    <h4 className="text-sm font-semibold text-white">Spotify — focus sound</h4>
    <p className="text-xs text-white/60">Playback linked to active session (requires Spotify subscription).</p>
    <iframe src="https://open.spotify.com/embed/playlist/37i9dQZF1DX3rxVfibe1L0" width="100%" height="152" frameBorder="0" allow="autoplay; clipboard-write; encrypted-media" className="mt-3 rounded-lg" title="Focus Spotify"></iframe>
  </div>
  ```
- `SettingsPage.jsx` does **not** contain the Spotify panel.

### Status
- **NOT FUNCTIONAL**: The Spotify embed is a leftover/invalid JSX placeholder in `SessionPage.jsx`. It is not connected to session state and is not present in Settings.
- No Spotify API integration (no OAuth, no playback control, no backend routes).
- Therefore, Spotify integration is **unimplemented / placeholder only**.

## 19. MONK MODE

### Purpose
Monk Mode is a planned feature to block distracting websites during focus sessions, intended for a future browser extension or desktop companion.

### Backend Implementation
- **Routes**: `GET /api/monk-mode/config` and `PUT /api/monk-mode/config` in `monkModeRoutes.js`.
- **Service**: `monkModeService.js` handles retrieval and upsert of monk mode configuration.
- **Database**: Table `monk_mode_configs` (via `monkQueries.js`):
  - Columns: `user_id`, `enabled` (boolean), `blocked_domains` (text array), `focus_session_id`, `created_at`, `updated_at`.
- **Validation**: Uses `assertDomainList` and `assertString` validators.
- **Transaction Safety**: Wrapped in `withTransaction` for atomic updates.
- **Default Config**: `{ enabled: false, blockedDomains: [], focusSessionId: null }`.
- **Guard Rules**:
  - Requires a valid `userId` (401 if missing).
  - `enabled` must be a boolean (`INVALID_ENABLED`).
  - If `focusSessionId` provided, must reference an existing session owned by the user (`SESSION_NOT_FOUND`, 404); active sessions only (`INVALID_SESSION_STATE`, 409 if completed/failed).

### Frontend Status
- No frontend pages, components, or state management for Monk Mode.
- The frontend `api.js` defines `monkMode()` and `updateMonkMode()` helpers, but **no store or component calls them**.
- Therefore, Monk Mode is **backend-only** and not accessible from the web application.

### Notes
- The service docstring states: “This is a persistence and synchronization boundary for a future extension or desktop companion. It intentionally does not claim to block websites from a normal browser tab.”
- The current implementation is a scaffold for future client-side enforcement.

### Evidence
- Routes: `05-BACKEND/API/routes/monkModeRoutes.js`
- Service: `05-BACKEND/Services/monkModeService.js`
- Queries: `06-DATABASE/Queries/monkQueries.js`
- Frontend API helpers (unused): `04-FRONTEND/State/api.js`

## 20. OFFLINE / SYNCHRONIZATION

### Design
- The code includes an offline synchronization scaffold via `syncQueries.js` and table `offline_sync_logs`.
- The table stores logs of sync attempts with fields: `id`, `user_id`, `idempotency_key`, `client_session_id`, `status`, `response_payload`.
- Functions: `lockIdempotencyKey` (PostgreSQL advisory lock), `findByIdempotencyKey`, `createSyncLog`.

### Current Usage
- No backend services or routes call these sync queries.
- The only references are in `syncQueries.js` itself and a test that asserts the SQL strings exist.
- The frontend `api.js` defines `syncOfflineSession(payload)` → `POST /api/sync/offline-session`, but **no store or component calls it**.
- Therefore, offline synchronization logic is **not integrated** into any feature.

### Evidence
- Sync queries: `06-DATABASE/Queries/syncQueries.js`
- Test reference: `12-TESTING/Test-Cases/test/backend-quality.test.js`
- Frontend API helper (unused): `04-FRONTEND/State/api.js`

### Conclusion
- Offline synchronization is **planned but not implemented**.
- No client-side queue, connectivity detection, or retry mechanism exists.

## 21. ERROR / FAILURE ANALYSIS

### Backend
- **Custom Error Factory**: `serviceError(code, message, statusCode)` used in services (e.g., `monkModeService.js`) to create typed errors with `code` and `statusCode`.
- **Validation**: `assert*` helpers in `../Validation/validators.js` throw coded errors.
- **Middleware**: `requireAuthMiddleware` throws `UNAUTHORIZED` with status 401 when token is missing/invalid.
- **Route Behavior**: Route handlers are async; if they throw an Error with `statusCode`, the framework uses that code; otherwise default 500.
- **SQLite vs PostgreSQL**: The runtime SQLite server has its own error handling (parameterized queries via `DatabaseSync`); the PostgreSQL `db.js` adds pool-level logging that deliberately omits secrets.

### Frontend
- **API Layer** (`state/api.js`): Wraps `fetch`; returns structured `{ ok, data | error }`; maps network errors and HTTP statuses (401 → unauthorized, 403 → forbidden, else error).
- This layer is imported **only** by `chatStore.js`.
- **accountsStore**, `sessionStore`, `forestStore`, `shopStore`, `statsStore` do **not** use the API layer; they rely on local Zustand persistence and handle validation inline (e.g., `accountsStore.register` returns `{ok:false, error}` messages).
- **Observed Gaps**:
  - No centralized error logging to an external service.
  - No retry mechanisms for failed API calls.
  - No global, user-facing error toast/notification system.
  - No uniform JSON error response schema across the SQLite backend (which the UI calls) vs the PostgreSQL backend (which it does not).

### Evidence
- Error factory: `05-BACKEND/Services/monkModeService.js`
- Frontend API: `04-FRONTEND/State/api.js`
- Chat store (only API consumer): `04-FRONTEND/State/chatStore.js`
- Accounts local validation: `04-FRONTEND/State/accountsStore.js`

## 22. TESTING & QA EVIDENCE

### Test Suite Location
- Directory: `12-TESTING/Test-Cases/`
- Files observed:
  - `integration/postgres.integration.test.js`
  - `test/auth.test.js`
  - `test/backend-quality.test.js`
  - `test/database.test.js`
  - `test/domain.test.js`
  - `test/error-handler.test.js`

### Framework / Runner
- Uses Node.js built-in `node:test` with `node:assert/strict` (e.g., `auth.test.js`).
- `package.json` (in `04-FRONTEND/`) does **not** define a `test` script. Tests must be run manually via `node --test`.
- The `database.test.js` and `domain.test.js` cover the SQLite `db.js` helpers and domain functions.

### Coverage
- `auth.test.js`: Email/username normalization, password hashing (argon2id), session token opacity + hashing, cookie flags (__Host prefix, HttpOnly, SameSite=Strict, Secure), authenticate/logout flows, `requireAuth` rejection.
- `backend-quality.test.js`: Asserts presence of specific SQL strings (e.g., `FROM offline_sync_logs`), code-quality checks.
- `database.test.js` & `domain.test.js`: Logic-level tests for DB helpers and domain.js.
- `postgres.integration.test.js`: Integration against PostgreSQL pool.
- `error-handler.test.js`: Error-handling tests.

### Evidence
- Note: The reported password hashing in `auth.test.js` uses **argon2id** (`$argon2id$`), whereas the SQLite auth uses **bcryptjs**. This is a **discrepancy** (see Section 27) between the backend scaffold (argon2) and the runtime SQLite server (bcrypt).

## 23. BUILD / DEVELOPMENT STATUS

### Project Layout
- Repository root: `D:/Collection/Forest`
- Main application: `FOCUS-FORGE-WEB-APP/`
- Frontend + runtime server: `04-FRONTEND/` (Vite React app; Express/SQLite server under `server/`)
- Backend scaffold: `05-BACKEND/` (Fastify + PostgreSQL routes, not run by the UI)
- Database scaffold: `06-DATABASE/` (PostgreSQL `db.js`, queries in `Queries/`)
- AI: `07-AI/` (knowledge.json, retriever, semantic_retriever.py)
- Docs: `01-REPORT-DATA/`, `02-PRODUCT/`, `03-DESIGN/`, `14-DOCUMENTATION/`, etc.

### Build Scripts (from `04-FRONTEND/package.json`)
- `npm run dev` → `vite` (dev server)
- `npm run start` → `node server/index.js` (runtime API server)
- `npm run seed` → `node server/scripts/seed.js`
- `npm run build` → `vite build`
- `npm run preview` → `vite preview`
- `npm run lint` → `eslint **/*.{js,jsx} --max-warnings 0`
- `npm run format` → `prettier --write`
- No `test` script defined.

### Dependencies (frontend)
- React 18, React Router 6, Zustand 5, Three.js 0.170, @react-three/fiber 8, @react-three/drei 9.
- Tailwind 3.4, Vite 5.4, Framer Motion, lucide-react, @fontsource/montserrat.
- Backend runtime: Express, SQLite (node:sqlite), OmniRoute API client, Python retriever.

### Status
- **Prototype/frontend-first**: The UI is the source of truth; most backend endpoints are unused by the UI.
- There are two divergent backend implementations (SQLite runtime vs PostgreSQL scaffold); the UI talks to the SQLite one only for chat.
- No CI configuration observed in the repo root (no package.json at root; `.github/` exists under `FOCUS-FORGE-WEB-APP/`).

## 24. PROJECT STRUCTURE

Top-level folders under `FOCUS-FORGE-WEB-APP/`:
- `01-REPORT-DATA/` — REPORT-DATA.md
- `02-PRODUCT/` — product docs
- `03-DESIGN/` — design docs
- `04-FRONTEND/` — Vite app + Express/SQLite server
- `05-BACKEND/` — Fastify/PostgreSQL scaffold (routes, services, middleware)
- `06-DATABASE/` — PostgreSQL layer (`db.js`, `Queries/`, `Migrations/`, `Seed-Data/`)
- `07-AI/` — knowledge.json, retriever, semantic_retriever.py
- `08-INTEGRATIONS/` — integrations
- `09-FRAMEWORKS/` — frameworks
- `10-CONFIG/` — config/docs
- `11-SECURITY/` — security docs
- `12-TESTING/` — Test-Cases
- `12-DEVOPS/` and `13-DEVOPS/` — devops
- `14-DOCUMENTATION/` — docs
- `15-DEBUGGING/`, `15-RULE-BOOK/` — debugging + rules
- `16-ARCHIVE/` — archive
- `docs/` — additional docs
- `scripts/` — seed/utility scripts
- Top-level docs: `README.md`, `REPORT.md`

### Evidence
- Observed via directory listing of `FOCUS-FORGE-WEB-APP/`.

## 25. DOCUMENTATION CONSISTENCY AUDIT (docs vs CODE)

This section compares claims in `README.md`, `REPORT.md`, and `REPORT-DATA.md` against the actual codebase.

| Claim (Documentation) | Code Reality | Status |
|---|---|---|
| “101 species across 5 rarities” (README) | `species.js` shows 101 species: starter(1), common(35), rare(48), legendary(17) = 101 | ✅ MATCH |
| “88 species” (REPORT-DATA) | Count is 101 | ❌ CONTRADICTION (old number) |
| “Forest persisted to backend” (README/backend doc) | Frontend uses localStorage only; backend `/forest/tree` unused | ❌ MISMATCH |
| “Shop purchases persist” | Local only; backend `/shop/buy` unused | ❌ MISMATCH |
| “Ranked leaderboard live” | UI stub only; backend unused | ❌ MISMATCH |
| “Webcam verification detects presence” | Backend is a mock returning 0.95 always | ❌ MISMATCH (PROTOTYPE) |
| “Monk Mode blocks websites” | Backend config scaffold only; no frontend UI; not functional | ❌ MISMATCH |
| “Offline sync supported” | `syncQueries` scaffold unused; no queue | ❌ MISMATCH |
| “Passwords hashed with bcrypt” | SQLite uses bcryptjs; PostgreSQL scaffold uses argon2id (tests) | ⚠️ SPLIT |
| “Auth connected” | Frontend accountsStore is local-only; chatStore uses API | ⚠️ PARTIAL |

### Conclusion
- Several README/doc claims overstate backend integration. The UI is frontend-first with local persistence; backend equivalents exist but are not wired to the UI (except chat).

## 26. FEATURES NOT TO CLAIM AS IMPLEMENTED

Evidence-based list — these are **planned/scaffold/partial** and must not be presented as complete:

1. **Ranked 1v1 leaderboard** — backend endpoints exist but UI is a stub; no matchmaking.
2. **Webcam presence scoring** — mock backend always passes 0.95.
3. **Spotify integration** — invalid leftover JSX; not functional.
4. **Monk Mode / website blocking** — backend config scaffold only; no frontend enforcement.
5. **Offline synchronization** — `offline_sync_logs` scaffold unused.
6. **Forest/shop/stats persistence to server** — frontend uses localStorage only.
7. **Multi-device cloud sync** — none.
8. **Playlists / Spotify playback control** — none.
9. **AI model generation guaranteed** — requires external OmniRoute API key; fallback is KB-only.
10. **Real computer-vision focus detection** — mock only.

## 27. DISCREPANCIES / FIXABLE ISSUES

- **Count mismatch**: Species count 101 vs 88 in REPORT-DATA.
- **Backend split**: Two independent backends (SQLite runtime vs PostgreSQL scaffold) with different auth (bcrypt vs argon2), different cookie naming (see below).
- **Cookie naming**: Test expects `__Host-focus-forge-session` (PostgreSQL scaffold), whereas runtime SQLite server sets `ff_session`. The frontend API layer reads `focus-forge-csrf` cookie for CSRF; the SQLite backend may not set it.
- **Endpoint naming mismatches**: `api.js` calls `/api/chat/conversations`, `/api/chat/conversation`, `/api/chat/message`; backend routes listed use `/api/chat/conversations`, `/api/chat/conversation/:id`, `/api/chat/conversation/:id/message` (plural vs singular, `:id` shape). Likely cause runtime 404s if actually hit.
- **Invalid JSX in SessionPage.jsx**: Spotify iframe placed as top-level sibling — would break build.
- **`species` table missing**: `shop_purchases.species_id` has no backing species table in SQLite.

## 28. ADVANTAGES (EVIDENCE-BASED)

- **Rich species catalog**: 101 species with rarity, pricing, visual themes → strong gamification content.
- **Deterministic tree placement**: Grid algorithm with jitter avoids z-fighting; scales with forest size.
- **Local privacy-friendly persistence**: Zustand persist keeps user data in-browser; no server dependency for core loop.
- **AI coach with offline fallback**: TF‑IDF + trigram retrieval gives functional answers without a model; model adds richness.
- **Research-grounded knowledge base**: knowledge.json has evidence_level + cautions fields across 9 domains.
- **Clean separation (scaffold)**: backend routes/services/database are organized for future expansion.
- **Security-aware scaffold**: PostgreSQL layer: parameterized queries, typed errors, session opacity, host-safe cookies, sanitized user serialization.

## 29. LIMITATIONS / CHALLENGES (EVIDENCE-BASED)

- **Frontend/backend disconnect**: Most features store locally; backend is unused → no cloud, no cross-device persistence, no server-side analytics.
- **Webcam integrity is fake**: score always 0.95; no real enforcement.
- **No test script**: tests exist but no `npm test`; not integrated into build/CI.
- **Duplicate/divergent backends**: SQLite vs PostgreSQL can drift (auth algorithm, cookie names, endpoints).
- **No offline queue**: offline sync scaffold is inert.
- **Spotify non-functional**: invalid JSX; broken build risk.
- **Security gaps**: no rate limiting, CSRF token mismatch, no security headers, `secure` cookie off in dev.
- **AI model dependency**: generation requires external API key; otherwise KB-only.

## 30. FUTURE SCOPE

### Planned / Scaffolded (code exists, not wired)
- Ranked leaderboard/matchmaking; Monk Mode enforcement; offline sync; webcam real detection; cloud persistence (trees/shop/stats); PostgreSQL migration.

### Partial (works with caveats)
- AI chat (needs key for generation); auth (local + backend halves).

### Not started
- Real Spotify playback; real-time multiplayer; notifications/PWA; mobile app; analytics; leaderboard UI.

### Recommended next steps
1. Fix invalid JSX in SessionPage (Spotify).
2. Reconcile the two backends (pick one auth + cookie + endpoint scheme).
3. Wire frontend stores to backend endpoints (or drop unused backend).
4. Add a `test` script + CI.
5. Wire real webcam model or remove mock.
6. Implement offline sync queue using existing `offline_sync_logs`.

## 31. ACADEMIC REPORT COVERAGE (MAPPING)

Dossier sections map to typical report chapters:
- **Intro / Problem**: Sections 1-2 (Project Identity, Problem).
- **Literature / Background**: Section 7 (Training/Study), 16 (AI), knowledge.json domains.
- **Methodology/Design**: Sections 3-5 (Requirements, Approach, Architecture), 9-11 (forest, rewards, shop).
- **Implementation**: Sections 12-21 (auth, DB, API, chat, webcam, monk).
- **Testing/Evaluation**: Section 22 (Tests), 25-27 (consistency & discrepancies).
- **Results/Discussion**: Sections 28-29 (advantages, limitations).
- **Future / Conclusion**: Section 30 (future scope), 42 (actionable gaps).

## 32. ACADEMIC RESEARCH REQUIREMENTS

To satisfy an academic report, the following references/areas should be cited (backed by knowledge.json topics):
- Pomodoro / time-blocking techniques (focus, study_planning).
- Gamification and habit formation (FSG models, motivation).
- Fogg Behavior Model / BJ Fogg — behavior change (coach_behavior).
- Cognitive load & attention (focus).
- Procrastination research (procrastination).
- Sleep & wellbeing relation to focus (sleep, wellbeing).
- Retrieval-augmented generation (RAG) for the AI coach.
- TF‑IDF and keyword retrieval foundations.
- Ethical considerations of webcam monitoring and surveillance in FMD.

Each claim in the final report that relies on psychology should map to a `knowledge.json` entry with `evidence_level`.

## 33. TABLE INVENTORY (REPORT)

Recommended tables for the final report:
1. Technology stack summary.
2. Requirement → implementation mapping.
3. Species count by rarity.
4. Reward policy table (full/partial/none).
5. Forest grid sizing formula results.
6. Database tables inventory.
7. API inventory (from Section 14).
8. Frontend↔backend connection audit (Section 15).
9. Test suite inventory.
10. Documentation-vs-code consistency audit (Section 25).
11. Rarity distribution.
12. Pricing tiers (calculatePrice examples).
13. AI knowledge base domain counts.
14. Error/gap matrix.
15. Final master status matrix (Section 41).

## 34. DIAGRAM INVENTORY (15)

Proposed diagrams:
1. System architecture (frontend/backend/DB/AI).
2. Component tree (React pages/components).
3. Focus session state machine.
4. Reward/decision flow.
5. Forest placement grid algorithm.
6. Zustand store dependency graph.
7. API route map.
8. Database ER diagram (tables + FKs).
9. Auth/session lifecycle.
10. AI retrieval + generation pipeline.
11. Webcam integrity flow (mock).
12. Offline sync (planned) flow.
13. Shop/economy purchase flow.
14. Travel time/data flow diagram.
15. Deployment/run scripts flow.

## 35. INFOGRAPHIC INVENTORY (15)

1. Quick stats (species, XP, trees).
2. How a focus session earns reward.
3. Species rarity distribution pie.
4. Rarity cost curve.
5. Forest growth stages.
6. Wither/clamp mechanics.
7. Price escalation tiers.
8. XP per outcome.
9. AI knowledge domain breakdown.
10. Tech stack logos.
11. What is connected vs not (sankey).
12. Security checklist status.
13. Test coverage summary.
14. Future roadmap timeline.
15. Privacy/local-storage model.

## 36. SCREENSHOT INVENTORY

Needed screenshots (to be captured from the running app):
1. Login/Register.
2. Main dashboard.
3. Focus session timer (active).
4. Session result summary.
5. 3D forest view.
6. 2D forest view.
7. Shop/species grid.
8. Species purchase detail.
9. AI coach chat.
10. Settings panel.
11. Stats/analytics view.
12. Account page.
13. Ranked stub/placeholder.
14. Webcam permission flow.
15. Empty-state forest.

## 37. EVALUATION / CASE-STUDY DATA

- No user telemetry, analytics, or case-study data is captured by the app.
- Backend `/stats/me` and `/api/statistics` endpoints exist but are unused by UI.
- No persisted survey/test results found in codebase.
- Therefore, any “evaluation” in the report must rely on generated/demo data or manual usage, not live user data, unless a separate instrument is added.

## 38. REPORT GRAPHS / CHARTS (producible from code/data)

Identifiable metrics that could be charted from a seeded/run dataset:
- Focus minutes per day/week (from focus_sessions if wired).
- XP accumulation over time.
- Trees planted over time.
- Species owned vs unlocked count.
- Wither/health over sessions.
- Session completion vs failure counts.
- Reward distribution across outcomes.
- Price escalation by unlock tier.
- Knowledge base entries per domain (bar).
- API endpoint usage share (connected vs unused, from Section 14).
- Rarity share (pie).
- Test file → assert count.
- Backend route → status (implemented/unused).
- Forest size growth (grid dimension vs tree count).
- AI fallback rate (KB-only vs generation) — inferable from logs, not currently tracked.

## 39. GLOSSARY / TERMINOLOGY

- **Wither**: forest-health score (0-100), worsened by failed sessions.
- **Sapling/Bush/Shrub/Small/Mature**: tree growth stages.
- **Focus Points**: (not implemented) intended alternate reward metric.
- **Cosmetic Currency**: in-app currency spent in shop to unlock species.
- **XP**: experience points awarded for completed sessions.
- **Monk Mode**: planned distraction-blocking mode (config only).
- **Tier**: number of already-owned species used to price the next unlock.
- **Rarity**: category among starter/common/rare/legendary.
- **KB / knowledge base**: `knowledge.json` research entries.
- **RAG (retrieval-augmented generation)**: retrieval + LLM pipeline for the coach.

## 40. ABBREVIATIONS

- **XP** — Experience Points.
- **FSM** — Feature Store Middleware (contextual); also Finite State Machine (session).
- **RAG** — Retrieval-Augmented Generation.
- **TF‑IDF** — Term Frequency–Inverse Document Frequency.
- **DB** — Database.
- **PK / FK** — Primary Key / Foreign Key.
- **TTL** — Time-To-Live (session).
- **CSRF** — Cross-Site Request Forgery.
- **CSP** — Content Security Policy.
- **CORS** — Cross-Origin Resource Sharing.
- **AI** — Artificial Intelligence.
- **API** — Application Programming Interface.
- **GLB** — glTF binary 3D model format.
- **SVG** — Scalable Vector Graphics.
- **JWT** — JSON Web Token (not used; opaque tokens used instead).

## 41. FINAL MASTER STATUS MATRIX

Legend: ✅ Complete/Connected · ⚠️ Partial/Scaffold · ❌ Not implemented/Not wired

| Feature | Frontend | Backend Route | DB | Connected? | Status |
|---|---|---|---|---|---|
| Auth (local) | `accountsStore` | – | localStorage | ✅ | ✅ Local |
| Auth (server) | – | `/api/auth/*` | SQLite | ⚠️ not called by UI | ⚠️ |
| Focus session | `sessionStore` | `/api/focus/*` | local/SQLite | ⚠️ local only | ⚠️ |
| Forest | `forestStore` | `/api/forest/*` | local | ⚠️ local only | ⚠️ |
| Shop | `shopStore` | `/api/shop/*` | local | ⚠️ local only | ⚠️ |
| Stats | `statsStore` | `/api/stats/me` | local | ❌ not wired | ❌ |
| Ranked | stub | `/api/ranked/*` | – | ❌ | ❌ |
| AI Chat | `chatStore` | `/api/chat/*` | SQLite | ✅ (over API layer) | ⚠️ endpoint mismatch risk |
| Webcam | PresenceCam | `/api/webcam/verify` | – | ⚠️ mock | ⚠️ Mock |
| Monk Mode | none | `/api/monk-mode/*` | pg scaffold | ❌ | ❌ |
| Offline sync | none | `/api/sync/*` | pg scaffold | ❌ | ❌ |
| Spotify | invalid JSX | – | – | ❌ | ❌ |
| PostgreSQL | scaffold | available | pg | ❌ unused by UI | ⚠️ |

## 42. FINAL ACTIONABLE GAPS (EVIDENCE-BASED)

### Critical (blocking / correctness)
1. **Fix invalid JSX in SessionPage.jsx** (Spotify iframe as top-level sibling) — breaks build.
2. **Resolve endpoint naming mismatch** between frontend `api.js` and backend chat routes — likely 404s for chat.
3. **Reconcile the two backends** (SQLite runtime vs PostgreSQL scaffold) — pick one auth + cookie + endpoint scheme to stop divergence (bcrypt vs argon2; cookie names).

### High
4. **Decide persistence architecture**: wire stores to backend or remove backend — currently frontend-only persistence.
5. **Implement/remove webcam integrity**: mock always passes; either add real model or clearly mark prototype.
6. **Integrate tests into CI**: add `npm test` script and enforce in `.github` workflow.

### Medium
7. **Implement offline sync** using existing `offline_sync_logs` and `syncQueries`.
8. **Wire Monk Mode** frontend UI or remove the scaffold.
9. **Add security hardening**: rate limiting, CSRF token consistency, security headers, `secure` cookie for HTTPS.

### Low / polish
10. **Correct species count** (101) in REPORT-DATA (88 is stale).
11. **Add global error-toast** and centralized logging.
12. **Capture screenshots & seed demo data** for the report (Sections 36-38).
13. **Add missing `species` table** or map `shop_purchases.species_id` to a real entity.

### Completion note
With these fixed, the app would have a coherent single codebase, a working (or clearly-stubbed) set of features, and audit-ready documentation.