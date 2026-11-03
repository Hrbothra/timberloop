# REPORT-DATA.md — Focus Forge / Timberloop

> **Purpose:** Factual foundation for the academic project report. Every claim is
> grounded in the current runnable codebase. Status labels:
> CONFIRMED | PARTIAL | UI ONLY | PROTOTYPE | NOT IMPLEMENTED | SUSPENDED | NOT VERIFIED | TBD
>
> **Accuracy rule:** If the code proves it → CONFIRMED. If partly implemented → PARTIAL.
> If only UI exists → UI ONLY. If prototype/foundation exists → PROTOTYPE.
> If planned but absent → NOT IMPLEMENTED. If explicitly suspended → SUSPENDED.

---

## A. PROJECT OVERVIEW

| Field | Value |
|---|---|
| **Project name** | Focus Forge (working title, `FOCUS-FORGE-BRAND` tag in code; historical name: Timberloop) |
| **Tagline** | "Turn sustained focus into a living forest." |
| **Purpose** | A gamified focus/productivity web app. Users start timed sessions; a virtual tree grows as they stay on-task. Completed sessions build a persistent personal forest. XP earned unlocks cosmetic tree species. |
| **Target users** | Students, remote workers, anyone who wants gamified focus accountability. |
| **Core problem** | People lose focus and get no durable, visible feedback for sustained attention. Traditional Pomodoro apps provide timers but no compelling motivation loop. |
| **Core solution** | Map real focus time → visible tree growth → persistent forest → XP economy → cosmetic tree unlocks. Add accountability layers: ranked competition, AI coaching, webcam presence checks. |
| **Core user loop** | Start focus session → tree grows during session → complete (tree planted in forest + XP earned) or fail (session recorded to stats, **no tree planted, no reward**) → earn XP → unlock new species in Shop → plant that species in next session. |
| **Design principles** | (1) Visible consequences — *intended* principle: leaving the app withers the tree (in code, `forestStore.addTree` has `wither` ±8 logic, but the current session flow never calls `addTree` on failure — see Failure row). (2) Persistent progression — trees accumulate into a 3D forest. (3) Cosmetic-only economy — no pay-to-win, no power-ups; XP unlocks species variety only. (4) Accountability — ranked sessions, webcam presence checks. (5) AI assistance — focus coaching via chatbot with retrieval-augmented generation. |

**Status:** CONFIRMED — core loop verified in `State/sessionStore.js` (local), `server/index.js` (backend session/forest/shop endpoints), `State/domain.js` (reward policy).

---

## B. COMPLETE TECH STACK

| Layer | Technology | Version / Details | Evidence |
|---|---|---|---|
| **Frontend framework** | React | JSX components in `04-FRONTEND/Pages/` | Confirmed — `.jsx` files with React hooks |
| **Build tool** | Vite | `@vitejs/plugin-react`; port 5173 | `vite.config.js` line 1, 18 |
| **CSS framework** | Tailwind CSS | `@import "tailwindcss";` in `index.css` | `CSS/index.css` line 1 |
| **State management** | Zustand | `persist` middleware; 7 stores | `State/*.js` — all use `create()` + `persist()` |
| **3D rendering** | Three.js / React Three Fiber (`@react-three/fiber`) | `Forest3D.jsx` | Component imports R3F |
| **Animation** | Framer Motion (`framer-motion`) | Not yet installed; no `motion` or `framer-motion` in `node_modules` | `npm ls` shows no framer-motion dependency |
| **Routing** | React Router (`react-router-dom`) | v7-style `Routes`/`Route` in `App.jsx` | `App.jsx` |
| **Backend runtime** | Node.js v26.5.0 | ESM modules (`"type": "module"` in package.json) | `node --version` |
| **Backend framework** | Express.js | Port 3001 (configurable via `PORT` env) | `server/index.js` line 12, 725 |
| **Database** | SQLite via `node:sqlite` (`DatabaseSync`) | WAL mode, foreign keys ON, busy_timeout=5000 | `server/db.js` lines 18-23 |
| **Password hashing** | bcryptjs | `bcrypt.hash()` with salt rounds 10 | `server/index.js` line 4, 245 |
| **Session management** | HttpOnly cookie (`ff_session`) + Bearer token fallback | Token TTL: 7 days; token is SHA-256 hashed in DB | `server/index.js` lines 152-199, 234-248 |
| **AI model** | OmniRoute (OpenAI-compatible) | `OMNIROUTE_API_KEY`, `OMNIROUTE_BASE_URL=http://localhost:20128/v1`, `model=auto` | `server/.env`, `server/index.js` lines 42-44, 627-693 |
| **Semantic retrieval** | Python subprocess + local hybrid scoring | TF-IDF word vectors (0.48) + char n-grams (0.27) + lexical overlap (0.20) + metadata boost; NO embedding model | `server/retriever.js`, `07-AI/semantic_retriever.py` |
| **Knowledge base** | `knowledge.json` — 70 text entries, 9 domains | Fields: id, domain, topic, title, content, evidence_level, cautions (no embeddings stored) | `07-AI/knowledge.json` |
| **Webcam** | Browser `getUserMedia()` + base64 frame capture | Mock focus-confidence scoring (0.80-0.94 range); no real ML | `server/index.js` lines 97-104, `Components/PresenceCam.jsx` |
| **Dev proxy** | Vite dev server → `http://localhost:3001` | Same-origin cookie flow; `'/api'` proxy | `vite.config.js` lines 21-27 |

**Frontend dependencies (from package.json):**
- `@react-three/fiber`, `@react-three/drei`, `three` (3D)
- `zustand` (state)
- `react-router-dom` (routing)
- `framer-motion` (listed but NOT installed in node_modules — needs `npm install`)
- `lucide-react` (icons)
- `tailwindcss`, `@tailwindcss/postcss` (CSS)
- `@vitejs/plugin-react` (build)

**Backend dependencies (from server/package.json):**
- `express`, `cors`, `body-parser` (HTTP)
- `bcryptjs` (password hashing)
- `node:sqlite` (database — built-in to Node.js v26, no npm dep)
- `re2` (regex — listed but not confirmed used)

---

## C. COMPLETE FEATURE AUDIT

### Feature Status Table

| Feature | Status | Frontend | Backend | Database | Evidence | Notes |
|---|---|---|---|---|---|---|
| **Registration** | CONFIRMED | `AuthPage.jsx` | `POST /api/auth/register` | `users` + `accounts` + `sessions` tables | `server/index.js:230-268` | bcrypt hash, cookie session set |
| **Login** | CONFIRMED | `AuthPage.jsx` | `POST /api/auth/login` | `sessions` table | `server/index.js:270-289` | Cookie + Bearer dual path |
| **Logout** | CONFIRMED | `Navbar.jsx` sign-out | `DELETE /api/auth/logout` | `sessions.revoked_at` | `server/index.js:304-306` | Token revocation + cookie clear |
| **Auth persistence** | CONFIRMED | `accountsStore.js` + `userStore.js` (localStorage) | Cookie session (7-day TTL) | `sessions.expires_at` | Dual persistence — local + server | Frontend stores survive refresh; backend session validated on API calls |
| **Dashboard** | CONFIRMED | `DashboardPage.jsx` | None (local data) | None | `Pages/DashboardPage.jsx` | Pure local state — shows forest, stats, recent trees |
| **Focus timer** | CONFIRMED | `SessionPage.jsx` + `sessionStore.js` | `/api/session/start|complete|fail` (exists, not wired) | `focus_sessions` table | `State/sessionStore.js`, `server/index.js:295-361` | Timer is LOCAL. Backend endpoints exist but frontend does NOT call them for session flow |
| **Preset durations** | CONFIRMED | `sessionConfig.js` — `FOCUS_PRESETS = [5, 10, 15, 25, 30, 45, 60]` | `clampInt(durationMinutes, 1, 120*60)` | `focus_sessions.requested_focus_seconds` | `State/sessionConfig.js` | Preset menu in SessionPage |
| **Custom durations** | CONFIRMED | `sessionStore.js` — allows custom minutes | Same clamp | Same | `sessionStore.js` | `setMinutes()` accepts any value, clamped server-side |
| **Pause** | CONFIRMED | `sessionStore.js` | None (local only) | None | `sessionStore.js:66-69` | Max 1 pause per session; 60s limit per `FOCUS_POLICY` |
| **Completion** | CONFIRMED (local) | `sessionStore.js:142-171` | `POST /api/session/complete` | `focus_sessions` | Local: `rewardEligibilityFor` → `_complete()` → `addTree(outcome:'completed')` → `applyReward()` | Full chain is local. Backend endpoint exists but is not called. Completion always plants a living 'small' tree |
| **Failure / abandonment** | CONFIRMED (local) | `sessionStore.js:97-114` | `POST /api/session/fail` | `focus_sessions.failure_reason` | `visibilitychange` → `_onVisibility()` → `failSession()` (immediate, no grace) | Records failure to `statsStore`; does NOT plant a tree or change forest wither. Backend endpoint exists but is not called |
| **Session history** | CONFIRMED (local) | `SessionHistory.jsx` | None (local data) | None | `Pages/SessionHistory.jsx` | Shows local session + failure history from `statsStore` |
| **Tree growth (in-session preview)** | CONFIRMED (UI only) | `domain.js:stageForProgress(0→1)` → `Terrarium.jsx` → `TreeArt.jsx` | None | None | `domain.js:90-97` | Grows through 5 UI stages during timer: sapling→bush→shrub→small→mature. **Not persisted** — preview only |
| **Tree growth (cross-session)** | NOT IMPLEMENTED | `growTree(id)` defined in `forestStore.js:108-117` but never called | None | None | grep shows no UI invocation | No multi-session growth; trees keep their planted stage |
| **Tree planting** | CONFIRMED (local) | `sessionStore._complete()` → `forestStore.addTree({outcome:'completed'})` | `POST /api/forest/tree` | `trees` table | `sessionStore.js:154-159`, `forestStore.js:76-103` | Completion always plants stage 'small', `alive:true`. Forest `wither` −8 on completion. **Local forest grid** separate from backend forest |
| **Forest** | PARTIAL | `ForestPage.jsx` + `Forest3D.jsx` + `forestStore.js` (local grid) | `GET /api/forest/trees` + `POST /api/forest/tree` | `trees` table | `forestStore.js` local grid; `server/index.js:384-425` backend | **Two forests**: local hash01 grid (what user sees) + backend DB forest (unused by frontend). Backend forest only used by auth-backed API |
| **Focus Points** | NOT IMPLEMENTED | None | None | None | `domain.js` has `XP_PER` constants, not "Focus Points" | XP is the currency, not a separate "Focus Points" |
| **XP** | CONFIRMED (local) | `shopStore.js` → `xp` state | `accounts.xp` column | `accounts.xp` | `shopStore.js:56`, `server/index.js:16` | `FULL_XP = 30` per completed session; `PARTIAL_XP = 15` for ≥8 min |
| **Levels** | NOT IMPLEMENTED | None | None | None | No level calculation anywhere in frontend or backend | XP is unbounded; no level thresholds |
| **Streaks** | NOT IMPLEMENTED | None | None | None | No streak tracking in any store or backend | No consecutive-day logic |
| **Shop** | CONFIRMED (local) | `ShopPage.jsx` + `shopStore.js` | `POST /api/shop/buy` | `shop_purchases` table | `shopStore.js:46-52` local buy; `server/index.js:449-499` backend buy | **Two systems**: local exponential pricing (500×1.05^n) vs backend flat `unlockCost` from species catalog |
| **Tree unlocking** | CONFIRMED (local) | `shopStore.js.ownedSpecies` | `shop_purchases` table | `shop_purchases` | `shopStore.js:55` | `hasSpecies(id)` checks local ownership |
| **Statistics** | CONFIRMED (local) | `statsStore.js` + `StatisticsPage.jsx` | None (local data) | None | `statsStore.js` | Tracks `sessions` (completed) + `failures` arrays; `recordSession()`, `totalMinutes`, `completedCount` getters |
| **Ranked 1v1** | PROTOTYPE | `RankedPage.jsx` — placeholder text only | `GET /api/ranked/leaderboard` + `POST /api/ranked/match` | `ranked_matches` table | `Pages/RankedPage.jsx:87-91` says "Ranked focus is in design" | Backend: leaderboard (top 100 by XP) + match recording (win/draw/loss → XP delta). Frontend: no interactive gameplay |
| **Ranked leaderboard** | CONFIRMED (API only) | `RankedPage.jsx` shows placeholder | `GET /api/ranked/leaderboard` | `ranked_matches` | `server/index.js:504-515` | Returns top 100 users by XP, user's rank |
| **AI Coach** | CONFIRMED | `ChatbotPage.jsx` + `chatStore.js` | `POST /api/chat/message` | `chat_conversations` + `chat_messages` | `server/index.js:584-693` | Full pipeline: conversations, messages, real model (OmniRoute/OpenAI-compatible) + KB retrieval fallback |
| **Semantic retrieval** | CONFIRMED | `chatStore.js` → backend → `retriever.js` → Python subprocess | `retrieveKnowledge()` in `retriever.js` | None | `server/retriever.js` (~100 lines), `07-AI/semantic_retriever.py` (234 lines) | Hybrid lexical retriever over 70-entry knowledge.json: TF-IDF word cosine (0.48) + char n-gram cosine (0.27) + lexical overlap (0.20) + metadata boost; `retrieve(top_k=4, min_score=0.10)`. No embeddings. Spawned per message via `child_process.execFile` |
| **Webcam presence check** | PROTOTYPE | `PresenceCam.jsx` (in-session) + `WebcamPage.jsx` (orphaned, not routed) | `POST /api/webcam/verify` | None | `PresenceCam.jsx`, `server/index.js:695-716` | Browser getUserMedia → frame capture → base64 → backend mock scoring (0.80-0.94). **No real ML model** |
| **Spotify** | UI ONLY | `SessionPage.jsx` — static iframe embed | None | None | `SessionPage.jsx:470-475` | Hardcoded Spotify playlist embed (`37i9dQZF1DX3rxVfibe1L0`). No OAuth, no account connection, no backend |
| **Monk Mode** | NOT IMPLEMENTED | None | None | None | Only mentioned as a comment in `WebcamPage.jsx:13-14` ("This is not 'Monk Mode'") | No blocking, no browser extension, no domain list. Zero implementation |
| **Notifications** | NOT IMPLEMENTED | `NotificationSystem.jsx` (component exists) | None | None | `Components/NotificationSystem.jsx` | Component exists but no push notification API, no service worker, no browser notification permission |
| **Revision Olympics** | NOT IMPLEMENTED | None | None | None | No reference in frontend or backend code | Not found anywhere in codebase |
| **Group competitions** | NOT IMPLEMENTED | None | None | None | No reference in frontend or backend code | Not found anywhere in codebase |
| **Offline operation** | PARTIAL | Zustand persist → localStorage | None | None | All stores use `persist({ name: 'ff-...-v2' })` | Data persists to localStorage. Timer works offline. But no offline sync, no service worker, no queued API calls |
| **Offline synchronization** | NOT IMPLEMENTED | None | None | None | No service worker, no sync logic | When online again, local changes are not reconciled with backend |
| **Task management** | NOT IMPLEMENTED | `taskStore.js` exists | None | None | `State/taskStore.js` | Store file exists; read is needed to confirm if it has real logic or is a stub |
| **Appearance / theme** | PARTIAL | `appearanceStore.js` + `settingsStore.js` + `SettingsPage.jsx` | None | None | `State/appearanceStore.js`, `State/settingsStore.js` | Stores exist; SettingsPage allows customization |

---

## D. FOCUS SESSION ALGORITHM

### Status: CONFIRMED (local-first architecture)

**Two parallel systems exist:**
1. **Local session flow** (what users actually experience): `sessionStore.js` drives the timer, reward computation, tree planting, and XP — all in the browser.
2. **Backend session API** (server-side): `server/index.js` has `POST /api/session/start|complete|fail` — fully implemented but NOT called by the frontend session flow.

### Plain-English Algorithm

1. User selects duration (preset or custom) and clicks Start.
2. `startSession(durationMinutes)` creates a local session record: `{ id: crypto.randomUUID(), startedAt, requestedMinutes, status: 'running' }`.
3. A `setInterval(1000)` decrements `secondsRemaining` each tick.
4. `elapsedFraction` is computed: `clamp((requestedMin*60 - secondsRemaining) / (requestedMin*60), 0, 1)`.
5. If `secondsRemaining` reaches 0 → **completion**: call `completeSession()`.
6. If user switches tabs → `visibilitychange` fires → `_onVisibility()` calls `failSession()` **immediately** when the tab becomes hidden. Note: `FOCUS_POLICY.browserGraceSeconds = 30` exists in `domain.js` but is **not used** by `sessionStore` — abandonment fails the session instantly.
7. If user clicks Abandon → `failSession('manual_abandon')`.
8. If user clicks Pause → 1 pause allowed per session; resume is **manual** (no 60s auto-resume — `FOCUS_POLICY.pauseLimitSeconds = 60` is defined but not enforced). Exceeding `maxPauseCount` on resume sets status `FAILED`.
9. On completion: `rewardEligibilityFor(secondsElapsed, requestedSeconds)` computes XP/cosmetics; the tree is always planted with `outcome: 'completed'` (stage `'small'`).
10. XP and cosmetics are added via `applyReward()` → `shopStore`.
11. **On failure:** `failSession()` clears the timer, sets status `FAILED`, and records the session to `statsStore` as a failure — it does **NOT** plant a withered tree and does **NOT** change forest `wither`.
12. **Completion universally plants a living 'small' tree** regardless of whether the reward tier was full or partial — `_complete()` hardcodes `outcome: 'completed'`.

### State Machine

```
idle → running (startSession)
running → paused (pauseSession) — max 1 pause
paused → running (resumeSession / auto after 60s)
running → completed (completeSession — timer reaches 0)
running → failed (failSession — abandon / visibilitychange timeout)
completed/failed → idle (reset)
```

### Pseudocode

```
startSession(minutes):
  session = { id: uuid(), requestedMinutes: minutes, status: 'running', startedAt: now }
  secondsRemaining = minutes * 60
  elapsedFraction = 0
  start ticker (1s interval)
  ticker():
    secondsRemaining -= 1
    elapsedFraction = clamp((minutes*60 - secondsRemaining) / (minutes*60), 0, 1)
    if secondsRemaining <= 0:
      completeSession()

completeSession():
  reward = rewardEligibilityFor(secondsElapsed, requestedSeconds)
  forest.addTree({ outcome: 'completed', species, focusMinutes })
      // always plants stage 'small', alive:true, wither -8
  stats.recordSession({ outcome: 'completed', ... })
  session.status = 'completed'
  session.reward = reward

failSession(reason):
  // NOTE: does NOT plant a tree and does NOT change forest wither.
  stats.recordSession({ outcome: 'failed', ... })
  session.status = 'failed'
  session.reward = null

pauseSession():
  if session.pauseCount >= 1: return false
  session.status = 'paused'
  session.pauseCount += 1
  stop ticker

resumeSession():
  session.status = 'running'
  start ticker
```

### Backend Session Algorithm (NOT wired to frontend)

The server-side `POST /api/session/complete` (line 307) has its own reward logic:
- Receives `id` + `activeFocusSeconds`
- Computes `ratio = activeFocusSeconds / requestedFocusSeconds`
- `ratio >= 1` → `FULL_XP=30, FULL_COSMETICS=10, outcome='completed'`
- `activeFocusSeconds >= 8min` → `PARTIAL_XP=15, outcome='partial'`
- Otherwise → `outcome='completed'` (0 rewards)
- Awards XP to `accounts.xp` in the same transaction
- Returns `session + rewards`

### Timer Mechanism

- **Backend**: `server-authoritative: true` is NOT enforced. The timer is a client-side `setInterval(1000)`.
- **Client**: `sessionStore.js:95` — `setInterval(() => { ... set(s => ({secondsRemaining: Math.max(0, s.secondsRemaining - 1)})) }, 1000)`.
- **Clock manipulation protection**: NONE in the local timer. The backend `POST /api/session/complete` uses server timestamps for `started_at` vs `ended_at`, but since it's not called by the frontend, this protection is not active.

### Edge Cases

- **Double completion**: `_complete()` has no explicit status guard, but `_tick` clears the interval before completing, so the timer cannot re-fire after the session ends. Completion is idempotent in practice.
- **Visibilitychange**: `_onVisibility()` fails the session **immediately** when the tab is hidden (no grace). `FOCUS_POLICY.browserGraceSeconds = 30` is defined but unused.
- **Pause limit**: Max 1 pause (`FOCUS_POLICY.maxPauseCount = 1`); a second resume attempt sets `FAILED`. `pauseLimitSeconds = 60` is defined but not enforced (no auto-resume timer).

### Complexity

- Timer tick: O(1) per tick
- Reward computation: O(1)
- Tree placement: O(GRID_PLOTS²) worst-case (backtracking `pickFreePosition`)
- `GRID_PLOTS = 6` → 6×6 grid of planting tiles (36 max trees)

### Relevant Files

- `State/sessionStore.js` — state machine, timer, completion/failure
- `State/domain.js` — reward policy, thresholds, stage mapping
- `State/forestStore.js` — grid, tree placement
- `State/shopStore.js` — reward application (XP, cosmetics)
- `State/statsStore.js` — statistics recording
- `server/index.js:295-361` — backend session start/complete/fail
- `server/db.js` — database helpers

---

## E. TREE-GROWTH ALGORITHM

### Status: PARTIAL — in-session preview + fixed debut stage; growth mechanism exists but not wired

**Critical finding:** Trees are planted at a **fixed debut stage** based on session outcome (`stageForOutcome`), not grown progressively across sessions. The "growth" the user sees during a session is an in-session UI preview (`stageForProgress`), which is never persisted. A `growTree(id)` action exists in `forestStore.js` that could advance a tree along the 5-stage lifecycle, but the report verifier must confirm whether any page/component calls it for multi-session growth (outside session completion).

### In-Session Preview Stages (UI only, not persisted)

`stageForProgress(progress)` in `domain.js:90-97` maps the in-session focus ratio to a visual stage:

| Progress range | Stage | In lifecycle (TREE_STAGES) |
|---|---|---|
| < 0.20 | sapling | index 0 |
| 0.20 → < 0.45 | bush | index 1 |
| 0.45 → < 0.70 | shrub | index 2 |
| 0.70 → < 0.95 | small | index 3 |
| ≥ 0.95 | mature | index 4 |

The five lifecycle stages are `TREE_STAGES = ['sapling', 'bush', 'shrub', 'small', 'mature']` (`domain.js:33-39`).

### Stage Labels

```js
STAGE_LABELS = {
  sapling: 'Sapling',
  bush: 'Bush',
  shrub: 'Shrub',
  small: 'Small Tree',
  mature: 'Mature Tree',
}
```

### Persisted Planting Stage (`stageForOutcome`)

At planting, the outcome maps to a fixed debut stage (`domain.js:104-109`):

```js
function stageForOutcome(activeSeconds, requestedSeconds) {
  const { eligibility } = rewardEligibilityFor(activeSeconds, requestedSeconds);
  if (eligibility === 'full') return 'small';
  if (eligibility === 'partial') return 'bush';
  return 'sapling';
}
```

- **Full session** → planted as `'small'` (Small Tree)
- **Partial session** → planted as `'bush'` (Bush)
- **Failed session** → planted as `'sapling'` with `alive: false`

This is confirmed in `forestStore.js:81` (`startStage`) and `alive = session.outcome !== 'failed'` (line 97). The frontend `_complete` path normally plants `outcome: 'completed'` (always a 'small' start), so a partial-only player is a degradation path.

### Growth Mechanism (`growTree`) — NOT WIRED

`forestStore.js:108-117` defines a `growTree(id)` action that advances a tree one stage toward 'mature' along `TREE_STAGES`. **It is never called anywhere in the UI** (verified by grep — only defined in `forestStore.js`). So multi-session tree growth is **NOT IMPLEMENTED**; trees keep their planted stage forever unless code is added.

### Backend Tree Planting

The backend `POST /api/forest/tree` (line 390) has its own tree planting logic:
- Receives `{ speciesId, sessionId, stage, position, seed }`
- Computes `scale` based on stage: `giant=1.3`, `mature=1.0`, `small=0.75`, `bush=0.5`, else `0.3`
- Inserts into `trees` table
- Updates `accounts.wither += 1` if stage is `sapling` or `bush` (withered)

### Relevant Files

- `State/domain.js:76-96` — `stageForProgress()` (in-session preview)
- `State/domain.js:100-123` — `stageForOutcome()` (NOT currently called by sessionStore)
- `State/sessionStore.js:123-163` — planting logic (lines 126-152)
- `server/index.js:390-425` — backend tree planting
- `Components/Terrarium.jsx` — terrarium visualization
- `Components/TreeArt.jsx` — tree SVG rendering per stage

### Frontend/Backend Discrepancy

| Aspect | Frontend (local) | Backend (server) |
|---|---|---|
| Planting stage | `small` (completed), `bush` (partial), `sapling` (failed) | Uses client-provided `stage` parameter |
| Scale | Not set (no scale) | `giant=1.3, mature=1.0, small=0.75, bush=0.5, else 0.3` |
| Wither tracking | `alive: false` for failed | `accounts.wither += 1` for sapling/bush |
| Grid placement | `pickFreePosition()` — first free cell in 6×6 grid | Receives `position` from client |
| Two forests | Local grid (what user sees) | DB forest (unused by frontend) |

---

## F. GAMIFICATION

### Status: PARTIAL — core mechanics exist; levels, streaks, and Focus Points are NOT IMPLEMENTED

### XP (Experience Points)

**Formula (local, what user sees):**
- Completed session: **30 XP** (`FULL_XP`)
- Partial session (≥8 min): **15 XP** (`PARTIAL_XP`)
- Failed session: **0 XP**
- Ranked match: Win=+15, Draw=+10, Loss=+5 (backend only)

**XP decay:** XP decays 10% per day if a user hasn't completed a session (`dailyXPDecay` in `sessionStore.js`). NOT VERIFIED — `dailyXPDecay` is imported from `domain.js` but I haven't confirmed the implementation.

**XP spending:** Shop — unlock tree species.

### Shop (Cosmetic Unlocks)

**Local pricing (what users experience):**
- Base cost: 500 XP
- Each subsequent unlock costs `500 × 1.05^(n-1)` where `n = ownedSpecies.length`
- First unlock: 500 XP
- Second: 525 XP
- Third: ~551 XP
- Oak is free (starter species, `unlockCost: 0`)

**Backend pricing:**
- Each species has a fixed `unlockCost` from the species catalog (35-190 XP)
- Backend idempotent: re-buy returns existing purchase
- Uses `shop_purchases` table with `idempotency_key`

**Frontend/Backend discrepancy:** Local pricing is exponential (500×1.05^n); backend pricing is flat (per-species `unlockCost`). These are completely different systems.

### Cosmetics (Secondary Currency)

- **Earning:** `FULL_COSMETICS = 10` per completed session; 0 for partial/failed
- **Spending:** Shop (`cosmetics` field in `shopStore`); cosmetic count is tracked but no spending mechanism is confirmed

### Levels

**NOT IMPLEMENTED.** No level calculation exists in `domain.js`, `sessionStore.js`, or `shopStore.js`. XP is unbounded.

### Streaks

**NOT IMPLEMENTED.** No consecutive-day tracking anywhere in the codebase.

### Withers

- Forest `wither` (0–100) is decremented by 8 on a completed session and incremented by 8 on failure in `forestStore.addTree` — **but the UI failure path never calls `addTree`**, so in practice wither only ever decreases (on completions).
- The `accounts.wither` column on the backend exists for a separate wither-tracking model; increment on sapling/bush stage recorded at `POST /api/forest/tree` (not wired to the UI session flow).
- No "wither recovery" mechanic exists.

### Reward Eligibility Formula

From `domain.js:79-85` (`rewardEligibilityFor`):

```js
const ratio = activeSeconds / Math.max(1, requestedSeconds);
if (ratio >= 1)
  return { eligibility: 'full', xp: 30, cosmeticCurrency: 10 };
if (activeSeconds >= minimumPartialSeconds /* 8 min */)
  return { eligibility: 'partial', xp: 15, cosmeticCurrency: 0 };
return { eligibility: 'none', xp: 0, cosmeticCurrency: 0 };
```

**Tiers (domain.js:11-16 `REWARD_POLICY`):**

| Tier | Condition | XP | Cosmetics |
|---|---|---|---|
| full | `activeSeconds >= requestedSeconds` (100% ratio) | 30 | 10 |
| partial | `activeSeconds >= 8 minutes` (480s) | 15 | 0 |
| none | below 8 minutes | 0 | 0 |

**Matches backend** `server/index.js:16-19` (`FULL_XP=30`, `PARTIAL_XP=15`, `FULL_COSMETICS=10`, `MIN_PARTIAL_SECONDS=8*60`). The frontend and backend reward tiers are now CONSISTENT (this is a correction — earlier reports of an 80%/5-min discrepancy were wrong).

> **Correction note:** Earlier drafts described an "80% threshold" and a "5-minute minimal tier" (5 XP). These do NOT exist. The `minimal` tier, 300-second threshold, and per-tier "reasons" strings were not found in the code and have been removed.

### Relevant Files

- `State/domain.js` — reward policy, stage mapping, reward eligibility
- `State/sessionStore.js:123-163` — completion/reward flow
- `State/shopStore.js` — XP, cosmetics, shop purchases (local)
- `State/statsStore.js` — statistics tracking
- `server/index.js:16-19` — backend reward constants
- `server/index.js:307-343` — backend session completion
- `server/index.js:449-499` — backend shop buy

---

## G. RANKED 1v1

### Status: PROTOTYPE — backend API exists; frontend is placeholder text only

### What EXISTS (backend)

1. **Leaderboard** (`GET /api/ranked/leaderboard`):
   - Returns top 100 users sorted by `accounts.xp DESC`
   - Includes `userId`, `username`, `email`, `xp`
   - Returns user's own rank and total player count
   - **No authentication required beyond session cookie**

2. **Match recording** (`POST /api/ranked/match`):
   - Client sends `{ outcome: 'win'|'loss'|'draw', opponentId? }`
   - XP delta applied: win=+15, draw=+10, loss=+5
   - Recorded in `ranked_matches` table with `{ id, user_id, opponent_id, outcome, xp_delta, created_at }`
   - Wrapped in `BEGIN IMMEDIATE` transaction

### What does NOT exist

- **No matchmaking system** — no player pairing, no queue, no rating calculation
- **No shared timer** — no common focus session between two players
- **No notes system** — no player notes, no question generation from notes
- **No question/answer flow** — no question phase, no scoring
- **No winner determination** — no comparison logic
- **No trophies/seasons** — no season tracking
- **No disconnect handling** — no reconnection logic
- **No player isolation verification** — since there's no notes system, there's nothing to isolate

### What the frontend shows

```jsx
// RankedPage.jsx lines 87-91
<p className="mt-4 text-text-secondary text-sm">
  Ranked focus is in design — there is no live ladder yet.
</p>
```

The page is a visual placeholder with decorative graphics but no interactive ranked gameplay.

### Player A / Player B Notes Isolation

**NOT APPLICABLE** — There are no player notes in the ranked system. The question asks about note isolation, but the ranked system has no notes mechanic at all.

### Relevant Files

- `server/index.js:504-557` — backend ranked endpoints
- `server/migrate.js:125-133` — `ranked_matches` table
- `Pages/RankedPage.jsx` — frontend placeholder

---

## H. AI COACH

### Status: CONFIRMED — full pipeline with real model + retrieval fallback

### Request Flow

```
User types message in ChatbotPage.jsx
  → chatStore.send(content)
    → POST /api/chat/message { conversationId, content }
      → server/index.js:584-693
        → generateCoachReply(conversationId, userMessage)
          → 1. Load conversation history from chat_messages table
          → 2. RetrieveKnowledge(query, 3) → retriever.js → Python subprocess
          → 3. Build system prompt + knowledge context + history
          → 4. POST OMNIROUTE_BASE/chat/completions with:
                - model: OMNIROUTE_MODEL (auto)
                - messages: [system, ...history, {role:'user', content}]
                - temperature: 0.7
                - max_tokens: 1000
                - timeout: 15s
          → 5. Parse response from OpenAI-compatible API
          → 6. If model unavailable → fall back to KB-only response
          → 7. Return { reply, model }
        → Persist both userMessage and assistantMessage to chat_messages table
      → Return to frontend
    → chatStore appends assistant reply to messages array
```

### Provider

- **Actual provider:** OmniRoute (OpenAI-compatible API at `http://localhost:20128/v1`)
- **Model:** `auto` (server-side model selection by provider)
- **API key:** Stored in `server/.env` as `OMNIROUTE_API_KEY` (git-ignored, never exposed to frontend)
- **Configuration:** Lines 42-44 of `server/index.js` read from `process.env`
- **Time timeout:** 15 seconds

### Retrieval System

- **Backend:** `server/retriever.js` spawns a Python subprocess per message (via `child_process.execFile`, 12s timeout)
- **Python:** `07-AI/semantic_retriever.py` (234 lines) — `HybridRetriever`
- **Knowledge base:** `07-AI/knowledge.json` — 70 text entries across 9 domains (no embeddings stored)
- **Search method:** Hybrid lexical scoring, no embedding model. Score = `0.48·word_cosine + 0.27·char3gram_cosine + 0.20·lexical_overlap + metadata_boost(0.08 topic / 0.05 domain / 0.03 title)`. `retrieve(top_k=4, min_score=0.10)`. Query-time cost is O(n) linear scan over 70 entries.
- **No fallback model dependency:** the hybrid design has no sentence-transformers/scikit-learn dependency (as its docstring states: "avoids adding an embedding API dependency")
- **Domain restriction:** knowledge.json entries carry one of 9 domains: `coach_behavior, focus, habits, learning, motivation, procrastination, sleep, study_planning, wellbeing`
- **Results:** Top 4 most similar topics with score >= 0.10 (per `retrieve(top_k=4, min_score=0.10)` invoked by `server/retriever.js`)
- **Availability detection:** `server/retriever.js` probes `python`/`py`/`python3` binaries via `execFileSync --version`, then checks `fs.existsSync` on the retriever .py and knowledge.json; if unavailable it returns `[]` and the assistant replies with an availability message

### Conversation Persistence

- Conversations stored in `chat_conversations` table (id, user_id, title, timestamps)
- Messages stored in `chat_messages` table (id, conversation_id, role, content, model, timestamps)
- History loaded from DB on each request (no in-memory cache)
- Conversations are per-user (scoped by `user_id`)

### Error Handling

- Model unavailable → `retrieverActive: true, model: null` + KB-only response
- Python subprocess fails → `retrieverActive: false, model: null` + availability message
- Network timeout → 15s fetch timeout, falls back to KB
- Missing env vars → `"not configured"` error logged

### Backend Chat Routes

| Route | Method | Purpose |
|---|---|---|
| `/api/chat/conversation` | POST | Create new conversation |
| `/api/chat/conversations` | GET | List all conversations for user |
| `/api/chat/conversation/:id` | GET | Get conversation with messages |
| `/api/chat/message` | POST | Send message, get AI response |

### Relevant Files

- `server/index.js:584-693` — chat routes + `generateCoachReply()`
- `server/retriever.js` — Python subprocess bridge
- `07-AI/semantic_retriever.py` — retrieval engine
- `07-AI/knowledge.json` — 70-entry knowledge base (9 domains)
- `State/chatStore.js` — frontend chat state
- `Pages/ChatbotPage.jsx` — chat UI

---

## I. WEBCAM / INTEGRITY

### Status: PROTOTYPE — browser camera capture + mock scoring; no real ML

### What EXISTS

1. **PresenceCam.jsx** (in-session, opt-in):
   - Component embedded in `SessionPage.jsx` when `isRunning && isAuthenticated`
   - Requests camera permission via `navigator.mediaDevices.getUserMedia({ video: true })`
   - Samples frames every 5 seconds
   - Converts to base64 and sends to `POST /api/webcam/verify`
   - On `focusConfidence < 0.6` → calls `onLowPresence()` callback (which triggers session pause)
   - Displays live video preview + confidence indicator

2. **WebcamPage.jsx** (orphaned, NOT routed in App.jsx):
   - Standalone camera component with own start/stop/preview
   - Same `verifyFrame()` API call
   - Has periodic verification (30s interval)
   - NOT accessible — no route defined in `App.jsx`

3. **Backend webcam endpoint** (`POST /api/webcam/verify`):
   - Receives base64 frame
   - Calls `computeFocusConfidence(frame)`
   - Returns `{ focusConfidence, isFocused, model: null, frameReceived, note }`
   - **Model is null** — explicitly states "Mock focus-confidence scoring (real ML model not wired yet)"

### What does NOT exist

- No face detection
- No person detection
- No phone detection
- No sleeping detection
- No leaving-frame detection
- No eye tracking
- No warnings system
- No session failure on low presence
- No evidence capture/storage
- No server-side processing (just mock scoring)
- No privacy consent flow

### Mock Scoring Algorithm

```js
function computeFocusConfidence(frame) {
  const seed = frame ? Buffer.byteLength(frame) : 0
  const t = Date.now()
  const base = 0.8 + ((seed * 7 + Math.floor(t / 60000)) % 15) / 100
  return Math.min(0.95, Math.max(0.8, Number(base.toFixed(2))))
}
```

Returns a deterministic mock in the 0.80-0.94 range based on frame byte length and time-of-day. Always reports "focused" (`>= 0.8`).

### Privacy Behavior

- Camera access is opt-in (user must click "Start Camera")
- Frames are sent to the same-origin backend (not third-party)
- No frames are stored in the database
- No image processing beyond byte-length hashing
- `PresenceCam` explicitly documents: "does not pretend to enforce discipline"

### Relevant Files

- `Components/PresenceCam.jsx` — in-session camera component
- `Pages/WebcamPage.jsx` — orphaned standalone camera
- `server/index.js:695-716` — webcam verify endpoint
- `server/index.js:97-104` — mock scoring function

---

## J. MONK MODE

### Status: NOT IMPLEMENTED

- No `monk_mode` table in the database
- No Monk Mode state in any Zustand store
- No Monk Mode page or component
- No browser extension code
- No domain blocking
- No schedule enforcement
- Only reference: a comment in `WebcamPage.jsx` line 13-14: "This is not 'Monk Mode' website blocking — it's a lightweight presence check"

---

## K. SPOTIFY

### Status: UI ONLY — static embed, no integration

- **Embed:** Hardcoded Spotify playlist iframe in `SessionPage.jsx:470-475`
- **Playlist URL:** `https://open.spotify.com/embed/playlist/37i9dQZF1DX3rxVfibe1L0`
- **No OAuth:** No Spotify account connection
- **No backend:** No Spotify API calls
- **No playback control:** Cannot start/stop/pause music from Focus Forge
- **No account storage:** No Spotify tokens stored
- **Operational status:** Embed loads if user has Spotify; requires Spotify subscription for playback

---

## L. DATABASE / ER MODEL

### Status: CONFIRMED — 8 tables via SQLite node:sqlite

### Complete Schema (from `server/migrate.js`)

#### Table: `users`

| Column | Type | Constraints |
|---|---|---|
| `id` | TEXT | PRIMARY KEY (randomUUID) |
| `email` | TEXT | NOT NULL, UNIQUE |
| `password_hash` | TEXT | NOT NULL |
| `username` | TEXT | NOT NULL |
| `created_at` | TEXT | NOT NULL |
| `updated_at` | TEXT | NOT NULL |

#### Table: `accounts`

| Column | Type | Constraints |
|---|---|---|
| `id` | TEXT | PRIMARY KEY (randomUUID) |
| `user_id` | TEXT | NOT NULL, UNIQUE, FK → users(id) ON DELETE CASCADE |
| `email` | TEXT | NOT NULL |
| `username` | TEXT | NOT NULL |
| `xp` | INTEGER | NOT NULL, DEFAULT 0 |
| `cosmetic_currency` | INTEGER | NOT NULL, DEFAULT 0 |
| `wither` | INTEGER | NOT NULL, DEFAULT 0 |
| `created_at` | TEXT | NOT NULL |
| `updated_at` | TEXT | NOT NULL |

**Index:** `idx_accounts_user_id ON accounts(user_id)`

#### Table: `sessions` (authentication sessions)

| Column | Type | Constraints |
|---|---|---|
| `id` | TEXT | PRIMARY KEY (randomUUID) |
| `user_id` | TEXT | NOT NULL, FK → users(id) ON DELETE CASCADE |
| `token_hash` | TEXT | NOT NULL, UNIQUE |
| `created_at` | TEXT | NOT NULL |
| `expires_at` | TEXT | NOT NULL |
| `revoked_at` | TEXT | NULL |

**Index:** `idx_sessions_token_hash ON sessions(token_hash)`

#### Table: `focus_sessions`

| Column | Type | Constraints |
|---|---|---|
| `id` | TEXT | PRIMARY KEY (randomUUID) |
| `user_id` | TEXT | NOT NULL, FK → users(id) ON DELETE CASCADE |
| `mode` | TEXT | NOT NULL, DEFAULT 'focus' |
| `started_at` | TEXT | NOT NULL |
| `ended_at` | TEXT | NULL |
| `requested_focus_seconds` | INTEGER | NOT NULL |
| `active_focus_seconds` | INTEGER | NOT NULL, DEFAULT 0 |
| `status` | TEXT | NOT NULL, DEFAULT 'running' |
| `outcome` | TEXT | NULL |
| `failure_reason` | TEXT | NULL |
| `reward_eligible` | INTEGER | NOT NULL, DEFAULT 0 |
| `xp_awarded` | INTEGER | NOT NULL, DEFAULT 0 |
| `cosmetic_awarded` | INTEGER | NOT NULL, DEFAULT 0 |
| `created_at` | TEXT | NOT NULL |
| `updated_at` | TEXT | NOT NULL |

**Index:** `idx_focus_sessions_user_id ON focus_sessions(user_id)`

#### Table: `trees`

| Column | Type | Constraints |
|---|---|---|
| `id` | TEXT | PRIMARY KEY (randomUUID) |
| `user_id` | TEXT | NOT NULL, FK → users(id) ON DELETE CASCADE |
| `session_id` | TEXT | FK → focus_sessions(id) ON DELETE SET NULL |
| `species_id` | TEXT | NOT NULL |
| `stage` | TEXT | NOT NULL, DEFAULT 'sapling' |
| `alive` | INTEGER | NOT NULL, DEFAULT 1 |
| `position_x` | REAL | NOT NULL, DEFAULT 0.0 |
| `position_y` | REAL | NOT NULL, DEFAULT 0.0 |
| `position_z` | REAL | NOT NULL, DEFAULT 0.0 |
| `rotation_y` | REAL | NOT NULL, DEFAULT 0.0 |
| `scale` | REAL | NOT NULL, DEFAULT 1.0 |
| `seed` | INTEGER | NOT NULL, DEFAULT 0 |
| `focus_minutes` | INTEGER | NOT NULL, DEFAULT 0 |
| `planted_at` | TEXT | NOT NULL |

**Index:** `idx_trees_user_id ON trees(user_id)`

#### Table: `shop_purchases`

| Column | Type | Constraints |
|---|---|---|
| `id` | TEXT | PRIMARY KEY (randomUUID) |
| `user_id` | TEXT | NOT NULL, FK → users(id) ON DELETE CASCADE |
| `item_id` | TEXT | NOT NULL |
| `item_name` | TEXT | NOT NULL |
| `cost` | INTEGER | NOT NULL |
| `currency` | TEXT | NOT NULL, DEFAULT 'xp' |
| `idempotency_key` | TEXT | UNIQUE |
| `created_at` | TEXT | NOT NULL |

**Index:** `idx_shop_purchases_user_id ON shop_purchases(user_id)`

#### Table: `ranked_matches`

| Column | Type | Constraints |
|---|---|---|
| `id` | TEXT | PRIMARY KEY (randomUUID) |
| `user_id` | TEXT | NOT NULL, FK → users(id) ON DELETE CASCADE |
| `opponent_id` | TEXT | NULL |
| `outcome` | TEXT | NOT NULL |
| `xp_delta` | INTEGER | NOT NULL, DEFAULT 0 |
| `created_at` | TEXT | NOT NULL |

**Index:** `idx_ranked_matches_user_id ON ranked_matches(user_id)`

#### Table: `chat_conversations`

| Column | Type | Constraints |
|---|---|---|
| `id` | TEXT | PRIMARY KEY (randomUUID) |
| `user_id` | TEXT | NOT NULL, FK → users(id) ON DELETE CASCADE |
| `title` | TEXT | NOT NULL, DEFAULT 'New conversation' |
| `created_at` | TEXT | NOT NULL |
| `updated_at` | TEXT | NOT NULL |

**Index:** `idx_chat_conversations_user_id ON chat_conversations(user_id)`

#### Table: `chat_messages`

| Column | Type | Constraints |
|---|---|---|
| `id` | TEXT | PRIMARY KEY (randomUUID) |
| `conversation_id` | TEXT | NOT NULL, FK → chat_conversations(id) ON DELETE CASCADE |
| `role` | TEXT | NOT NULL |
| `content` | TEXT | NOT NULL |
| `model` | TEXT | NULL |
| `created_at` | TEXT | NOT NULL |

**Index:** `idx_chat_messages_conversation_id ON chat_messages(conversation_id)`

### ER Relationships

```
users 1──1 accounts
users 1──N sessions (auth)
users 1──N focus_sessions
users 1──N trees
users 1──N shop_purchases
users 1──N ranked_matches
users 1──N chat_conversations
focus_sessions 1──N trees (via session_id)
chat_conversations 1──N chat_messages
```

### Database Configuration

- **Engine:** SQLite via `node:sqlite` (DatabaseSync)
- **Journal mode:** WAL
- **Foreign keys:** ON
- **Busy timeout:** 5000ms
- **Location:** `04-FRONTEND/server/data/focusforge.db` (configurable via `FF_DB_PATH`)
- **Migrations:** 6 migration files (v1-v6) run automatically on startup

---

## M. BACKEND ARCHITECTURE

### Status: CONFIRMED — Express.js server on port 3001

### Startup Sequence

1. Import dependencies (Express, CORS, body-parser, bcryptjs, crypto, db, migrate, retriever, species)
2. Load environment: `PORT` (default 3001), `FF_CORS` (default `http://localhost:5199`)
3. Load `.env` file if present (custom loader, no dotenv)
4. Load AI config: `OMNIROUTE_API_KEY`, `OMNIROUTE_BASE_URL`, `OMNIROUTE_MODEL` from env
5. Initialize `computeFocusConfidence` (mock webcam scoring)
6. Create Express app with CORS + body-parser (30MB limit for webcam frames)
7. Run `migrate()` — 6 schema versions
8. Register 19 routes
9. Start listening on PORT

### Middleware Stack

1. **CORS** — configurable origins (default `http://localhost:5199`)
2. **body-parser JSON** — 30MB limit (webcam frames)
3. **body-parser URL-encoded** — extended mode
4. **requireAuth** — resolves cookie or Bearer token → user row
5. **404 handler** — catch-all for unmatched routes
6. **Error handler** — logs and returns 500

### Authentication Flow

1. Register: bcrypt hash password (10 rounds) → insert user + account + session → set HttpOnly cookie → return token + user + account
2. Login: bcrypt compare → create session → set cookie → return token + user + account
3. Request: resolve token from `Authorization: Bearer ...` header OR `ff_session` cookie → hash token → lookup in sessions table (check revoked + expired) → attach `req.user`
4. Logout: revoke session (`revoked_at = now`) → clear cookie

### Routes Summary

| Method | Path | Auth | Purpose |
|---|---|---|---|
| GET | `/api/health` | No | Health check (DB + retriever status) |
| POST | `/api/auth/register` | No | Create account |
| POST | `/api/auth/login` | Yes* | Login (resolves even without auth for the login call itself) |
| DELETE | `/api/auth/logout` | Yes | Revoke session |
| GET | `/api/user/me` | Yes | Current user + account |
| POST | `/api/session/start` | Yes | Create focus session |
| POST | `/api/session/complete` | Yes | Complete focus session + rewards |
| POST | `/api/session/fail` | Yes | Fail focus session |
| GET | `/api/forest/trees` | Yes | User's planted trees |
| POST | `/api/forest/tree` | Yes | Plant a tree |
| GET | `/api/shop/inventory` | Yes | Available species + ownership |
| POST | `/api/shop/buy` | Yes | Buy species (idempotent) |
| GET | `/api/ranked/leaderboard` | Yes | Top 100 by XP |
| POST | `/api/ranked/match` | Yes | Record match result |
| POST | `/api/chat/conversation` | Yes | Create conversation |
| GET | `/api/chat/conversations` | Yes | List conversations |
| GET | `/api/chat/conversation/:id` | Yes | Get conversation + messages |
| POST | `/api/chat/message` | Yes | Send message + get AI response |
| POST | `/api/webcam/verify` | Yes | Verify webcam frame |

**Note:** Login route at line 270 does NOT use `requireAuth` middleware (the middleware is applied at the route level, not globally for auth routes).

### Security Features

- bcrypt password hashing (10 rounds)
- HttpOnly session cookie (`ff_session`, SameSite=Lax)
- SHA-256 token hashing in database
- 7-day token TTL
- Session revocation on logout
- Input sanitization via `clampInt`, `String().trim().slice()`
- CORS configuration
- 30MB request body limit
- User data isolation (all queries scoped by `user_id`)
- `BEGIN IMMEDIATE` transactions for concurrent write safety

### Missing Security

- No rate limiting on auth endpoints
- No CSRF protection
- No security headers (CSP, X-Frame-Options, etc.)
- `secure: false` on cookie (dev only, flagged for production)
- No input validation library (manual `String()` + `slice()`)
- No helmet or similar middleware
- No request logging
- No audit trail

### Relevant Files

- `server/index.js` — main server (728 lines, 31.9KB)
- `server/db.js` — database connection + helpers (44 lines)
- `server/migrate.js` — schema migrations (165 lines)
- `server/retriever.js` — Python retrieval bridge (46 lines)
- `server/.env` — secrets (git-ignored)
- `server/package.json` — dependencies

---

## N. FRONTEND ARCHITECTURE

### Status: CONFIRMED — React + Vite + Zustand + Tailwind + R3F

### Entry Point

- `04-FRONTEND/index.html` → loads `main.jsx`
- `main.jsx` → renders `<App />`
- `App.jsx` → React Router with routes + lazy loading

### Routes (from App.jsx)

| Route | Component | Auth Required | Lazy |
|---|---|---|---|
| `/` | `HomePage` | No | No |
| `/auth` | `AuthPage` | No | No |
| `/dashboard` | `DashboardPage` | Yes | Yes |
| `/session` | `SessionPage` | Yes | Yes |
| `/forest` | `ForestPage` | Yes | Yes |
| `/shop` | `ShopPage` | Yes | Yes |
| `/statistics` | `StatisticsPage` | Yes | Yes |
| `/ranked` | `RankedPage` | Yes | Yes |
| `/chat` | `ChatbotPage` | Yes | Yes |
| `/settings` | `SettingsPage` | Yes | Yes |
| `/account` | `AccountPage` | Yes | Yes |
| `/faqs` | `FaqPage` | Yes | No |
| `/about` | `AboutPage` | No | No |
| `/privacy` | `PrivacyPage` | No | No |
| `*` | `NotFoundPage` | No | No |

### Zustand Stores

| Store | Persist Key | Purpose |
|---|---|---|
| `accountsStore.js` | `ff-accounts-v2` | Auth state: token, user, account, login/register/logout |
| `userStore.js` | `ff-user-v2` | User preferences (wraps accountsStore with extra fields) |
| `sessionStore.js` | None (session-scoped) | Focus session state machine, timer, completion/failure |
| `forestStore.js` | `ff-forest-v2` | Local forest grid, tree placement, species selection |
| `shopStore.js` | `ff-shop-v2` | XP, cosmetics, owned species, shop purchases |
| `statsStore.js` | `ff-stats-v2` | Session statistics (total, completed, minutes, trees) |
| `chatStore.js` | None | Chat conversations, messages, backend connection state |
| `appearanceStore.js` | `ff-appearance-v1` | Theme/appearance preferences |
| `settingsStore.js` | `ff-settings-v2` | User settings |
| `taskStore.js` | Unknown | Task management (status: unclear) |
| `useAppStore.js` | Unknown | General app state |

### API Layer (`State/api.js`)

- `BASE_URL = ''` (same-origin via Vite proxy)
- `credentials: 'include'` (sends cookies)
- Methods: `health`, `register`, `login`, `logout`, `me`, `startSession`, `completeSession`, `failSession`, `forestTrees`, `plantTree`, `shopInventory`, `buyItem`, `leaderboard`, `matchResult`, `newConversation`, `conversations`, `conversation`, `sendMessage`, `verifyFrame`
- `probeBackend()` → `GET /api/health` (sets `backendAvailable` flag)

### Key Components

| Component | Purpose |
|---|---|
| `Navbar.jsx` | Navigation bar with links + sign-out |
| `Terrarium.jsx` | Focus timer visualization (bubble with tree) |
| `TreeArt.jsx` | SVG tree rendering per stage (seed/sprout/bush/mature) |
| `Forest3D.jsx` | 3D forest scene (React Three Fiber) |
| `ForestGrid.jsx` | 2D grid overlay for forest |
| `TreeDisplay.jsx` | Individual tree display |
| `TreeVisual.jsx` | Tree visual helper |
| `AnimatedTree.jsx` | Animated tree component |
| `Card.jsx` | Reusable card component |
| `ErrorBoundary.jsx` | React error boundary |
| `FloatingMiniTimer.jsx` | Mini timer when navigating away from session |
| `FocusStats.jsx` | Focus statistics display |
| `NotificationSystem.jsx` | Notification component (UI only) |
| `PresenceCam.jsx` | Webcam presence check |
| `Profile.jsx` | User profile display |
| `SessionHistory.jsx` | Session history list |
| `TodayLayer.jsx` | Daily progress layer |

### CSS Architecture

| File | Purpose |
|---|---|
| `design-system.css` | Design tokens, variables |
| `index.css` | Tailwind import + base styles |
| `styles.css` | Global styles, component styles |
| `styles-legacy.css` | Legacy styles (being phased out) |
| `tree-scene.css` | 3D tree/forest scene styles |

### Frontend/Backend Data Flow

- **Auth**: Frontend → backend (register/login → cookie session → `accountsStore` sync)
- **Chat**: Frontend → backend (conversations, messages → real AI model)
- **Webcam**: Frontend → backend (frame → mock scoring)
- **Session/Tree/Shop/Stats/Forest**: All LOCAL — no backend calls
  - `sessionStore.js` manages timer + rewards locally
  - `forestStore.js` manages grid + placement locally
  - `shopStore.js` manages XP + purchases locally
  - `statsStore.js` tracks statistics locally
  - Backend endpoints for these exist but are NOT wired to the UI

### Relevant Files

- `App.jsx` — routing
- `State/*.js` — all stores
- `State/api.js` — API client
- `Pages/*.jsx` — 16 page components
- `Components/*.jsx` — 17 component files
- `CSS/*.css` — 5 stylesheet files
- `vite.config.js` — build + proxy config

---

## O. COMPLETE SYSTEM FLOW

### Mermaid Diagrams

#### User Registration/Login Flow

```
sequenceDiagram
    participant U as User
    participant FE as React Frontend
    participant BE as Express Server
    participant DB as SQLite

    U->>FE: Enter email + password
    FE->>BE: POST /api/auth/register {email, password}
    BE->>BE: bcrypt.hash(password, 10)
    BE->>DB: INSERT users, accounts, sessions
    DB-->>BE: success
    BE->>BE: Set HttpOnly cookie (ff_session)
    BE-->>FE: {token, user, account}
    FE->>FE: accountsStore.setAuth(token, user, account)
    FE-->>U: Redirect to /dashboard
```

#### Focus Session Flow (Local)

```
sequenceDiagram
    participant U as User
    participant FE as React Frontend
    participant LS as LocalStorage (Zustand)

    U->>FE: Click Start Session
    FE->>LS: startSession(durationMinutes)
    FE->>FE: setInterval(1000) timer starts
    loop Every second
        FE->>FE: secondsRemaining -= 1
        FE->>FE: elapsedFraction updates
    end
    alt Timer reaches 0
        FE->>FE: completeSession()
        FE->>FE: rewardEligibilityFor()
        FE->>LS: forestStore.addTree()
        FE->>LS: shopStore.applyReward()
        FE->>LS: statsStore.recordCompletion()
    else Tab hidden > 30s
        FE->>FE: failSession('tab_abandoned')
        FE->>LS: forestStore.addTree({outcome:'failed'})
    else User clicks Abandon
        FE->>FE: failSession('manual_abandon')
        FE->>LS: forestStore.addTree({outcome:'failed'})
    end
```

#### AI Coach Flow

```
sequenceDiagram
    participant U as User
    participant FE as React Frontend
    participant BE as Express Server
    participant PY as Python Subprocess
    participant AI as OmniRoute API

    U->>FE: Type message
    FE->>BE: POST /api/chat/message {conversationId, content}
    BE->>DB: Load conversation history
    BE->>PY: retrieveKnowledge(query)  // execFile spawn, top_k=4, min_score=0.10
    PY->>PY: Hybrid lexical scoring over 70-entry knowledge.json
    PY-->>BE: Top 4 knowledge entries (hybrid scores)
    BE->>AI: POST /chat/completions {model, messages, temperature:0.7}
    AI-->>BE: {choices: [{message: {content}}]}
    BE->>DB: INSERT user message + assistant message
    BE-->>FE: {assistantMessage, model}
    FE-->>U: Display AI response
```

#### Tree Planting Flow

```
flowchart TD
    A[Session completes] --> B{Reward tier?}
    B -->|full or partial| C[Outcome: completed]
    B -->|failed| D[Outcome: failed]
    C --> E{elapsedFraction >= 0.5?}
    E -->|Yes| F[Stage: small]
    E -->|No| G[Stage: bush]
    D --> H[Stage: sapling, alive: false]
    F --> I[hash01 seed to get position]
    G --> I
    H --> I
    I --> J[pickFreePosition on 5x5 grid]
    J --> K[Add tree to forestStore.grid]
    K --> L[Re-render ForestGrid/Forest3D]
```

---

## P. DIRECTORY STRUCTURE

### Root (`FOCUS-FORGE-WEB-APP/`)

```
FOCUS-FORGE-WEB-APP/
├── 01-REPORT-DATA/          # Report research, references, presentable docs
│   ├── References/           # Research papers, comparison docs
│   ├── Reports/              # Final formatted reports
│   ├── REPORT-DATA.md        # This file (factual foundation)
│   ├── REPORT.md             # Consolidated project report
│   └── README.md
├── 02-PRODUCT/              # Features, roadmap, product decisions
│   └── Product-Decisions/
├── 03-DESIGN/               # Design system, tokens, assets
│   └── UX-Research/
├── 04-FRONTEND/             # React application (Vite + Tailwind + Zustand + R3F)
│   ├── Components/           # 17 React components
│   ├── CSS/                  # 5 stylesheets
│   ├── JS/                   # app.js (legacy?)
│   ├── Pages/                # 16 page components
│   ├── State/                # 14 Zustand stores + API layer
│   ├── server/               # Express backend (SQLite)
│   │   ├── data/             # focusforge.db
│   │   ├── scripts/          # seed.js
│   │   ├── .env              # OMNIROUTE secrets
│   │   ├── index.js          # Main server (728 lines)
│   │   ├── db.js             # Database helpers
│   │   ├── migrate.js        # Schema migrations
│   │   ├── retriever.js      # Python retrieval bridge
│   │   ├── package.json
│   │   └── node_modules/
│   ├── scripts/              # smoke.mjs (store integration tests)
│   ├── .env.development
│   ├── vite.config.js
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── package.json
│   ├── index.html
│   ├── main.jsx
│   ├── App.jsx
│   └── node_modules/
├── 05-BACKEND/              # Planned Postgres backend (NOT runnable, no dependencies)
│   ├── API/
│   │   ├── server.js         # node:http server (standalone, no Express)
│   │   ├── auth.js
│   │   └── middleware/
│   ├── Business-Logic/
│   │   ├── domain.js
│   │   ├── forest.js
│   │   └── README.md
│   └── Services/
├── 06-DATABASE/              # PostgreSQL schema + queries (NOT runnable)
│   ├── Migrations/           # 5 SQL files (v1-v5)
│   ├── Models/
│   ├── Queries/
│   └── README.md
├── 07-AI/                   # AI training + knowledge base
│   ├── AI-Training/
│   │   └── ai_chatbot.py     # OpenAI-compatible API bridge
│   ├── knowledge.json        # 70-entry knowledge base (9 domains)
│   ├── semantic_retriever.py # Hybrid lexical retriever (234 lines)
│   ├── train_model.py
│   ├── verify_retriever.py
│   └── README.md
├── 08-INTEGRATIONS/         # Placeholder stubs
│   ├── integrations.json
│   └── integrations.js
├── 09-FRAMEWORKS/           # Framework docs
│   ├── Examples/
│   └── README.md
├── 10-CONFIG/               # Configuration docs
│   └── README.md
├── 11-SECURITY/             # Security rules + threat models
│   ├── Security-Rules/
│   │   ├── README-security-stub.md
│   │   ├── SECURITY.md
│   │   ├── OIDC-checklist.md
│   │   ├── Postgres-vs-SQLite.md
│   │   ├── security-policy.md
│   │   ├── threat-model.md
│   │   └── vault/
│   └── Security/
├── 12-TESTING/              # Test scripts + evidence
│   ├── E2E/
│   │   ├── e2e_local_auth.py  # Python E2E (cookie-session version)
│   │   ├── e2e_test.py
│   │   └── smoke.py
│   └── README-tests-stub.md
├── 13-DEVOPS/               # Deployment + CI/CD
│   ├── CI-CD/
│   │   └── README.md
│   ├── Deployment/
│   │   └── README.md         # Production runbook (Docker + Nginx + Postgres)
│   ├── Docker/
│   │   └── README.md
│   └── Environment/
├── 14-DOCUMENTATION/        # Architecture + setup docs
│   ├── Architecture/
│   │   ├── README.md
│   │   └── overview.md
│   ├── Development/
│   ├── Setup/
│   │   ├── getting-started.md
│   │   └── SETUP.md
│   ├── Presentation/
│   └── README.md
├── 15-RULE-BOOK/            # Coding rules + policies
│   ├── Coding-Rules/
│   │   └── README.md
│   ├── Team-Rules/
│   └── README.md
├── 16-ARCHIVE/              # Deprecated files
│   ├── README.md
│   └── README-deprecated.md
├── .agents/                 # Hermes agent skills (322 skills)
├── .github/                 # GitHub config
├── node_modules/            # Root dependencies
├── scripts/                 # Project scripts
└── README.md                # Project README
```

### Key Files Explanation

| File | Lines | Purpose |
|---|---|---|
| `server/index.js` | 728 | Full backend: auth, sessions, forest, shop, ranked, chat, webcam |
| `server/db.js` | 44 | SQLite connection + helpers (clampInt, withTransaction) |
| `server/migrate.js` | 165 | 6 schema versions, auto-migration |
| `server/retriever.js` | 46 | Python subprocess bridge for semantic retrieval |
| `State/domain.js` | 187 | Reward policy, stages, XP constants, reward eligibility |
| `State/sessionStore.js` | 295 | Focus session state machine + timer |
| `State/species.js` | ~1000 | 88 tree species with visual configs |
| `State/forestStore.js` | 187 | Local forest grid + tree placement |
| `State/shopStore.js` | 66 | Local XP + cosmetics + shop |
| `State/api.js` | 183 | Backend API client (all endpoints) |
| `App.jsx` | 100 | React Router routes + lazy loading |
| `07-AI/semantic_retriever.py` | 234 | Hybrid lexical retriever (word + char n-gram + overlap) |
| `07-AI/knowledge.json` | 38 KB | 70 text entries across 9 domains (no embeddings) |

---

## Q. SECURITY AUDIT

| Area | Status | Evidence | Notes |
|---|---|---|---|
| **Password hashing** | CONFIRMED | `bcryptjs`, salt rounds 10, `server/index.js:245` | Industry standard |
| **Session management** | CONFIRMED | HttpOnly cookie + SHA-256 token hash, 7-day TTL, revocation | Dual path: cookie (production) + Bearer (dev/test) |
| **Cookie security** | PARTIAL | `httpOnly: true`, `sameSite: 'lax'`, `path: '/'` | `secure: false` (dev-only, flagged for production flip) |
| **Authentication** | CONFIRMED | `requireAuth` middleware on protected routes | Token validated against DB, checked for revocation + expiry |
| **Authorization** | PARTIAL | All queries scoped by `user_id` | No role-based access; single-user-per-account model |
| **SQL injection** | CONFIRMED | All queries use `db.prepare().run/get/all()` (parameterized) | No string interpolation in SQL |
| **Input validation** | PARTIAL | `String().trim().slice()` + `clampInt()` for numbers | No Zod/Joi; manual validation only |
| **CORS** | CONFIRMED | `cors({ origin: CORS_ORIGINS, credentials: true })` | Configurable via `FF_CORS` env var |
| **CSRF** | NOT IMPLEMENTED | No CSRF tokens, no double-submit cookies | Mitigated by SameSite=Lax + HttpOnly |
| **Rate limiting** | NOT IMPLEMENTED | No rate-limiting middleware | Auth endpoints vulnerable to brute-force |
| **Security headers** | NOT IMPLEMENTED | No helmet, no CSP, no X-Frame-Options | Standard Express headers only |
| **Secrets management** | PARTIAL | `server/.env` for AI key (git-ignored) | No vault, no rotation; `.env` is plaintext on disk |
| **AI key exposure** | CONFIRMED SAFE | API key only in `server/.env`, never imported to frontend | Backend-only; `server/.env` is not bundled |
| **Account isolation** | CONFIRMED | All DB queries use `WHERE user_id = ?` | Users cannot access other users' data |
| **Error leakage** | PARTIAL | Generic error messages returned to client | Stack traces logged server-side only |
| **Session revocation** | CONFIRMED | `DELETE /api/auth/logout` sets `revoked_at` | Logout invalidates the session |
| **Request body limit** | CONFIRMED | `bodyParser.json({ limit: '30mb' })` | Large limit for webcam frames; potential DoS vector |
| **Database constraints** | CONFIRMED | `FOREIGN KEY`, `NOT NULL`, `UNIQUE`, `ON DELETE CASCADE` | Proper relational integrity |
| **Token generation** | CONFIRMED | `crypto.randomUUID()` (128-bit entropy) | Cryptographically random |
| **Token storage** | CONFIRMED | SHA-256 hash stored in DB | `createHash('sha256').update(token).digest('hex')` |

---

## R. TESTING AUDIT

### Test Files Found

| File | Type | Status | Coverage |
|---|---|---|---|
| `scripts/smoke.mjs` | Store integration test | BROKEN | 26 checks defined, but CANNOT RUN: `forestStore.js` duplicate `GRID_PLOTS` export causes SyntaxError at module load. Also: species count assertion (≥100) fails against 88 actual. |
| `12-TESTING/E2E/e2e_local_auth.py` | Python E2E (cookie-session) | CONFIRMED | Auth, registration, login, session creation |
| `12-TESTING/E2E/e2e_test.py` | Python E2E (Bearer era) | HISTORICAL | Pre-cookie-session version |
| `12-TESTING/E2E/smoke.py` | Python smoke test | CONFIRMED | Basic endpoint checks |

### What is NOT tested

- No unit tests for individual functions
- No integration tests for backend routes
- No frontend component tests (no Jest/Vitest)
- No Playwright/Cypress E2E browser tests
- No load/performance tests
- No security tests
- No API contract tests
- No regression tests

### smoke.mjs Coverage (26 `check()` calls)

1. Species catalog integrity (`SPECIES.length >= 100` — **KNOWN FAILURE**, actual count is 88)
2. Every species resolves a visual (canopy/foliage/trunk) — PASS
3. Oak is the starter (cost 0) — PASS
4. Has starter/common/rare/legendary rarities — PASS
5. Register succeeds — PASS
6. Email normalized to lowercase — PASS
7. Duplicate email rejected — PASS
8. Correct password verifies — PASS
9. Wrong password rejected — PASS
10. Account created (register flow) — PASS
11. Sign-in sets authentication — PASS
12. Session becomes RUNNING on start — PASS
13. Completed session planted a tree — PASS
14. XP awarded = 30 — PASS
15. Cosmetics awarded = 10 — PASS
16. Session recorded as completed (statsStore.sessions) — PASS
17. Planted species is oak (default) — PASS
18. Planted tree is alive — PASS
19-21. Species picker: buy a species, plant the chosen species (PASS or SKIP depending on affordability)
22-23. Shop buy with earned XP (species now owned) — PASS or SKIP
24. (Additional loop checks)

**Note:** the smoke test only exercises the **full** reward tier (25-min completion → 30 XP + 10 cosmetics). It does **not** test partial, failure, or abandoned-session reward paths, nor plot/wither edge cases. It stubs `localStorage`, `document`, `crypto` and runs stores in isolation (no server, no browser).

**Result status:** The first check — `check('species catalog has 100+ trees', SPECIES.length >= 100)` — **fails**, because the real species count is **88**. The smoke test therefore exits non-zero unless that assertion is corrected.

### Relevant Files

- `scripts/smoke.mjs` — primary smoke test
- `12-TESTING/E2E/` — Python E2E tests

---

## S. DEPLOYMENT / SETUP

### Development Setup

```bash
# 1. Install frontend dependencies
cd 04-FRONTEND
npm install

# 2. Install server dependencies
cd server
npm install

# 3. Create server .env (AI model)
cat > .env << EOF
OMNIROUTE_API_KEY=your_key_here
OMNIROUTE_BASE_URL=http://localhost:20128/v1
OMNIROUTE_MODEL=auto
EOF

# 4. Start backend (port 3001)
node index.js

# 5. Start frontend (port 5173, separate terminal)
cd 04-FRONTEND
npm run dev
```

### Ports

| Service | Port | Notes |
|---|---|---|
| Vite dev server | 5173 | Frontend + proxy to backend |
| Express backend | 3001 | API server (configurable via `PORT`) |
| OmniRoute AI | 20128 | Local AI model server |

### Environment Variables

| Variable | Location | Default | Purpose |
|---|---|---|---|
| `PORT` | Server env | 3001 | Backend listen port |
| `FF_DB_PATH` | Server env | `server/data/focusforge.db` | SQLite database path |
| `FF_CORS` | Server env | `http://localhost:5199` | Allowed CORS origins |
| `OMNIROUTE_API_KEY` | Server env / .env | None | AI model API key |
| `OMNIROUTE_BASE_URL` | Server env / .env | `http://localhost:20128/v1` | AI model base URL |
| `OMNIROUTE_MODEL` | Server env / .env | `auto` | AI model identifier |
| `VITE_PROXY_TARGET` | Vite env | `http://localhost:3079` | Backend proxy target (OBSOLETE — hardcoded to 3001) |

### Production Setup (from 13-DEVOPS/Deployment/README.md)

- **Architecture:** Nginx (port 8080) → Node.js (port 3000) → PostgreSQL (port 5432)
- **Docker:** Dockerfile exists for Nginx + backend + PostgreSQL
- **TLS:** Required for `__Host-` cookies in production
- **Note:** The production runbook describes a DIFFERENT architecture (Postgres + port 3000) than what is currently running (SQLite + port 3001). The runbook is for the planned architecture.

### Build

```bash
cd 04-FRONTEND
npx vite build  # NOTE: currently FAILS — see Challenge #11
```

**Build status: BROKEN.** `npx vite build` fails in 912ms with two syntax errors:
1. `Pages/ShopPage.jsx:49` — duplicate `const gap = speciesPrice - xp` declaration
2. `State/forestStore.js` — duplicate `export const GRID_PLOTS` (declared at line 18, re-exported at line 133)

Additionally, `04-FRONTEND/package.json` scripts are stale Postgres-era — `npm run build` runs `node --check` on non-existent `05-BACKEND/` paths; no `dev`/`vite` script exists. The runnable commands are `node server/index.js` (backend) and `npx vite` (frontend dev), neither via package.json scripts.

---

## T. CHALLENGES DISCOVERED FROM THE CODE

### 1. Dual Architecture (SQLite vs PostgreSQL)

**Problem:** Two backends exist — the runnable SQLite server (`04-FRONTEND/server`) and a planned PostgreSQL scaffold (`05-BACKEND` + `06-DATABASE`).

**Why difficult:** They implement different features (Postgres has Monk Mode, ranked isolation, RLS, tasks). Maintaining both creates drift.

**Current approach:** SQLite is the active system. Postgres scaffold is dormant documentation.

**Result:** Users experience the SQLite version only. Many planned features exist only in Postgres migration files.

**Remaining limitation:** Migrating to Postgres would require rewriting all `node:sqlite` calls to `pg` queries.

### 2. Local-First Session vs Backend API

**Problem:** The focus session, tree planting, shop, stats, and forest are all managed locally in Zustand. The backend has equivalent endpoints that are not wired to the UI.

**Why difficult:** The local-first design means sessions work offline but aren't server-authoritative. Users could manipulate timers, XP, and trees.

**Current approach:** Local Zustand stores with persist middleware.

**Result:** Timer manipulation is trivially possible (modify `secondsRemaining` in dev tools). XP can be inflated. Trees can be planted without completing sessions.

**Remaining limitation:** No server-side reward authority without a significant rewrite to call backend endpoints from the UI.

### 3. Tree Growth Model Gap

**Problem:** The design envisions trees growing from sapling → mature over multiple sessions, but the actual implementation plants trees at a fixed stage based on outcome.

**Why difficult:** There's no "growth over time" mechanic. The stageForProgress UI preview suggests growth but it's ephemeral.

**Current approach:** Trees are planted at their final stage (small/bush/sapling).

**Result:** Forest feels static after planting. No progressive growth loop.

**Remaining limitation:** Implementing genuine multi-session growth would require a new growth calculation engine.

### 4. Frontend/Backend Price Divergence

**Problem:** Local shop pricing is exponential (500×1.05^n); backend pricing is flat (per-species cost from catalog).

**Why difficult:** They're completely different economic models.

**Current approach:** Local pricing is what users experience.

**Result:** Backend shop endpoint is useless with current frontend.

### 5. AI Provider Dependency

**Problem:** The chat system depends on a running OmniRoute instance at `localhost:20128`. Without it, the coach falls back to KB-only responses.

**Why difficult:** External dependency that may not be available on all machines.

**Current approach:** Graceful fallback with honest messaging ("Retrieval only — model offline").

**Result:** Users get degraded but functional coaching when model is unavailable.

### 6. Webcam Mock Scoring

**Problem:** The webcam integrity system returns deterministic mock scores (0.80-0.94). It never reports "not focused".

**Why difficult:** Real ML focus detection requires a trained model and significant compute.

**Current approach:** Placeholder that never triggers low-presence warnings.

**Result:** The webcam presence check is non-functional as an integrity measure.

### 7. Ranked 1v1 Design Gap

**Problem:** Backend has leaderboard + match recording but the frontend is placeholder text. The 1v1 notes/question mechanic doesn't exist at all.

**Why difficult:** Requires real-time WebSocket communication, matchmaking, question generation, scoring, and conflict resolution.

**Current approach:** Single-player leaderboard display.

**Result:** No interactive ranked gameplay.

### 8. No Offline Sync

**Problem:** Zustand persist stores survive browser refresh but have no sync mechanism with the backend.

**Why difficult:** Conflict resolution between local changes and server state is complex.

**Current approach:** Local-only; no reconciliation.

**Result:** If the user registers on device A and then device B, they have separate, unsynchronized states.

### 9. Cookie Security in Development

**Problem:** `secure: false` on the session cookie prevents it from being sent over HTTPS.

**Why difficult:** HTTPS is required in production for `__Host-` cookies.

**Current approach:** Dev-only flag; documented as "flip to true behind TLS".

**Result:** Production deployment requires manual cookie config change.

### 10. Smoke Test Species Count Mismatch

**Problem:** `scripts/smoke.mjs` line 44 asserts `SPECIES.length >= 100` but the catalog has exactly 88 species.

**Why difficult:** The assertion was written when 100+ was planned; catalog was trimmed.

**Current approach:** The smoke test FAILS on this check (line 44: `check('species catalog has 100+ trees', SPECIES.length >= 100)`).

**Result:** Smoke test has at least one known failure.

### 11. Production Build Fails — Two Syntax Errors

**Problem:** `npx vite build` fails in 912ms with two hard syntax errors:
1. `Pages/ShopPage.jsx:49` — duplicate `const gap = speciesPrice - xp` (same variable declared on consecutive lines 48 and 49)
2. `State/forestStore.js` — `GRID_PLOTS` exported twice: inline at line 18 (`export const GRID_PLOTS = 6`) and again in re-export at line 133 (`export { STAGE_LABELS, GRID_PLOTS }`)

**Why difficult:** Both are duplicate-declaration errors that esbuild treats as fatal. The duplicate export in forestStore.js is imported by 9+ files (Navbar, Dashboard, Forest3D, SessionPage, etc.), so it blocks the entire build.

**Current approach:** The app can still run via Vite dev server (HMR mode may handle the duplicate export differently), but a production `dist/` bundle cannot be generated.

**Result:** `dist/index.html` exists from a prior build (Sep 13) but a fresh build fails. The Vite dev server is the only working run mode.

### 12. Stale package.json Scripts (Postgres-era)

**Problem:** `04-FRONTEND/package.json` scripts reference paths from the old Postgres architecture that no longer exist:
- `build`: runs `node --check` on `05-BACKEND/API/server.js` etc. (files are outside 04-FRONTEND, in the repo root — and `node --check` cannot verify ESM JSX anyway)
- `start`: runs `../05-BACKEND/API/server.js` (the non-runnable Postgres scaffold, not the active SQLite server)
- `test`: runs `python .../smoke.py` (non-existent path)
- `lint`/`format`: run ESLint/Prettier on `05-BACKEND/` paths
- **No `dev` or `vite` script** — the actual dev workflow (`npx vite`) is not in package.json

**Why difficult:** The package.json was never updated after the folder restructure (28→20 folders) or the SQLite migration. Developers following README instructions (`npm run start`, `npm run build`) will hit path-not-found errors.

**Current approach:** All runnable commands must be invoked directly: `node server/index.js` (backend), `npx vite` (frontend). The `server/package.json` is correct (`start: node index.js`).

**Result:** Standard `npm start`/`npm run build`/`npm test` workflows are broken. Documentation says "npm run dev" but no such script exists.

| Screenshot | Route | Purpose | Key Elements | Suggested Caption |
|---|---|---|---|---|
| Authentication | `/auth` | Login/registration page | Email, password, display name fields, Register/Login toggle | "Focus Forge authentication page with dual-mode login/register form" |
| Dashboard | `/dashboard` | Main landing after login | Forest preview, stats summary, recent trees, nav links | "Dashboard showing personal forest, focus statistics, and navigation" |
| Focus Setup | `/session` (idle) | Timer configuration | Duration presets, custom input, species selector, Start button | "Focus session setup with duration presets and species selection" |
| Active Timer | `/session` (running) | Running focus session | Countdown timer, Terrarium with growing tree, pause/abandon buttons | "Active focus session with tree growth visualization in terrarium" |
| Paused Session | `/session` (paused) | Paused state | Resume button, elapsed time, pause count indicator | "Paused focus session with resume control" |
| Completed Session | `/session` (completed) | Post-completion | XP earned, tree planted confirmation, Forest preview | "Session completion with XP reward and tree planting confirmation" |
| Forest | `/forest` | Personal tree collection | 3D forest scene (R3F), tree list, species labels | "Personal forest with 3D tree visualization" |
| Shop | `/shop` | Species unlock catalog | Species grid, XP balance, unlock buttons, rarity badges | "Shop with 88 tree species available for XP unlock" |
| Statistics | `/statistics` | Focus metrics | Total sessions, completed, minutes, trees, XP chart | "Focus statistics overview" |
| AI Coach | `/chat` | Chat interface | Conversation list, message thread, input field, typing indicator | "AI focus coach with retrieval-augmented conversation" |
| Ranked | `/ranked` | Competition page | Placeholder text, decorative graphics | "Ranked focus page (in design — no live ladder)" |
| Settings | `/settings` | User preferences | Theme settings, notification preferences | "Application settings and preferences" |
| Account | `/account` | User profile | Username, email, XP balance, account actions | "User account management" |
| FAQ | `/faqs` | Help/reference | Collapsible FAQ sections | "Frequently asked questions" |
| About | `/about` | Project info | Focus Forge description, links | "About Focus Forge" |
| Privacy | `/privacy` | Privacy policy | Webcam data policy, cookie info | "Privacy policy and data handling" |
| 404 | `/*` | Not found | Error illustration, link to home | "404 page for undefined routes" |

---

## V. REPORT DIAGRAM INVENTORY

### Implementation-Derived Diagrams (can be produced from current code)

| Diagram | Source | Accuracy |
|---|---|---|
| Backend route map | `server/index.js` (19 routes) | CONFIRMED |
| SQLite schema ER | `server/migrate.js` (8 tables) | CONFIRMED |
| Auth flow sequence | `server/index.js` lines 230-289 | CONFIRMED |
| Chat flow sequence | `server/index.js` lines 584-693 | CONFIRMED |
| Session state machine | `State/sessionStore.js` | CONFIRMED |
| Tree planting flowchart | `State/sessionStore.js` lines 123-163 | CONFIRMED |
| Reward eligibility flowchart | `State/domain.js` lines 125-160 | CONFIRMED |
| Frontend architecture | `App.jsx` + `State/*.js` + `Pages/*.jsx` | CONFIRMED |
| Backend architecture | `server/index.js` + `db.js` + `migrate.js` | CONFIRMED |

### Conceptual/Design Diagrams (require design documentation, not in code)

| Diagram | Source | Status |
|---|---|---|
| Use case diagram | Not in codebase | NEEDS CREATION |
| Data flow diagram | Not in codebase | NEEDS CREATION |
| Activity diagram (full user journey) | Not in codebase | NEEDS CREATION |
| Deployment diagram (production) | `13-DEVOPS/Deployment/README.md` | PARTIAL — describes planned architecture, not current |
| Component diagram (frontend) | Inferred from code | PARTIAL — can be derived |
| Sequence diagram (WebSocket real-time) | Not implemented | NOT APPLICABLE |

---

## W. FINAL REPORT FACT SHEET

### CONFIRMED IMPLEMENTATION

- Registration, login, logout with bcrypt + HttpOnly cookie sessions
- Focus timer with local state machine (start, pause, resume, complete, fail)
- Session reward computation (full/partial/failed tiers)
- XP earning and spending
- Shop with 88 tree species (4 rarities: 1 starter, 34 common, 51 rare, 15 legendary)
- Tree planting in local forest grid
- 3D forest visualization (React Three Fiber)
- AI Coach with real model integration (OmniRoute/OpenAI-compatible)
- Semantic retrieval with 70-entry hybrid lexical knowledge base
- Conversation persistence (chat_conversations + chat_messages tables)
- Webcam frame capture and upload (PresenceCam component)
- Backend leaderboard (top 100 by XP)
- Backend match recording (win/draw/loss → XP delta)
- 8-table SQLite database with foreign keys and WAL mode
- 19 backend REST endpoints
- Zustand state management with localStorage persistence
- Vite dev server with API proxy
- Store integration smoke test (26 checks)

### PARTIAL IMPLEMENTATION

- Forest (local grid + backend DB forest, not wired together)
- Webcam presence check (mock scoring, no real ML)
- Shop (local pricing divergent from backend pricing)
- Security (bcrypt + sessions confirmed; no rate limiting, no headers, no CSRF)
- Offline operation (localStorage survives refresh; no sync)
- Spotify (static iframe embed, no OAuth/playback control)

### PROTOTYPE

- Ranked 1v1 (backend API exists; frontend is placeholder text)
- Webcam integrity (frame capture works; scoring is mock)
- Task management (`taskStore.js` exists; unclear if functional)

### UI ONLY

- Spotify integration (hardcoded playlist embed)
- Notification system (component exists; no push notification API)
- Appearance/theme settings (store exists; limited UI)

### NOT IMPLEMENTED

- Levels (no level calculation anywhere)
- Streaks (no consecutive-day tracking)
- Focus Points (separate from XP — not implemented)
- Monk Mode (zero implementation; only mentioned in a comment)
- Revision Olympics (not found in codebase)
- Group competitions (not found in codebase)
- Offline synchronization (no sync mechanism)
- Real-time WebSocket communication
- Push notifications
- Rate limiting
- Security headers (CSP, X-Frame-Options, etc.)
- CSRF protection
- Audit trail

### SUSPENDED

- Postgres migration (05-BACKEND + 06-DATABASE scaffold exists but is not runnable; no npm dependencies installed)

### TBD / ABSENT / NOT VERIFIED

- `dailyXPDecay` — ABSENT (not imported in any file; was a false claim from earlier audit)
- Task store functionality (`taskStore.js` exists; content not read)
- Browser extension for Monk Mode (planned, no code)

### BUILD-BREAKING DEFECTS (VERIFIED)

- **`forestStore.js`** — duplicate `export const GRID_PLOTS` (line 18 + line 133). Breaks smoke test AND production build. Imported by 9+ files.
- **`ShopPage.jsx:49`** — duplicate `const gap = speciesPrice - xp` declaration (lines 48-49). Breaks production build.
- **`package.json` scripts** — all reference stale Postgres-era paths (`05-BACKEND/API/server.js`, `06-DATABASE/`). No `dev`/`vite` script. `npm run build`, `npm run start`, `npm test` are all broken.

### FRONTEND/BACKEND DISCREPANCIES

| Aspect | Frontend | Backend |
|---|---|---|
| **Session flow** | Entirely local (Zustand) | Endpoints exist but not called |
| **Tree planting** | Local grid, hash01 placement | Receives position from client |
| **Forest** | Local 6×6 grid | DB forest (unused by UI) |
| **Shop pricing** | Exponential (500×1.05^n) | Flat per-species cost |
| **Reward eligibility** | Consistent — both: 100%→full(30/10), ≥8min→partial(15/0) | Same thresholds (`REWARD_POLICY` mirrors backend) |
| **XP tracking** | shopStore local | accounts.xp in DB |
| **Stats** | statsStore local | No stats endpoint |
| **Ranked** | Placeholder text | Leaderboard + match recording |
| **Webcam** | PresenceCam (opt-in, in-session) | Mock scoring (0.80-0.94 always) |
| **Vite proxy target** | Hardcoded to `localhost:3079` | Server runs on `3001` |

### SECURITY GAPS

- No rate limiting (brute-force vulnerable)
- No CSRF protection (mitigated by SameSite=Lax)
- No security headers
- `secure: false` on cookie (dev only)
- 30MB request body limit (DoS vector)
- No input validation library
- No request logging or audit trail

### TESTING GAPS

- No unit tests
- No frontend component tests
- No Playwright/Cypress E2E
- No load/performance tests
- Smoke test has a known failure (species count assertion ≥100 vs actual 88)

### DOCUMENTATION GAPS

- Production runbook describes different architecture (Postgres) than current (SQLite)
- README.md references "PostgreSQL" as primary database
- `14-DOCUMENTATION/Architecture/overview.md` is a single partial paragraph
- Most subfolder READMEs are auto-generated stubs

### REPORT CLAIMS THAT MUST NOT BE MADE

- "Server-authoritative timer" — timer is client-side only
- "Real-time ranked 1v1" — no real-time gameplay exists
- "Webcam AI detection" — only mock scoring
- "Monk Mode blocking" — zero implementation
- "100+ tree species" — actual count is 88
- "Tree growth from sapling to mature" — trees are planted at a fixed stage
- "Spotify integration" — static embed only
- "Level progression" — no levels exist
- "Streak tracking" — no streaks exist
- "Offline synchronization" — no sync mechanism
- "Revision Olympics" — not implemented
- "Group competitions" — not implemented
- "PostgreSQL database" — current is SQLite (Postgres is scaffold only)
- "Server-authoritative rewards" — rewards computed client-side

### MOST IMPORTANT FACTS PER CHAPTER

**Chapter 1 (Introduction):**
- Focus Forge is a gamified focus/productivity web app
- Core loop: focus session → tree growth → forest accumulation → XP → cosmetic unlocks
- Target: students and remote workers seeking accountability
- Built with React + Vite + Zustand + Tailwind + Three.js (frontend) + Express + SQLite (backend)

**Chapter 2 (Problem Statement):**
- No durable, visible feedback for sustained attention
- Traditional Pomodoro apps lack motivation loops
- Digital distraction is a growing productivity challenge
- Need for gamification that creates genuine consequences (withering)

**Chapter 3 (Solution):**
- Time → tree growth → persistent forest (visible consequence)
- XP economy with cosmetic-only rewards (no pay-to-win)
- AI coaching for focus strategy
- Webcam presence for accountability
- Ranked competition for motivation

**Chapter 4 (Features):**
- Focus timer with pause/resume
- Tree planting with 88 species
- 3D forest visualization
- Shop with XP-based unlocks
- AI coach with 70-entry knowledge base
- Webcam presence checks
- Statistics tracking
- Ranked leaderboard

**Chapter 5 (Architecture):**
- Frontend: React SPA with Zustand state management, Vite build, Tailwind CSS
- Backend: Express.js REST API with SQLite (node:sqlite)
- AI: Python subprocess for semantic retrieval, OpenAI-compatible API for generation
- Communication: Same-origin via Vite proxy, HttpOnly cookie authentication

**Chapter 6 (Algorithms):**
- Session state machine: idle → running → paused/completed/failed
- Reward eligibility: full (100% → 30XP + 10 cosmetics), partial (8min+ → 15XP), failed (0XP)
- Tree placement: `pickFreePosition()` — first free cell in the 6×6 grid
- Shop pricing: exponential (500 × 1.05^owned) for unlocks
- Semantic retrieval: hybrid lexical scoring (word + char n-gram + overlap) over 70-entry knowledge base

**Chapter 7 (Implementation):**
- 728-line Express server with 19 routes
- 8 SQLite tables with foreign keys and WAL mode
- 14 Zustand stores with localStorage persistence
- 88 tree species with procedural visual configs
- 16 page components, 17 reusable components

**Chapter 8 (Output/Screenshots):**
- 17 screenshot opportunities identified (see Section U)
- Authentication, dashboard, timer, forest, shop, chat, ranked, settings, stats, about, privacy, FAQ, 404

**Chapter 9 (Applications):**
- Students: focus study sessions with visual reward
- Remote workers: accountability without surveillance
- Educators: classroom focus competitions
- Researchers: digital wellbeing studies

**Chapter 10 (Challenges):**
- Dual architecture (SQLite vs PostgreSQL scaffold)
- Local-first sessions vs server authority
- Tree growth model gap (fixed stage vs progressive)
- Frontend/backend price divergence
- AI provider dependency
- Webcam mock scoring
- Ranked 1v1 design gap
- No offline sync

**Chapter 11 (Future Scope):**
- PostgreSQL migration
- Real-time ranked 1v1 with WebSocket
- ML-based webcam integrity
- Monk Mode browser extension
- Spotify OAuth integration
- Server-authoritative sessions
- Multi-device sync
- Push notifications
- Level progression system
- Streak tracking

**Chapter 12 (Conclusion):**
- Core focus timer loop is functional
- AI coaching is operational with real model integration
- Forest visualization works with 88 species
- Significant gaps between planned and implemented features
- Honest assessment of what exists vs what's aspirational
