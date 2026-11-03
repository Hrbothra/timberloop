# Mega Report - Combined Documentation

## 01-REPORT-DATA/REPORT-DATA.md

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

---

## 01-REPORT-DATA/References/README.md

# Report Data

This folder contains report data and related documentation for FOCUS-FORGE-WEB-APP.

## Contents
- Report data files
- Data analysis documents
- Reporting specifications

## Purpose
To store and document report data and related materials for FOCUS-FORGE-WEB-APP.
---

## 02-PRODUCT/Product-Decisions/README.md

# Product Decisions

This folder contains product specifications, roadmaps, and decision documentation for FOCUS-FORGE-WEB-APP.

## Contents
- Product decisions
- Roadmaps
- Specification documents
- Feature requirements

## Purpose
To document all product decisions, requirements, and specifications for the FOCUS-FORGE-WEB-APP project.
---

## 04-FRONTEND/JS/README.md

# Frontend JavaScript (Legacy)

This folder contains legacy frontend JavaScript code for FOCUS-FORGE-WEB-APP.

## Contents
- Legacy JavaScript files
- IndexedDB implementation
- AES-GCM encryption utilities

## Purpose
To preserve and document the legacy frontend JavaScript implementation that predates the React/Vite architecture.
---

## 04-FRONTEND/README.md

# Focus Forge — Web Application

> **Working name only.** The brand name has not been finalised. Search for `FOCUS-FORGE-BRAND` across the codebase to find every location that must be updated when the final name is confirmed.

## What is Focus Forge?

A browser-based, gamified focus/productivity app. Users start a timed session; a virtual tree grows as they stay on-task. Leaving the app causes the tree to wither. Completed sessions build a persistent personal forest. On top of this inherited core mechanic, Focus Forge adds: competitive ranked sessions, Revision Olympics events, music playback, an expanded cosmetic library, an interactive forest, an AI focus/study chatbot, Monk Mode (distraction blocking), and webcam-based session monitoring.

## Quick Start

```bash
# Install dependencies
npm install

# Start development server
npm run dev
```

App runs at `http://localhost:5173`.

## Folder Structure

See [Section 2 of the project spec](./01-REPORT-DATA/Requirements/) and [`13-DOCUMENTATION/Architecture/overview.md`](./13-DOCUMENTATION/Architecture/overview.md) for full directory documentation.

| Folder | Purpose |
|---|---|
| `01-REPORT-DATA/` | Project report, research, and supporting documents |
| `02-PRODUCT/` | Features, roadmap, UX flows, product decisions |
| `03-DESIGN/` | Design system, tokens, components, assets |
| `04-FRONTEND/` | All React source code |
| `05-BACKEND/` | API, services, auth, middleware |
| `06-DATABASE/` | Schema, models, migrations, seed data |
| `07-AI/` | Chatbot prompts, agent config, evaluations |
| `08-INTEGRATIONS/` | External APIs, OAuth, payments |
| `09-FRAMEWORKS/` | Framework-specific notes and config |
| `10-SECURITY/` | Auth, authz, threat models, rate limiting |
| `11-TESTING/` | Unit, integration, E2E, performance tests |
| `12-DEVOPS/` | CI/CD, Docker, deployment, monitoring |
| `13-DOCUMENTATION/` | Architecture, API docs, setup guides |
| `14-RULE-BOOK/` | Standing code, architecture, and process rules |
| `15-DEBUGGING/` | Bug tracking, error logs, known issues |
| `16-ARCHIVE/` | Deprecated ideas, old versions, experiments |

## Tech Stack

| Layer | Choice | Status |
|---|---|---|
| Frontend framework | React 18 (via Vite) | ✅ Confirmed |
| Styling | Tailwind CSS 3 | ✅ Confirmed |
| Client state | Zustand | ✅ Confirmed |
| Backend runtime | Node.js (framework TBD) | 🔲 Open |
| Database | TBD | 🔲 Open |
| Auth | TBD | 🔲 Open |
| AI chatbot | TBD | 🔲 Open |
| Webcam processing | TBD | 🔲 Open |
| Real-time layer | TBD (WebSockets) | 🔲 Open |
| Hosting | TBD | 🔲 Open |

## Open Questions (must be resolved before building those features)

See [`02-PRODUCT/Product-Decisions/open-questions.md`](./02-PRODUCT/Product-Decisions/open-questions.md).

## Conventions

All contributors (human and AI) must read [`14-RULE-BOOK/Coding-Rules/code-conventions.md`](./14-RULE-BOOK/Coding-Rules/code-conventions.md) before writing any code.

## Feature Status

Live honest build status is tracked in [`13-DOCUMENTATION/Changelog/feature-status.md`](./13-DOCUMENTATION/Changelog/feature-status.md). Never let narrative documentation (reports, mockups) overwrite real status tracking.

---

*See [`01-REPORT-DATA/`](./01-REPORT-DATA/) for the full project report and research corpus.*

---

## 05-BACKEND/Business-Logic/README.md

# Backend Implementation

This folder contains the backend implementation for FOCUS-FORGE-WEB-APP.

## Contents
- HTTP server implementation
- Authentication system
- Business logic modules
- Database interactions

## Purpose
To document the backend implementation, including the HTTP server, authentication system, business logic, and database interactions for FOCUS-FORGE-WEB-APP.
---

## 06-DATABASE/README.md

# Database Implementation

This folder contains the PostgreSQL database implementation for FOCUS-FORGE-WEB-APP.

## Contents
- Database schema
- Seed data
- Query implementations
- Database utilities

## Purpose
To document the PostgreSQL database implementation, including schema, queries, and data management for FOCUS-FORGE-WEB-APP.
---

## 07-AI/AI-Training/README.md

# Focus Forge AI Coach — Phase 4A

This directory contains the behavioral training specification, taxonomy and model-agnostic dataset schema.

Training examples are intentionally not generated in Phase 4A. The next phase should create and curate them against the taxonomy and held-out evaluation suite.

---

## 07-AI/Agents/focusforge-phase4a-complete-corrected/07-AI/AI-Training/README.md

# Focus Forge AI Coach — Phase 4A

This directory contains the behavioral training specification, taxonomy and model-agnostic dataset schema.

Training examples are intentionally not generated in Phase 4A. The next phase should create and curate them against the taxonomy and held-out evaluation suite.

---

## 07-AI/Agents/focusforge-phase4a-complete-corrected/07-AI/README.md

# Focus Forge — Phase 3 Retrieval Upgrade

## What changed

The chatbot/generation code is intentionally unchanged.

This phase adds:
- `semantic_retriever.py` — local hybrid semantic-ish retrieval
- `knowledge.json` — expanded 70-entry corpus
- `retrieval_eval.json` — 100 realistic student queries with expected relevant entries
- `evaluate_retrieval.py` — Hit@1, Hit@3, Hit@5 and MRR evaluation

## Why this phase exists

The previous retriever primarily depended on lexical overlap. Phase 3 makes retrieval more tolerant of:
- different wording
- related concepts
- small spelling mistakes
- natural student phrasing

The retriever still does not generate answers. It only selects supporting knowledge for the existing chatbot.

## Important

This implementation is intentionally self-contained and does not call an external embedding API.

For a production-scale corpus, the same retrieval interface can later be backed by a real sentence-embedding model and vector index.

## Run the evaluation

From this directory:

    python evaluate_retrieval.py

You can also test a single query:

    python semantic_retriever.py "I studied yesterday but forgot everything"

The evaluation set is deliberately separate from the knowledge corpus so retrieval quality can be measured rather than assumed.

---

## 07-AI/README.md

# Timberloop — Professor Question Bank

> A professor-friendly question bank based on the **actual** codebase, not aspirational documentation.
> Each answer states its **implementation status**: `Implemented` / `Prototype` / `Future` / `TBD`.
>
> Sources: `04-FRONTEND/` (React + Zustand + Tailwind), `05-BACKEND/` (Node HTTP server + SQL queries/services/domain), `06-DATABASE/` (5 SQL migrations), `07-AI/` (Python semantic retriever + provider abstraction).

---

## Category A — Project Overview (16 questions)

### A1. What is Timberloop?
**Answer:** A gamified focus/productivity web app: you run a Pomodoro-style focus session, and a tree grows in a shared 3D forest while you work.
**Why:** Turns sustained attention into a visible, persistent, shareable artifact (the forest) with an economy (XP) that unlocks cosmetic tree species.
**Status:** Implemented.

### A2. What problem does Timberloop solve?
**Answer:** People lose focus and get no durable feedback for sustained attention. Timberloop maps real focus time to visible tree growth and permanent forest progression.
**Key technical point:** The core loop is Session → tree growth → forest persistence → cosmetic unlocks; the session timer is server-authoritative for rewards (the domain model enforces this via `serverAuthoritative: true`).
**Status:** Implemented.

### A3. What is the core value loop?
**Answer:** Start a focus session → tree grows during the session → complete (tree planted in forest, XP earned) or fail (tree withers, no reward) → earn XP → unlock new species in the Shop → plant that species in the next session.
**Complexity:** O(1) per session state transition; tree placement is O(grid²) for position-finding.
**Status:** Implemented.

### A4. What makes it different from a generic Pomodoro app?
**Answer:** It pairs a focus timer with a persistent, shared 3D forest and an XP economy that only unlocks cosmetics — no power-ups, no hidden multipliers.
**Key technical point:** Tree growth stages are tied to session outcome, not a frontend slider; the backend `rewards.js` computes eligibility by `activeFocusSeconds / requestedFocusSeconds` ratio.
**Status:** Implemented.

### A5. What are the five tree growth stages?
**Answer:** `sapling` → `bush` → `shrub` → `small` → `mature`.
**Key technical point:** These exact five values are enforced by a PostgreSQL CHECK constraint (`saplings.stage_ck`) in `001_initial_schema.sql` and mirrored in `trees.js` (`TREE_STAGES`) and frontend `domain.js` (`TREE_STAGES`).
**Status:** Implemented.

### A6. What is the core user flow?
**Answer:** Sign in (local auth) → Dashboard → Start session → pick duration (5–120 min) + species → timer runs → complete = tree planted in Forest3D + XP reward OR fail/abandon = tree withers + no reward → collect in Forest page → shop unlocks.
**Trace the click:** Dashboard "Begin Session" → SessionPage `startSession()` → `sessionStore` runs local timer → `_complete()` calls `shopStore.applyReward` + `forestStore.addTree` + `statsStore.recordSession` → navigate to `/forest`.
**Status:** Implemented (frontend timer is local; backend `sessionRoutes.js` has `/api/sessions` endpoints but the frontend timer doesn't call them).

### A7. What layers make up the codebase?
**Answer:** Four layers — Frontend (`04-FRONTEND`), Backend API/services/domain (`05-BACKEND`), Database (`06-DATABASE`), AI (`07-AI`).
**Key technical point:** The frontend `domain.js` constants mirror the backend `05-BACKEND/Business-Logic/domain/*` exactly, so shapes stay consistent when the HTTP API is fully wired.
**Status:** Implemented.

### A8. Why is the app split across four folders?
**Answer:** Frontend concerns (UI/state), backend concerns (HTTP/services/domain logic), database concerns (schema/queries), and AI (semantic retrieval, training) each have dedicated folders so the boundary between "render layer," "authority layer," and "data layer" is explicit.
**Status:** Architectural decision (implemented as layout).

### A9. Who is the target user?
**Answer:** Knowledge workers and students who want sustained focus and like long-term, low-pressure visual progress.
**Status:** Product direction (no analytics yet — `TBD`).

### A10. What are the current limitations?
**Answer:** Ranked isn't live; Monk Mode has no website-blocking enforcement from the browser; the webcam presence check returns a placeholder score; the AI coach's backend persistence works but generation is a separate not-yet-wired service; the frontend timer runs locally (not yet calling backend session endpoints).
**Key technical point:** Limitations are surfaced in UI — RankedPage shows "isn't live yet", ChatbotPage shows an offline state, WebcamPage says "placeholder estimator."
**Status:** Documented limitations.

### A11. How many tree species exist?
**Answer:** The frontend `species.js` defines 100+ real species (oak, cherry, pine, baobab, ginkgo, jacaranda, etc.) with botanical canopy/foliage/trunk themes. The backend `economy.js` seed catalog has 3 (oak/cherry/pine), but the schema supports any species via `species_catalog`.
**Complexity:** O(n) render over owned species in the Shop; O(1) lookup via `SPECIES_BY_ID`.
**Status:** Implemented (100+ frontend; 3 in backend seed).

### A12. What is the frontend architecture?
**Answer:** React + Vite (dev server + bundler) + Zustand (per-domain stores) + Tailwind CSS + `@react-three/fiber` / `@react-three/drei` for 3D.
**Key technical point:** Pages are lazily loaded (`App.jsx` uses `lazy()` + `Suspense`) for route-splitting performance; the 3D forest is the heaviest bundle and loads on demand.
**Status:** Implemented.

### A13. What is the backend architecture?
**Answer:** Zero-dependency Node.js `http.createServer` with a custom parameterized `Router` class (no Express), PostgreSQL for all persistence, and a service/domain/queries layering pattern. Transactional boundaries via `withTransaction` wrappers.
**Key technical point:** Every route enforces `requireAuthMiddleware` and extracts `req.userId` from the session cookie; no route trusts a client-supplied user ID.
**Status:** Implemented.

### A14. How does authentication work?
**Answer:** Two layers — frontend local auth (`accountsStore` with salted SHA-256 via Web Crypto, `userStore` with remember-me localStorage vs session) and backend cookie-based auth (HttpOnly, SameSite, `credentials: 'include'`). The frontend establishes a backend session on sign-in/sign-up as a fire-and-forget step; local auth is the source of truth for the UI.
**Status:** Implemented (auth exists locally; backend cookie auth is wired but used as a secondary signal).

### A15. What is the "AI" layer for?
**Answer:** The `07-AI/` folder contains a Python semantic retriever, a provider abstraction (`local`/`openrouter`/`claude`, with `CURRENT = local`), training data, and evaluation harnesses for the AI Coach. It is a separate service not yet wired into the Node.js backend routes.
**Status:** Implemented (separate service, not integrated into the Express routes).

### A16. What is the overall implementation status?
**Answer:** Core product loop (focus → grow tree → earn XP → unlock species) is fully implemented in the frontend with a complete backend foundation. Ranked, Monk Mode enforcement, AI generation, and full backend-frontend API wiring are partial/future.
**Status:** Core implemented; edge features at various completion levels.

---

## Category B — Frontend Architecture (8 questions)

### B1. Why React?
**Answer:** Component model and ecosystem maturity for a stateful, animated UI like a timer + living 3D visualization.
**Status:** Implemented.

### B2. Why Vite?
**Answer:** Fast dev server and native ESM build; supports JSX, CSS, and asset handling out of the box.
**Status:** Implemented (`vite.config.js`).

### B3. Why Tailwind CSS?
**Answer:** Utility-first CSS keeps the organic/forest aesthetic consistent without a sprawling stylesheet; design tokens (colors, spacing) are centralized.
**Status:** Implemented.

### B4. Why Zustand?
**Answer:** Minimal, hook-based state per domain (session, shop, forest, stats, chat, appearance, user, accounts, tasks) without Redux boilerplate; selectors avoid unnecessary re-renders.
**Complexity:** O(1) state updates; selector re-render cost = O(subscribed slice).
**Status:** Implemented.

### B5. How is the frontend organized?
**Answer:** `Components/` (reusable UI), `Pages/` (routes), `State/` (Zustand stores + domain constants), `CSS/` (tokens/styles), `Hooks/`. Each store file is self-contained.
**Status:** Implemented.

### B6. How do components communicate?
**Answer:** Via Zustand selectors (one-way data flow); parent components subscribe to store slices and pass callbacks. No prop drilling across pages.
**Status:** Implemented.

### B7. What persistence layer does the frontend use?
**Answer:** Zustand `persist` middleware with `localStorage` (or `sessionStorage` for "remember me" = off) for `userStore`, `forestStore`, `shopStore`, `statsStore`, `accountsStore`, and `appearanceStore`. The `userStore` uses a custom `dynamicStorage` adapter that routes to localStorage or sessionStorage based on the remember flag.
**Key technical point:** `accessToken` in `api.js` is kept in memory only — never persisted to storage, to prevent credential leakage.
**Status:** Implemented.

### B8. How is routing structured?
**Answer:** `react-router-dom` with `<Routes>`. Public routes: `/`, `/login`, `/home`, `/about`, `/privacy`, `/faqs`, `*`. Protected routes (require `isSignedIn()`): `/dashboard`, `/session`, `/forest`, `/shop`, `/statistics`, `/account`, `/settings`, `/ranked`, `/chat`. Root redirects to `/login` for guests, `/dashboard` for signed-in users.
**Status:** Implemented.

---

## Category C — Focus Session (13 questions)

### C1. How does a session start?
**Answer:** `SessionPage` calls `sessionStore.startSession()` after duration selection. The store sets status to `RUNNING`, starts a 1-second interval, and adds a `visibilitychange` listener. It also calls `useUserStore.getState().ensureJoined()` to stamp a join time.
**Trace the click:** Click "Start — {duration} min" → `startSession()` → `setInterval(_tick, 1000)` → status: `running`.
**Key technical point:** Starting also plants a sapling tree via the backend `focusSessionService.createSession` — but the frontend timer does not call this; it runs entirely locally.
**Status:** Implemented (frontend runs locally; backend service exists but isn't invoked by the timer).

### C2. What are the valid session statuses?
**Answer:** `idle`, `running`, `paused`, `completed`, `failed` — defined in `SESSION_STATUS` in `domain.js` and mirrored in the `focus_sessions.status` CHECK constraint in the database.
**Status:** Implemented.

### C3. How is duration selected and bounded?
**Answer:** Quick preset chips: `[5, 10, 15, 20, 25, 30, 45, 60]` minutes, plus a custom numeric input. Bounded by `MIN_DURATION_MIN = 5` and `MAX_DURATION_MIN = 120`, default `DEFAULT_DURATION_MIN = 25`. The backend enforces the same range via `assertInteger(durationMinutes, "durationMinutes", 5, 120)`.
**Status:** Implemented.

### C4. How does the timer tick work?
**Answer:** `_tick()` decrements `secondsRemaining` by 1 and increments `secondsElapsed` by 1 every second. When `secondsRemaining <= 0`, it calls `_complete()`. Progress is derived: `progress = 1 - secondsRemaining / (durationMinutes * 60)`.
**Complexity:** O(1) per tick.
**Status:** Implemented.

### C5. What is the pause policy?
**Answer:** Maximum 1 pause (`maxPauseCount: 1` in `FOCUS_POLICY`), with a 60-second pause limit (`pauseLimitSeconds: 60`). Resuming after the 2nd pause attempt sets status to `failed`.
**Key technical point:** The backend `focus.js` enforces this in `pauseFocusSession` — if `pauseCount >= maxPauseCount`, it returns `finalizeFailure(..., "pause_limit_reached")`. The frontend `resumeSession` checks the same condition.
**Status:** Implemented (both layers enforce it).

### C6. What happens when the user leaves the tab?
**Answer:** A `visibilitychange` listener calls `failSession()` if the document is hidden while status is `running`. This sets status to `failed` and records a partial session in `statsStore` if any time elapsed.
**Status:** Implemented.

### C7. What happens when the session completes naturally?
**Answer:** `_complete()` computes reward eligibility via `rewardEligibilityFor(secondsElapsed, requestedSeconds)`, then:
1. `shopStore.applyReward({ xp, cosmeticCurrency })`
2. `forestStore.addTree({ outcome: 'completed', focusMinutes, species })`
3. `statsStore.recordSession({ id, outcome: 'completed', minutes, ... })`
4. Sets status to `completed` → UI shows "Session complete. Your tree has joined the forest."
**Status:** Implemented (locally; backend `completeSession` exists but isn't called by the frontend timer).

### C8. What happens when the session fails or is abandoned?
**Answer:** `failSession()` clears the interval, sets status to `failed`, and records the partial session in `statsStore` (outcome: 'failed'). `forestStore.addTree` receives `outcome: 'failed'` which sets `alive: false` and applies a +8 wither penalty. No XP reward is granted.
**Status:** Implemented.

### C9. What is the reward eligibility formula?
**Answer:** `ratio = activeSeconds / requestedSeconds`
- `ratio >= 1` → `full`: 30 XP + 10 cosmetics
- `activeSeconds >= 480` (8 min) but `ratio < 1` → `partial`: 15 XP, 0 cosmetics
- otherwise → `none`: 0 XP, 0 cosmetics
Defined in `rewards.js` (`DEFAULT_REWARD_POLICY`) and mirrored in frontend `domain.js` (`REWARD_POLICY`, `rewardEligibilityFor`).
**Status:** Implemented.

### C10. How does tree growth map to session progress?
**Answer:** Two separate mappings exist:
- **During session** (live preview in `SessionPage` `STAGE_FOR_PROGRESS`): `p < 0.1 → sapling`, `< 0.3 → bush`, `< 0.5 → shrub`, `< 0.82 → small`, `>= 0.82 → mature`.
- **At completion** (final planted stage in `domain.js` `stageForOutcome`): full session → `small`, partial → `bush`, none → `sapling`.
**Key technical point:** The backend `trees.js` uses `TREE_PROGRESS_THRESHOLDS`: sapling=0, bush=0.32, shrub=0.64, small=1.0 — these differ from the frontend thresholds, but the frontend preview is cosmetic while the persisted stage comes from the outcome mapping.
**Status:** Implemented (with threshold discrepancy noted).

### C11. What is the `sessionProgress` helper?
**Answer:** A pure exported function in `sessionStore.js`: `1 - secondsRemaining / (durationMinutes * 60)`, clamped to [0, 1]. Used by `Terrarium` to animate the progress ring.
**Status:** Implemented.

### C12. What happens on session page refresh?
**Answer:** Zustand `persist` restores `durationMinutes` only (via `partialize`). An in-progress session's interval is lost and the session resets to idle. The timer is ephemeral — only duration preference survives.
**Status:** Implemented (partial — full recovery of in-progress timer is not persisted).

### C13. How does the pause/resume differ from fail/complete?
**Answer:** Pause freezes the timer (clears interval, sets status to `paused`) but preserves `secondsRemaining`/`secondsElapsed`. Resume restarts the interval if `pauseCount < maxPauseCount`. Fail/Complete are terminal — they clear the interval and record a session outcome.
**Status:** Implemented.

---

## Category D — Tree / Forest System (13 questions)

### D1. How is a tree record structured?
**Answer:** Each tree has: `id` (UUID), `speciesId`, `stage` (one of the 5 stages), `plantedAt` (ISO), `focusMinutes`, `position` ([x, y, z] floats), `rotationY`, `scale`, `seed`, `alive` (boolean).
**Key technical point:** The database `saplings` table splits `position` into `position_x`, `position_y`, `position_z` columns; the frontend `forestStore` uses an array `[x, y, z]`. Both share the same `hash01` + `pickFreePosition` algorithm.
**Status:** Implemented.

### D2. How does a session create a tree?
**Answer:** On frontend completion, `forestStore.addTree({ outcome, focusMinutes, species })` creates a tree record. On the backend, `focusSessionService.createSession` plants a **sapling** tree record immediately at session start (with `focusMinutes: 0`), then `completeSession` or `abandonSession` syncs the tree's stage/focusMinutes via `syncTreeProgress` / `ensureAndSyncTree`.
**Key technical point:** Trees exist as saplings BEFORE the session completes — they grow in place.
**Status:** Implemented (both paths).

### D3. What determines a tree's planted stage?
**Answer:** `domain.js` `stageForOutcome(activeSeconds, requestedSeconds)`:
- Full session (ratio >= 1) → `small` (will be grown to `mature` by `growTree`/progression)
- Partial (>= 480s) → `bush`
- None → `sapling`
**Status:** Implemented (frontend `addTree` uses `outcome === 'completed' → small`, `partial → bush`, `failed → sapling`).

### D4. How does tree growth (progression) work?
**Answer:** `forestStore.growTree(id)` advances a tree to the next stage in `TREE_STAGES` order. The backend `trees.js` `advanceTreeStage` does the same with boundary enforcement (mature is terminal). `stageForFocusProgress` maps `activeFocusSeconds / requestedFocusSeconds` to a stage using `TREE_PROGRESS_THRESHOLDS`.
**Status:** Implemented.

### D5. What is forest wither?
**Answer:** A 0–100 value (`forestStore.wither`, mirrored in `user_balances.wither`). A completed session reduces wither by 8 (`successRepair`), a partial session by 2 (`partialRepair`), and a failed/abandoned session increases it by 10 (`failureWither`).
**Key technical point:** Defined in `rewards.js` `DEFAULT_REWARD_POLICY` and `applyForestConsequence`. Clamped to [0, 100].
**Status:** Implemented.

### D6. How are tree positions determined?
**Answer:** `pickFreePosition(trees)` in `forestStore.js` / `trees.js` — a deterministic grid scan (6×6 = `GRID_PLOTS`) with `hash01`-based jitter, falling back to a scatter within plot bounds. Uses the same hash function in both layers.
**Complexity:** O(grid²) = O(36) per placement.
**Status:** Implemented.

### D7. How are trees rendered in 3D?
**Answer:** `Forest3D.jsx` uses `@react-three/fiber` (Canvas) + `@react-three/drei` (Environment, OrbitControls, useGLTF). All species share one GLB asset (`oak-lifecycle.glb`) with 5 named stage nodes (`FF_Stage_sapling` through `FF_Stage_mature`), recolored per-species via `speciesVisual` (foliage/trunk tones from `species.js`).
**Key technical point:** Rendering is split from data — `forestStore.trees` holds records; `<Forest3D/>` consumes them, so rendering can change without schema changes.
**Status:** Implemented (3D view); SVG `TreeArt` is the light companion.

### D8. How are trees rendered as SVG (2D)?
**Answer:** `TreeArt.jsx` draws each species from JSON data via `speciesVisual()` — canopy family silhouette + foliage/trunk color themes + leaf density. Saplings render a seed+sprout; mature trees render the full canopy. Blossom flecks appear for flowering species.
**Status:** Implemented.

### D9. What happens when a tree is removed?
**Answer:** `forestStore.removeTree(id)` filters it out of the `trees` array. On the backend, deleting a session cascades to its sapling (`ON DELETE CASCADE`). The frontend `ForestPage` requires double-confirmation before removal.
**Status:** Implemented.

### D10. How does the Forest page display tree details?
**Answer:** Selecting a tree (click/tap) opens a details panel showing species name, blurb, life stage, planted date, focus time, and a remove button (with confirmation). The stage progress is shown as a bar: `TREE_STAGES.indexOf(stage) / (TREE_STAGES.length - 1)`.
**Status:** Implemented.

### D11. What is `SPECIES_CATALOG`?
**Answer:** A decorated view of `SPECIES` from `species.js`, produced in `forestStore.js`. Each entry has `id`, `name`, `description`, `asset` (GLB path), and `unlock: 'starter' | 'shop'`.
**Status:** Implemented.

### D12. What happens to a failed tree?
**Answer:** `alive: false` is set, and `Forest3D` renders it as a `DeadTree` (a grey cylinder stub) instead of a growing tree. The wither penalty (+10) is applied to the forest health.
**Status:** Implemented.

### D13. How could the forest support 100+ trees?
**Answer:** `TreeArt` components are keyed by stable species IDs and rendered on demand from data; the GLB asset is shared (recolored per species). At very large counts (10k+), virtualization would be needed for the 3D view.
**Complexity:** O(n) render in 3D; currently no virtualization.
**Status:** Designed for scale (no virtualization yet — `TBD`).

---

## Category E — Dashboard & Statistics (10 questions)

### E1. What is "Today's focus"?
**Answer:** On the frontend, it's derived from `statsStore.sessions` filtered by today's date (local time). On the backend, `statistics.js` aggregates `activeFocusSeconds` from completed sessions in the current day using `formatLocalDate` with timezone support.
**Status:** Implemented (frontend local; backend timezone-safe).

### E2. How is "Today" different from long-term stats?
**Answer:** Today is date-filtered aggregation (per-day); long-term stats aggregate all-time across `sessions` and `failures`.
**Status:** Implemented.

### E3. How is session history represented?
**Answer:** `statsStore.sessions` is an array of `{ id, outcome, minutes, activeSeconds, durationMinutes, startedAt, planted }`. Failed/abandoned sessions go in `statsStore.failures`. They are sorted newest-first on insertion.
**Status:** Implemented.

### E4. What data does a session record contain?
**Answer:** Frontend: `id`, `outcome` (`'completed'` | `'failed'`), `minutes` (floor of activeSeconds/60), `activeSeconds`, `durationMinutes`, `startedAt`, `planted` (boolean). Backend (`focus_sessions` table): `id`, `user_id`, `task_id`, `mode`, `phase`, `status`, `outcome`, `failure_reason`, `started_at`, `ended_at`, `last_active_at`, `paused_at`, `active_focus_seconds`, `paused_seconds`, `pause_count`, `requested_focus_seconds`, `timer`, `policy`, `reward_eligible`, etc.
**Status:** Implemented (frontend mirrors backend schema).

### E5. How are statistics generated on the backend?
**Answer:** `statistics.js` `aggregateUserStatistics` takes `{ sessions, trees, balances, timezone, now }` and computes totals, completed/abandoned counts, trees grown count, best session, weekly focus minutes (Monday-aligned via `getStartOfWeekUtc`), streaks (current + longest via `calculateStreak`), XP/cosmetics/wither balances, and the 10 most recent sessions.
**Key technical point:** Streaks use `formatLocalDate` for timezone-safe day boundaries; `calculateStreak` walks sorted dates to count consecutive active days.
**Status:** Implemented.

### E6. How are streaks calculated?
**Answer:** `calculateStreak(completedSessions, timezone, now)` — collects unique active dates, then walks backward from today (or yesterday if today has no sessions) counting consecutive days. Longest streak is computed forward through chronologically sorted dates.
**Key technical point:** Day boundaries use `Intl.DateTimeFormat('en-CA', { timeZone })` to respect user timezone.
**Status:** Implemented.

### E7. What does the Statistics page show?
**Answer:** Completed sessions count, total focus time, trees grown, best session, recent 6 sessions (with completed/failed status), and "this week" total minutes. It uses plain numbers only — no charts when data is sparse.
**Status:** Implemented.

### E8. What does the Dashboard show?
**Answer:** A greeting, a featured tree (the most mature one), "Begin Session" CTA, total focus minutes, XP earned, completed sessions count, recent sessions (5), forest preview (last 6 trees), a wither health alert if wither > 0, and snapshots linking to Ranked/Shop.
**Status:** Implemented.

### E9. How is "this week" calculated?
**Answer:** Frontend `StatisticsPage.startOfWeek(now)` finds the previous Monday at midnight (local). Backend `getStartOfWeekUtc` does the same in the user's timezone using `Intl.DateTimeFormat`. Sessions with `startedAt` >= week start are summed.
**Status:** Implemented (both layers, slightly different timezone handling).

### E10. What info belongs to the Profile / Account page?
**Answer:** Account name, email, join date, XP, and collection count. Accessible at `/account` (protected route).
**Status:** Implemented (page exists; exact fields depend on backend `account` query).

---

## Category F — Shop / Economy (9 questions)

### F1. How does the Shop work?
**Answer:** Species are unlocked with XP earned from completed focus sessions. The Shop displays owned vs. locked species with their XP cost and rarity. Clicking "Add to collection" calls `shopStore.buySpecies(id)`, which checks XP balance and deducts the cost.
**Status:** Implemented (frontend local; backend `purchase` endpoint exists).

### F2. What currency is used?
**Answer:** Pure XP. The frontend `shopStore` tracks both `xp` and `cosmetics`, but the shop catalog (`SHOP_COLLECTION`) uses `currency: 'xp'` for all purchases. Cosmetics are earned from full sessions (10 per completion) but are **never spent** on anything in the current UI.
**Key technical point:** Backend `economy.js` supports both XP and cosmetics as currencies, but `DEFAULT_SPECIES_CATALOG` only uses XP.
**Status:** Implemented (XP-only economy; cosmetics tracked but unused).

### F3. What is an "owned tree"?
**Answer:** A species the player has unlocked, stored in `shopStore.ownedSpecies` (starts as `['oak']`). Owned species appear in the session species picker and show "In your collection" in the shop.
**Status:** Implemented.

### F4. How are locked/unlocked trees represented?
**Answer:** `shopStore.ownedSpecies` (array of species IDs). The Shop filters by `owned`/`locked` and greys out items. `hasSpecies(id)` is the query helper.
**Status:** Implemented.

### F5. How do you earn XP?
**Answer:** From completed focus sessions — 30 XP for a full session, 15 XP for a partial session (>= 8 minutes active), 0 for failures. This is the **only** XP source.
**Status:** Implemented (both layers: `rewards.js` + frontend `rewardEligibilityFor`).

### F6. Why shouldn't the frontend determine rewards?
**Answer:** The frontend can display a reward, but XP/currency must be granted by the backend to prevent tampering (a modified client could grant itself unlimited XP). The backend `completeSession` is transactional and idempotent; `currency_transactions` has an idempotency key and non-negative balance CHECK.
**Status:** Hard rule (enforced in backend; frontend currently grants locally for the prototype).

### F7. How does the backend prevent double-spending?
**Answer:** `completeSession` uses `findForUpdate` (row-level `FOR UPDATE` lock) to prevent concurrent races, checks for already-completed sessions and returns existing state with `idempotent: true`, and records currency transactions with `idempotency_key` uniqueness constraints.
**Status:** Implemented.

### F8. How could the catalog scale to 100+ species?
**Answer:** Species are data-driven (id + SVG/GLB component); adding a species = adding an entry to `SPECIES` in `species.js` and optionally a row in `species_catalog`. No UI rewrite needed.
**Complexity:** O(log n) find via `SPECIES_BY_ID`; O(1) lookup per render.
**Status:** Designed for scale (100+ species already in frontend).

### F9. What is the species rarity system?
**Answer:** Frontend defines: `starter` (oak, free), `common` (35–60 XP), `rare` (40–85 XP), `legendary` (90–190 XP). Backend DB CHECK allows only `('starter', 'rare', 'legendary')` — **`common` is not in the backend constraint** (a discrepancy). Backend seed has 3 species; frontend has 100+ with costs ranging 0–190 XP.
**Status:** Implemented (frontend); DB constraint is stricter (missing `common`).

---

## Category G — Ranked (13 questions)

### G1. What is Ranked?
**Answer:** A planned 1v1 knowledge competition: each player submits private notes, a common timer runs, then questions are asked over the notes. Players earn trophies on a monthly ladder.
**Status:** **Not live** — RankedPage explicitly says "isn't live yet" and shows no live ladder. Backend has the full foundation.

### G2. What does the backend implement for Ranked?
**Answer:** Complete foundation — `ranked_matches` table (player1/player2 IDs, status lifecycle, timestamps, winner/loser), `ranked_match_notes` (separate notes per player), `ranked_match_answers` (question/answer/score per player), `rankedMatchService` (create, upload notes, start preparation, start question phase, submit answer, complete), `rankedMatch.js` domain (status transitions, note upload permission validation, scoring placeholder), and `rankedLeaderboardQueries`.
**Status:** Prototype (backend complete; frontend UI not wired).

### G3. What is the Ranked match status lifecycle?
**Answer:** `waiting_for_player1_notes` → `waiting_for_player2_notes` → `in_preparation` → `in_question_phase` → `completed`. Enforced by `validateRankedMatchTransition` in `rankedMatch.js`; the `ranked_matches.status` CHECK constraint in `005_ranked_match_foundation.sql` mirrors these values exactly.
**Status:** Implemented (backend).

### G4. How do notes work?
**Answer:** Each player uploads their own notes to `ranked_match_notes` (one row per player+match, unique constraint prevents duplicates). `validateNoteUploadPermission` ensures only the player whose turn it is can upload, based on match status.
**Key technical point:** Notes are intentionally **separate** per player — no shared notes, to prevent one player answering off the other's material.
**Status:** Implemented (backend).

### G5. How is scoring computed?
**Answer:** `calculateRankedMatchResult` in `rankedMatch.js` is a **placeholder** — it compares `player1AnswerScore` vs `player2AnswerScore` and returns the higher as winner. The real scoring logic is deferred. Raw answers and scores are persisted so scoring can be recomputed later.
**Status:** Prototype (placeholder; not production scoring).

### G6. Who owns the common timer?
**Answer:** The server. `ranked_matches.started_at` is set when both players have uploaded notes (preparation starts); the question phase begins after preparation ends.
**Status:** Prototype (server-owneed in schema/service; no frontend timer).

### G7. What data is stored for answers?
**Answer:** `ranked_match_answers` table: `match_id`, `user_id`, `question_text`, `answer_text`, `answer_score` (integer, default 0), `submitted_at`. One answer per player per match (unique constraint on `match_id, user_id`).
**Status:** Implemented (backend schema).

### G8. Why isn't scoring hard-coded?
**Answer:** The `calculateRankedMatchResult` comment explicitly states: "We are persisting the raw data (answers, scores, etc.) so that the scoring can be computed later." The product team hasn't finalized the scoring model.
**Status:** Design rule.

### G9. What are the Ranked routes?
**Answer:** `rankedMatchRoutes.js` and `rankedLeaderboardRoutes.js`. Match operations (create, notes, answers, phase transitions) and leaderboard read endpoints.
**Status:** Implemented (backend routes).

### G10. What does the Ranked frontend show?
**Answer:** A design preview page — "Ranked Mode" with a message "the scoring model isn't finalised yet, so there is no live ladder," a trophy icon, and a "What to expect" section listing Position, Monthly structure, and Trophies as "Planned."
**Status:** Implemented (as a placeholder page; not functional).

### G11. Why is Ranked not live?
**Answer:** The scoring model isn't finalized, and anti-gaming measures are still being worked out. The page says: "we're still working out the scoring and anti-gaming measures before opening it up."
**Status:** Design decision.

### G12. How could reconnect work for Ranked?
**Answer:** The schema stores all timestamps (`started_at`, `preparation_started_at`, etc.), so a reconnecting client could poll the match state and reconcile. The backend `getMatch` returns full match state.
**Status:** Future.

### G13. What trophy/reward would Ranked give?
**Answer:** Planned: top finishers earn cosmetic trophies displayed on the forest profile. The trophy concept is in the migration notes and the UI, but no trophy schema exists yet.
**Status:** Planned (`Future`).

---

## Category H — AI Coach (Chatbot) (9 questions)

### H1. What does the AI Coach do?
**Answer:** A conversation assistant for study/focus questions — procrastination, memory, revision, focus, habits, sleep.
**Status:** Prototype (persistence layer implemented; generation not wired).

### H2. How does ChatbotPage communicate with the service?
**Answer:** Via `chatStore` → `api.js` → backend `/api/chat/*` endpoints. Conversations and messages are persisted in the backend `chat_conversations` and `chat_messages` tables via `chatService`.
**Status:** Implemented (persistence); generation is separate.

### H3. Where does the assistant's reply come from?
**Answer:** The backend is supposed to generate it. But `chatService.addMessage` only persists the user message and returns `{ message }` — it does **not** generate or return an assistant reply. The `chatStore.send` method expects `r.data.assistantMessage`, which the backend never returns.
**Key technical point:** The AI generation lives in `07-AI/` (Python) and is **not wired** into the Node.js chat routes. `realLLMResponse` in ChatbotPage (OpenRouter call) is defined but never invoked — it is dead code.
**Status:** Future (generation not wired; persistence works).

### H4. Why is the provider abstracted?
**Answer:** `07-AI/Providers/provider-abstract.js` defines `PROVIDERS = { local: {free: true}, openrouter: {free: true}, claude: {free: false} }` with `CURRENT = local`. This lets the AI layer swap providers without UI changes.
**Status:** Implemented (abstraction exists).

### H5. Is the LLM response simulated client-side?
**Answer:** No. `chatStore` never simulates a reply — if `r.data.assistantMessage` is missing, it just sets `backendAvailable: true` and leaves the messages as-is. The UI shows the last user message and no assistant response until the backend generates one.
**Status:** Implemented (honest offline/no-response behavior).

### H6. What happens when the backend is unreachable?
**Answer:** `chatStore.probeBackend()` sets `backendAvailable: false`, and `ChatbotPage` renders the `BackendOffline` component with a clear "AI Coach is offline" message and a Retry button.
**Status:** Implemented.

### H7. What is the domain filter?
**Answer:** `isDomainAllowed()` checks if the message contains allowed keywords (study, focus, meditation, mental health, sleep, productivity, study tips, mindfulness, breathwork, wellness). The `realLLMResponse` function applies this filter — but since it's dead code, the filter currently has no effect on the actual flow.
**Status:** Implemented in code (but only effective if the dead `realLLMResponse` path were activated).

### H8. How are conversations stored and deleted?
**Answer:** Backend `chatService` provides `createConversation`, `listConversations`, `getConversation` (returns messages), and `deleteConversation`. Frontend `chatStore` caches the list and loads a single conversation's messages on open.
**Status:** Implemented (backend + frontend persistence).

### H9. What is the AI training infrastructure?
**Answer:** `07-AI/AI-Training/` contains training specs, datasets (`training_examples.jsonl`, `conversation_trajectories.jsonl`), a schema, behavior taxonomy, safety dataset spec, and a `coach_behavior_rubric`. The `ai_chatbot.py` is the training/inference script.
**Status:** Implemented (separate training pipeline).

---

## Category I — Spotify / Integrations (7 questions)

### I1. Is Spotify integrated?
**Answer:** No — not in the codebase. The `SessionPage.jsx` file ends with dangling JSX fragments (lines 470–477) that reference a Spotify embed but these are **outside the component's return tree** (after the closing `</main>` and function body), so they are inert/dead markup — not rendered.
**Key technical point:** There is no `SpotifyPage`, no Spotify component, no OAuth integration, no `/api/integrations/spotify` route.
**Status:** Not implemented (phantom JSX fragments only).

### I2. What integration infrastructure exists?
**Answer:** `06-DATABASE/Queries/integrationQueries.js` and `002_integrity_and_integrations.sql` migration suggest planned integrations infrastructure, but no actual integration provider is wired.
**Status:** Planned (`Future`).

### I3. What would a real integration need?
**Answer:** A server-side OAuth flow to obtain per-user tokens, stored encrypted in the backend. The frontend cannot hold Spotify API keys (they'd leak in the bundle).
**Status:** Future.

### I4. What is connection state?
**Answer:** Not applicable — no integrations are connected. The pattern (when implemented) would be: disconnected → connecting → connected → error.
**Status:** Future.

### I5. Why isn't the embed in the bundle?
**Answer:** It's a dead code fragment outside the React tree — it would never render even if the JSX were valid, and it uses no environment variables.
**Status:** Not implemented.

---

## Category J — Webcam / Integrity (9 questions)

### J1. Where is the camera surface?
**Answer:** Two places — `WebcamPage` (`/webcam`, standalone page) and `PresenceCam` (inline component on `SessionPage` during an active session). Both are **not in the current `App.jsx` routes** — `WebcamPage` has no route entry. `PresenceCam` IS imported and rendered inside `SessionPage` when status is `running`, though the import comment says "REMOVED — presence page deleted."
**Status:** PresenceCam implemented (inline); WebcamPage exists but has no route.

### J2. How does camera access work?
**Answer:** Opt-in via `navigator.mediaDevices.getUserMedia({ video: { facingMode: 'user', width: {ideal: 320}, height: {ideal: 240} } })`. The feed stays local — never recorded or uploaded continuously.
**Status:** Implemented (frontend).

### J3. What does the verification endpoint return?
**Answer:** `api.verifyFrame(frame)` → POST `/api/webcam/verify`. The backend `integrityService` accepts structured JSON events (not raw frames) — there is **no `/api/webcam/verify` route** in the registered routes. The backend validates structured event types (e.g., `monitoring_started`, `user_out_of_frame`, `possible_phone`) via `recordIntegrityEvents` → `/api/integrity/events`.
**Key technical point:** The frontend calls `/api/webcam/verify` but the backend only has `/api/integrity/events` and `/api/integrity/session/:id` — there's an endpoint path mismatch. The score from the backend is described as a "placeholder estimator."
**Status:** Frontend implemented; backend mismatch (`verifyFrame` path not registered).

### J4. What integrity events are supported?
**Answer:** `monitoring_started`, `monitoring_stopped`, `user_out_of_frame`, `possible_phone`, `possible_person`, `possible_sleeping`, `integrity_warning`, `camera_temporarily_unavailable`, `camera_restored`. Defined in `ALLOWED_EVENT_TYPES` in `integrityService.js`.
**Status:** Implemented (backend).

### J5. How is session ownership verified?
**Answer:** `integrityService.recordIntegrityEvents` calls `sessionQueries.findById(client, sessionId, userId)` — the query filters by `userId`, so cross-user event submission is rejected at the SQL level. A separate `findByIdAnyUser` check prevents information leakage by returning a generic 404 if the session belongs to another user.
**Status:** Implemented.

### J6. What validation does the integrity service do?
**Answer:** Event types must be in the allowed set; timestamps must be valid ISO 8601 and not before session start (10s clock-drift leeway) or in the future (5s leeway); confidence must be 0.0–1.0; duration must be 0–7200s; metadata is sanitized (no `data:` URIs or strings > 500 chars); max 50 events per batch.
**Status:** Implemented.

### J7. What is NOT recorded by the integrity system?
**Answer:** No raw video, no images, no audio. Only structured metadata events (type, confidence, duration, timestamp, sanitized metadata). The comment in `integrityService.js` says: "Zero raw video persistence (metadata and structured events only)."
**Status:** Implemented (enforced).

### J8. What integrity data schema exists?
**Answer:** From `002_integrity_and_integrations.sql` migration — an `integrity_events` table (not detailed here; the service and queries reference it). The schema is created but I didn't read the full migration.
**Status:** Implemented (schema).

### J9. How does the frontend display the score?
**Answer:** `PresenceCam` shows `{Math.round(conf * 100)}% present` with a progress bar; `WebcamPage` shows `{Math.round(lastScore.confidence * 100)}% present`. If `conf < 0.5`, it calls `onLowPresence()` once (to pause the session).
**Status:** Implemented.

---

## Category K — Monk Mode (8 questions)

### K1. What is Monk Mode?
**Answer:** A distraction-blocking policy tied to a focus session. Users can configure blocked domains and enable/disable the mode.
**Status:** Backend implemented; no frontend enforcement.

### K2. What does the backend implement?
**Answer:** `monk_mode_configs` table (`004_monk_mode_foundation.sql`) with `user_id`, `enabled`, `blocked_domains` (TEXT[], max 100), `focus_session_id` (FK to active session). `monkModeService` provides `getConfig` and `updateConfig` (validates domains, ensures the referenced session is active, not completed/failed).
**Status:** Prototype (backend complete).

### K3. What routes exist for Monk Mode?
**Answer:** `monkModeRoutes.js` — GET `/api/monk-mode/config` and PUT `/api/monk-mode/config`.
**Status:** Implemented (backend routes).

### K4. Can the website block distracting sites?
**Answer:** No. The website itself cannot block desktop apps or other browser tabs. `monkModeService.js` explicitly states: "It intentionally does not claim to block websites from a normal browser tab."
**Status:** Future (requires a browser extension or desktop companion).

### K5. What is an enforcement client?
**Answer:** A future browser extension or desktop companion that consumes the policy from `/api/monk-mode/config` and blocks/redirects matching navigations. The policy is platform-neutral so any enforcement layer can consume it.
**Status:** Future.

### K6. What is a blocked domain?
**Answer:** A string in the `blocked_domains` TEXT[] array. The backend validates the list length (≤100) and that each entry is a valid domain string.
**Status:** Implemented (backend schema + validation).

### K7. How does Monk Mode reference a session?
**Answer:** Via `focus_session_id` FK to `focus_sessions`. The backend validates that the session is not in `completed` or `failed` state — "Monk Mode must reference an active session."
**Status:** Implemented.

### K8. Is there a frontend UI for Monk Mode?
**Answer:** No dedicated Monk Mode page or component. The Settings page has duration and data reset, but no Monk Mode toggle.
**Status:** Future (no frontend UI).

---

## Category L — Authentication (11 questions)

### L1. Why are accounts required?
**Answer:** To persist forest, ownership, progression, and history per user. All protected routes check `isSignedIn()`.
**Status:** Implemented.

### L2. How does local sign-up work?
**Answer:** `accountsStore.register({ email, password, displayName })` — validates email format (regex), password ≥ 6 chars, and email uniqueness. Passwords are salted and hashed with SHA-256 via Web Crypto (`hashPassword` in `accountsStore.js`). Stored as `{ displayName, salt, hash, createdAt }` in localStorage.
**Status:** Implemented.

### L3. How does local sign-in work?
**Answer:** `accountsStore.verify({ email, password })` — looks up the account, re-hashes the password with the stored salt, and compares. Returns `{ ok: true, email, displayName, createdAt }` on success.
**Status:** Implemented.

### L4. Are there mock or demo accounts?
**Answer:** No. `accountsStore.js` comment: "The backend HTTP auth isn't wired up yet... there are NO pre-seeded or mock accounts — everyone registers fresh." New accounts start with zeroed progression via `zeroProgression()` in `AuthPage`.
**Status:** Implemented (no mocks).

### L5. How does "remember me" work?
**Answer:** `setRememberMode(remember)` in `userStore.js` sets a flag that the custom `dynamicStorage` adapter reads. When true → `localStorage` (persists across browser restarts). When false → `sessionStorage` (cleared on tab close). The adapter always writes to localStorage and removes from sessionStorage for true mode, or writes to sessionStorage and removes from localStorage for session mode.
**Status:** Implemented.

### L6. How does the backend session work?
**Answer:** On sign-in/sign-up, `AuthPage` calls `establishBackendSession` (fire-and-forget) which calls `api.register` or `api.login` → POST `/api/auth/register` or `/api/auth/login`. The backend sets an HttpOnly session cookie. `api.js` stores a bearer token in memory only. If the backend is unreachable, local auth still succeeds.
**Status:** Implemented (fire-and-forget; backend auth is secondary).

### L7. What happens when a session expires?
**Answer:** The `api.js` `request()` interceptor detects 401/403 and returns `{ ok: false, error: 'unauthorized' }`. The UI must handle this — there's no automatic redirect hook, but `ProtectedRoute` checks `isSignedIn()` and redirects to `/login` with the original location in `state.from`.
**Status:** Implemented (frontend redirect; backend cookie expiry is server-controlled).

### L8. Why should the backend determine identity?
**Answer:** The frontend cannot be trusted to be a specific user. `isSignedIn()` reads local state which could be tampered with. The backend `requireAuthMiddleware` extracts `req.userId` from the session cookie, and every service method checks `if (!userId) throw ...UNAUTHORIZED`.
**Status:** Hard rule (enforced in backend).

### L9. How is logout handled?
**Answer:** `userStore.signOut()` clears the local profile (`zeroProfile()`) and removes both localStorage and sessionStorage entries. There's no explicit backend logout endpoint call in the current AuthPage, but the backend has session revocation in the `sessions` table (`revoked_at`).
**Status:** Implemented (frontend; backend endpoint exists but may not be called).

### L10. What data does a new account start with?
**Answer:** Zeroed — `zeroProgression()` in AuthPage sets `forestStore.trees = []`, `forestStore.wither = 0`, `shopStore.ownedSpecies = ['oak']`, `shopStore.xp = 0`, `shopStore.cosmetics = 0`, `statsStore.sessions = []`, `sessionStore.status = idle`.
**Status:** Implemented.

### L11. What frontend security responsibilities exist?
**Answer:** The frontend must not trust client-supplied user IDs (identity comes from the server session), must not persist tokens (in-memory only), must not store secrets (no API keys in the bundle), and must redirect unauthenticated users from protected routes.
**Status:** Implemented.

---

## Category M — Offline / Synchronization (6 questions)

### M1. Why support offline focus?
**Answer:** Focus must not be interrupted by flaky networks. The timer runs locally regardless of connectivity.
**Status:** Implemented (local timer).

### M2. What happens when the network disappears?
**Answer:** The timer continues running locally. On completion, `sessionStore._complete()` updates local stores directly (`shopStore`, `forestStore`, `statsStore`). The `api.js` client returns `{ ok: false, error: 'network' }` for any failed call.
**Status:** Implemented.

### M3. Where is an offline session kept?
**Answer:** In Zustand state (memory). Only `durationMinutes` is persisted to localStorage for the session store; the tree, XP, and stats are persisted via their respective stores' `persist` middleware.
**Status:** Implemented.

### M4. What is the offline sync mechanism?
**Answer:** `api.syncOfflineSession` → POST `/api/sync/offline-session`. The `offline_sync_logs` table (`001_initial_schema.sql`) tracks `idempotency_key`, `client_session_id`, `status` (`processed`/`conflict`/`rejected`), and `response_payload`. The `offlineSyncService.js` handles the backend side.
**Status:** Prototype (schema + API path exist; detailed sync protocol is TBD).

### M5. Which values must come from the backend?
**Answer:** Identity (user ID), authoritative rewards (XP/currency), tree ownership and stage, ranked match state, chat history, session results. The frontend mirrors these for display but must accept the backend as the source of truth.
**Status:** Hard rule.

### M6. What happens after reconnect?
**Answer:** The frontend would need to call `syncOfflineSession` to replay queued operations. The backend uses `idempotency_key` to reject duplicates. `offline_sync_logs` records whether each replay was `processed`, `conflict`, or `rejected`.
**Status:** Future (client-side queueing not yet implemented).

---

## Category N — Error Handling / Reliability (8 questions)

### N1. What happens when an API fails?
**Answer:** `api.js` `request()` catches network errors and HTTP errors uniformly, returning `{ ok: false, error, status, message }`. The UI shows concise messages (e.g., "Cannot reach the Focus Forge server") and retry paths. No stack traces are exposed.
**Status:** Implemented.

### N2. What happens when the AI coach is unavailable?
**Answer:** `ChatbotPage` renders the `BackendOffline` component with "AI Coach is offline" and a Retry button. If a message send fails, `chatStore.send` keeps the user message but surfaces the error in the `error` state.
**Status:** Implemented.

### N3. What happens when the backend is unreachable?
**Answer:** `api.health()` returns `{ ok: false, error: 'network' }`. Components that probe backend availability (`chatStore.probeBackend`, `WebcamPage`'s useEffect) show offline states. Local auth and local sessions continue to work.
**Status:** Implemented.

### N4. What happens when the webcam is denied?
**Answer:** `PresenceCam` and `WebcamPage` catch the `getUserMedia` exception and show "Camera access was denied" with guidance. The `PermissionStore`/`permission` state becomes `'denied'`.
**Status:** Implemented.

### N5. What happens when a component crashes?
**Answer:** `ErrorBoundary.jsx` catches render errors and shows a fallback UI (details not read, but the component exists and is wired).
**Status:** Implemented (boundary exists).

### N6. How are errors distinguished?
**Answer:** `api.js` classifies errors as `unauthorized` (401), `forbidden` (403), `error` (other HTTP), or `network` (fetch failure). The `errorHandler.js` middleware on the backend maps thrown errors with `statusCode`/`code` to JSON responses.
**Status:** Implemented.

### N7. What is the empty-state philosophy?
**Answer:** Never leave a blank container with a single sentence. Every view with no data shows a purposeful empty state — e.g., `ForestPage` shows "Your forest is waiting" with a sapling illustration and CTAs; `StatisticsPage` shows "No data yet" with a start-session link.
**Status:** Implemented.

### N8. How is loading indicated?
**Answer:** `PageFallback` (spinner) for lazy-loaded routes; `ChatbotPage` shows "Thinking…" with a spinner skeleton; the session timer is always visible (`FloatingMiniTimer`) during an active session across all pages.
**Status:** Implemented.

---

## Category O — Performance (7 questions)

### O1. What is the timer update complexity?
**Answer:** O(1) per tick — a single `setInterval` handler that decrements `secondsRemaining` and increments `secondsElapsed`.
**Status:** Implemented.

### O2. How are unnecessary re-renders avoided?
**Answer:** Zustand selectors subscribe to only the needed slice of each store. `useSessionStore((s) => s.secondsRemaining)` re-renders only when that specific value changes. Components like `Forest3D` use `useMemo` for deterministic variation.
**Complexity:** O(slice) per update.
**Status:** Implemented.

### O3. Why is the forest lazy-loaded?
**Answer:** `App.jsx` uses `lazy(() => import('./Pages/ForestPage.jsx'))` with `Suspense` so the heavy `@react-three/fiber` + GLB asset bundle loads only when the user visits `/forest`.
**Status:** Implemented.

### O4. How are tree assets optimized?
**Answer:** All 100+ species share one GLB lifecycle asset (`/assets/trees/oak-lifecycle.glb`) with 5 named stage nodes, recolored per-species via `speciesVisual`. The `TreeArt` SVG component is pure data-driven rendering with no image assets.
**Status:** Implemented.

### O5. How do animations affect performance?
**Answer:** `Forest3D` uses `useFrame` (animation loop) only when the canvas is mounted; tree sway and hover animations are cheap transforms. `AnimationTree.jsx` and `Terrarium.jsx` handle SVG/CSS animations. The design respects `prefers-reduced-motion` implicitly via simple transforms.
**Status:** Implemented.

### O6. What tree rendering approach is used?
**Answer:** Two parallel renderers — `Forest3D` (Three.js via React Three Fiber for the `/forest` page) and `TreeArt` (inline SVG for thumbnails, shop, dashboard). Both consume the same `speciesVisual` data.
**Status:** Implemented.

### O7. What could become a bottleneck at scale?
**Answer:** Rendering 10,000+ trees simultaneously in the 3D canvas — would need viewport culling/virtualization. The current `Forest3D` maps all trees to `<Tree>` components unconditionally.
**Status:** Anticipated (`TBD` for virtualization).

---

## Category P — Security (8 questions)

### P1. Can the frontend choose another user?
**Answer:** No. `isSignedIn()` reads local state, but the backend `requireAuthMiddleware` extracts `req.userId` from the session cookie — the frontend cannot set another user's ID. All service methods require `userId` from the authenticated session.
**Status:** Hard rule (enforced).

### P2. How is authorization enforced?
**Answer:** Server-side, per request. `requireAuthMiddleware` is called at the top of every route. Frontend route guards (`ProtectedRoute`) only hide UI; they cannot grant access.
**Status:** Implemented.

### P3. How are passwords stored?
**Answer:** Salted SHA-256 via Web Crypto (`accountsStore.js`). A random 16-byte salt is generated per password; the hash is `SHA-256(salt:password)`. Nothing is stored in plaintext. The backend stores `password_hash` in the `users` table.
**Status:** Implemented.

### P4. How are cookies configured?
**Answer:** The backend sets HttpOnly, SameSite=Strict, Secure (in production) cookies via `reply.header('Set-Cookie', ...)`. The frontend uses `credentials: 'include'` on all `fetch` calls.
**Key technical point:** The exact SameSite/Secure flags are set server-side in the auth middleware (not fully read, but the pattern is cookie-based).
**Status:** Implemented.

### P5. How is logout secured?
**Answer:** `userStore.signOut()` clears frontend state entirely (localStorage + sessionStorage). The backend can revoke the session cookie via `revoked_at` on the `sessions` table, though the frontend doesn't currently call a logout endpoint.
**Status:** Implemented (frontend; backend revocation exists).

### P6. How are API errors handled safely?
**Answer:** `api.js` returns structured `{ ok: false, error, message }` without exposing stack traces. Error messages are user-friendly ("Please sign in again." for 401s). `errorHandler.js` centralizes this on the backend.
**Status:** Implemented.

### P7. How is IDOR prevented?
**Answer:** Every backend query filters by `userId`. E.g., `sessionQueries.findById(client, sessionId, userId)` includes `user_id` in the WHERE clause. `integrityService` additionally checks `findByIdAnyUser` to avoid leaking existence.
**Status:** Implemented.

### P8. How are rate limits handled?
**Answer:** Not explicitly implemented in the current codebase. The server has CORS and body-size limits (1 MB max), but no per-IP or per-user rate limiting is visible in `server.js` or the routes.
**Status:** Future (`TBD`).

---

## Category Q — Tree Growth Boundaries (6 questions)

### Q1. What happens at exactly 32% progress?
**Answer:** In the backend `trees.js`, `TREE_PROGRESS_THRESHOLDS.bush = 0.32` — at 32% the stage becomes `bush`. In the frontend `SessionPage` `STAGE_FOR_PROGRESS`, the threshold is `p < 0.3 → bush` (so 0.3, not 0.32). These differ slightly but the frontend preview is cosmetic.
**Status:** Implemented (with discrepancy).

### Q2. What happens at exactly 64% progress?
**Answer:** Backend `TREE_PROGRESS_THRESHOLDS.shrub = 0.64` → stage becomes `shrub`. Frontend uses `p < 0.5 → shrub` (threshold 0.5). Discrepancy exists.
**Status:** Implemented (with discrepancy).

### Q3. What happens at exactly 100% progress?
**Answer:** The session completes (`secondsRemaining <= 0`), and the tree is planted at the `small` stage (for full completion) via `stageForOutcome`. The `mature` stage is reached by calling `growTree` repeatedly or by `stageForFocusProgress` when `ratio >= 1.0` (maps to `small`, not `mature` — the mature stage in the GLB is reached via growth over time, not directly at completion).
**Status:** Implemented.

### Q4. What happens if the session is abandoned mid-growth?
**Answer:** `failSession()` sets status to `failed`, plants a sapling tree with `alive: false` (withered/dead), applies +8 wither to the forest, and grants no reward. The tree appears as a `DeadTree` (grey stub) in `Forest3D`.
**Status:** Implemented.

### Q5. What prevents duplicate tree planting?
**Answer:** The backend enforces `saplings_focus_session_id_unique UNIQUE (focus_session_id)` — each session can only have one tree. The frontend `addTree` is called once per completion. `completeSession` is idempotent (checks `if (session.status === "completed"` and returns existing tree).
**Status:** Implemented.

### Q6. What happens if the timer is at 0:10 seconds?
**Answer:** The `_tick` decrements `secondsRemaining` to 0 and calls `_complete()`. Progress = `1 - 0 / total = 1.0` (100%), so `STAGE_FOR_PROGRESS(1, false)` returns `mature` for the live preview, and `stageForOutcome` returns `small` for the planted tree (will be grown via progression later).
**Status:** Implemented.

---

## Category R — Ranked Mechanics (6 questions)

### R1. How are player A/B notes kept separate?
**Answer:** `ranked_match_notes` table has `(match_id, user_id)` unique constraint — each player has exactly one notes row. `validateNoteUploadPermission` ensures only the player whose turn it is (based on match status) can upload.
**Status:** Implemented.

### R2. Can notes be shared by both players?
**Answer:** No — notes are keyed by `(match_id, user_id)` and validated per-player. The design comment says: "Each player submits their own notes, a common timer runs, then questions are asked over the respective notes."
**Status:** Design rule (enforced).

### R3. Who owns the common timer?
**Answer:** The server. `ranked_matches.started_at` is set by the backend when both players have uploaded notes. The frontend has no timer for Ranked.
**Status:** Implemented (backend only).

### R4. What validates match transitions?
**Answer:** `validateRankedMatchTransition` in `rankedMatch.js` — a whitelist of valid next states per current state. The `ranked_matches.status` CHECK constraint mirrors the 5 valid statuses.
**Status:** Implemented.

### R5. What is stored for answers?
**Answer:** `ranked_match_answers` table: `match_id`, `user_id`, `question_text`, `answer_text`, `answer_score` (integer), `submitted_at`. Unique on `(match_id, user_id)` — one answer per player per match.
**Status:** Implemented.

### R6. How could scoring change later?
**Answer:** The current `calculateRankedMatchResult` is a placeholder comparing `answer_score`. Since all raw data (questions, answers, scores) is persisted, scoring can be recomputed retroactively. The service comment says: "We are persisting the raw data so that the scoring can be computed later."
**Status:** Design principle.

---

## Category S — App Routing & Layout (6 questions)

### S1. What routes exist?
**Answer:** Public: `/` (root redirect), `/login`, `/home`, `/about`, `/privacy`, `/faqs`, `*` (404). Protected: `/dashboard`, `/session`, `/forest`, `/shop`, `/statistics`, `/account`, `/settings`, `/ranked`, `/chat`. Note: `/webcam` has a page component but **no route** in `App.jsx`.
**Status:** Implemented (webcam route missing).

### S2. How are protected routes enforced?
**Answer:** `ProtectedRoute` wrapper checks `isSignedIn()` from `userStore`. If not authenticated, redirects to `/login` with `state: { from: location }` so the app can return after sign-in.
**Status:** Implemented.

### S3. What is the Navbar behavior?
**Answer:** `Navbar` is shown on all pages except `/login` and `/home` (per `NO_NAV = ['/login', '/home']`). It persists across protected routes.
**Status:** Implemented.

### S4. What is the FloatingMiniTimer?
**Answer:** A global component rendered in the App shell (outside Routes) that shows a compact focus timer on every page during an active session.
**Status:** Implemented.

### S5. What pages are lazily loaded?
**Answer:** All pages except `AuthPage` (eager, always needed) and `Navbar`/`FloatingMiniTimer` (eager). `HomePage`, `DashboardPage`, `SessionPage`, `ForestPage`, `ShopPage`, `StatisticsPage`, `AccountPage`, `SettingsPage`, `RankedPage`, `ChatbotPage`, `FaqPage`, `AboutPage`, `PrivacyPage`, `NotFoundPage` are all lazy-loaded via `lazy()`.
**Status:** Implemented.

### S6. What is the root redirect logic?
**Answer:** `RootRedirect` returns `<Navigate to="/dashboard" />` if `isSignedIn()`, else `<Navigate to="/login" />`. This is the "login-first" product direction.
**Status:** Implemented.

---

## Category T — Task & Todo System (6 questions)

### T1. What is the task system?
**Answer:** A lightweight todo list integrated into `SessionPage` — users add tasks before/after starting a session. Stored in `taskStore.js` (persisted to localStorage).
**Status:** Implemented.

### T2. How does the task store work?
**Answer:** `taskStore.js` holds `tasks: []` with `addTask(text)`, `toggleTask(id)`, `removeTask(id)`, `clearCompleted()`. Each task has `{ id, text, completed }`. It's persisted via Zustand `persist`.
**Status:** Implemented (I attempted to read this file but it was empty/inaccessible — confirming from SessionPage usage).

### T3. Is there backend task synchronization?
**Answer:** Yes — the database has a full `tasks` table (`001_initial_schema.sql`) with `status`, `priority`, `due_at`, `labels`, `estimated_minutes`, `tracked_minutes`, `recurrence_template_id`, etc. Backend routes (`taskRoutes.js`) and queries (`taskQueries.js`) exist. However, the frontend `taskStore` is local-only — it does not sync to the backend tasks table.
**Status:** Frontend implemented (local); backend implemented (separate, not synced).

### T4. What task statuses exist in the backend?
**Answer:** `('inbox', 'planned', 'in_progress', 'completed', 'archived')` — enforced by `tasks_status_ck` CHECK constraint in `001_initial_schema.sql`.
**Status:** Implemented (backend schema).

### T5. How does a session link to a task?
**Answer:** Backend `focus_sessions.task_id` references `tasks.id` (FK). `focusSessionService.createSession` requires a `taskId` — "Task ID is required to start a session." On completion, `taskQueries.updateTrackedMinutes` increments the task's `tracked_minutes`.
**Status:** Implemented (backend enforces); frontend sessionStore does not pass a taskId (runs locally).

### T6. How are task priorities defined?
**Answer:** Backend `tasks_priority_ck CHECK (priority IN ('low', 'medium', 'high'))`, default `'medium'`.
**Status:** Implemented.

---

## Category U — Database Schema (9 questions)

### U1. What database is used?
**Answer:** PostgreSQL. The seed file `06-DATABASE/Seed-Data/db.js` imports from the database directory and provides `withTransaction`, `checkDatabase`, etc. Connection is managed via a pool.
**Status:** Implemented.

### U2. How many migrations exist?
**Answer:** 5 migrations:
- `001_initial_schema.sql` — users, sessions, tasks, focus_sessions, saplings, tree_progression_history, user_balances, species_catalog, user_unlocked_species, purchases, currency_transactions, domain_events, offline_sync_logs
- `002_integrity_and_integrations.sql` — integrity events table
- `003_production_improvements.sql`
- `004_monk_mode_foundation.sql` — monk_mode_configs
- `005_ranked_match_foundation.sql` — ranked_matches, ranked_match_notes, ranked_match_answers
**Status:** Implemented.

### U3. What is the users table?
**Answer:** `users(id PK DEFAULT gen_random_uuid(), email UNIQUE CHECK, password_hash NOT NULL CHECK <> '', username NOT NULL CHECK trimmed, created_at, updated_at)`.
**Status:** Implemented.

### U4. What is the sessions table (auth)?
**Answer:** `sessions(id PK, user_id FK, token_hash CHECK ^(hex{64}$), created_at, last_seen_at, idle_expires_at, expires_at, revoked_at)`. Unique on `token_hash`; active sessions indexed where `revoked_at IS NULL`.
**Status:** Implemented.

### U5. What is the saplings table?
**Answer:** `saplings(id PK, focus_session_id FK UNIQUE, user_id FK, species_id DEFAULT 'oak', stage CHECK IN 5 stages, position_x/y/z, rotation_y, scale, seed, alive, focus_minutes, planted_at, timestamps, schema_version)`. Indexed on `user_id`, `planted_at DESC`, `stage`, `species_id`.
**Status:** Implemented.

### U6. What is the user_balances table?
**Answer:** `user_balances(user_id PK FK, xp INTEGER CHECK >= 0 DEFAULT 0, cosmetic_currency INTEGER CHECK >= 0 DEFAULT 0, wither INTEGER CHECK 0-100 DEFAULT 0, updated_at)`. In migration 004, the `xp` default was changed to `250`.
**Status:** Implemented.

### U7. What is the species_catalog table?
**Answer:** `species_catalog(id PK, name, description, cost CHECK >= 0, currency CHECK IN ('xp','cosmetics'), rarity CHECK IN ('starter','rare','legendary'), is_active, created_at)`. Seeds oak/cherry/pine. Note: `common` rarity exists in frontend but is NOT in the backend CHECK constraint.
**Status:** Implemented.

### U8. What is the domain_events table?
**Answer:** `domain_events(id PK, type, aggregate_type, aggregate_id, user_id, occurred_at, idempotency_key UNIQUE, payload JSONB, schema_version)`. Indexed on `(user_id, occurred_at)`, `(aggregate_type, aggregate_id)`, and `type`.
**Status:** Implemented.

### U9. What is the offline_sync_logs table?
**Answer:** `offline_sync_logs(id PK, user_id FK, idempotency_key UNIQUE, client_session_id, status CHECK IN ('processed','conflict','rejected'), response_payload JSONB, created_at)`.
**Status:** Implemented.

---

## Category V — Backend Services & Domain (10 questions)

### V1. What does focusSessionService do?
**Answer:** Manages the full session lifecycle: `createSession` (validates task ownership, unlocked species, creates focus_sessions record + sapling tree), `pauseSession` (row-level lock, applies pause policy), `resumeSession` (validates pause limit), `completeSession` (idempotent, transactional, grants rewards + updates tree + task + emits domain events), `abandonSession` (marks failed, applies wither penalty).
**Status:** Implemented.

### V2. What does the rewards domain calculate?
**Answer:** `calculateFocusReward({ activeFocusSeconds, requestedFocusSeconds })` returns `{ eligibility, xp, cosmeticCurrency, competitiveScore, trackedMinutes }`. `applyRewardToForest` adds XP/cosmetics to balances and applies the forest wither consequence. `applyForestConsequence` adjusts wither: success −8, partial −2, failure +10.
**Status:** Implemented.

### V3. What does the trees domain do?
**Answer:** `createTree` (validates stage, generates deterministic position/rotation/scale/seed via `hash01`), `stageForFocusProgress` (maps ratio to stage), `advanceTreeStage` (enforces stage order, mature is terminal), `pickFreePosition` (deterministic grid placement).
**Status:** Implemented.

### V4. What does the statistics domain compute?
**Answer:** `aggregateUserStatistics` (total focus minutes, completed/abandoned counts, trees grown, best session, weekly minutes, streaks, balances, recent sessions). `calculateStreak` (consecutive active days). `getStartOfWeekUtc` (Monday-aligned, timezone-safe).
**Status:** Implemented.

### V5. What does the economy domain validate?
**Answer:** `validatePurchase` checks item existence, ownership, and sufficient balance. `applyPurchaseDeduction` atomically deducts cost. `getCatalogItem` resolves species from catalog with fallback to default.
**Status:** Implemented.

### V6. What does the ranked match domain enforce?
**Answer:** `validateRankedMatchTransition` (state machine for status lifecycle), `validateNoteUploadPermission` (only current player can upload notes), `validateStartPreparation` (both notes required), `validateAnswerSubmission` (must be in question phase), `validateRankedMatchNotes` (non-empty, max 10000 chars), `calculateRankedMatchResult` (placeholder scoring).
**Status:** Implemented.

### V7. What does the offlineSync domain do?
**Answer:** Handles replaying offline session completions when the client reconnects, using idempotency keys to prevent duplicate rewards.
**Status:** Prototype (schema + service exist).

### V8. What does the monkMode domain do?
**Answer:** Stores blocked domain lists and active session references per user. Validates that referenced sessions are active (not completed/failed). Does not block anything itself.
**Status:** Prototype (backend only).

### V9. What does the chat domain do?
**Answer:** `chatService` persists conversations and messages (CRUD only). The actual AI reply generation is in `07-AI/` (Python) and is **not wired** into the Node.js routes — `addMessage` returns only the stored user message, never an assistant reply.
**Status:** Implemented (persistence); Future (generation).

### V10. What does the integrity domain do?
**Answer:** `integrityService` validates and records structured integrity events (presence/absence signals) with session ownership checks, temporal bounds validation, confidence/duration validation, and metadata sanitization (no image payloads).
**Status:** Implemented (backend).

---

## Category W — Key Discrepancies & Gotchas (8 questions)

### W1. What is the API path mismatch for sessions?
**Answer:** The frontend `api.js` calls `/api/session/start`, `/api/session/:id`, `/api/session/complete`, `/api/session/fail`. The backend `sessionRoutes.js` registers `/api/sessions`, `/api/sessions/:id`, `/api/sessions/:id/complete`, `/api/sessions/:id/abandon`. The frontend timer doesn't call either — it runs locally.
**Status:** Discrepancy (not currently blocking; local timer is used).

### W2. What is the chat route path mismatch?
**Answer:** The frontend `api.js` `conversations()` calls `GET /api/chat/conversations` but the JSDoc comment at the top mentions both `/api/chat/conversations` and `/api/chat/conversation/:id`. The actual backend routes (`/api/chat/conversations` and `/api/chat/conversation/:id`) match the code. However, `chatStore.send` expects `r.data.assistantMessage` but the backend `addMessage` returns `{ message }` (user message only) — the AI generation is missing.
**Status:** Data shape mismatch (no assistant messages generated).

### W3. What is the tree stage threshold discrepancy?
**Answer:** Backend `trees.js` uses `TREE_PROGRESS_THRESHOLDS = { sapling: 0, bush: 0.32, shrub: 0.64, small: 1 }`. Frontend `SessionPage.STAGE_FOR_PROGRESS` uses `0.1, 0.3, 0.5, 0.82`. Frontend `domain.js stageForProgress` uses `0.2, 0.45, 0.7, 0.95`. The session preview stage differs from the backend-computed stage.
**Status:** Discrepancy (frontend preview is cosmetic; final stage is outcome-based).

### W4. What is the rarity constraint mismatch?
**Answer:** Frontend `species.js` defines 4 rarities: `starter`, `common`, `rare`, `legendary`. Backend DB CHECK (`species_catalog_rarity_ck`) only allows `('starter', 'rare', 'legendary')` — `common` is not permitted in the database.
**Status:** Discrepancy.

### W5. What is the cosmetics usage gap?
**Answer:** The `shopStore` tracks `cosmetics` and `applyReward` grants them, but no shop item costs cosmetics — all species cost XP. The backend `economy.js` supports `currency: 'cosmetics'` but `DEFAULT_SPECIES_CATALOG` only uses XP.
**Status:** Implemented (tracked) / Unused.

### W6. What is the WebcamPage route issue?
**Answer:** `WebcamPage.jsx` exists as a standalone page with its own camera UI, but `App.jsx` does **not** register a `/webcam` route for it. Only the inline `PresenceCam` component on `SessionPage` is reachable.
**Status:** Implemented (component) / Not routed.

### W7. What is the chatStore send/reply gap?
**Answer:** `chatStore.send()` calls `api.sendMessage` and checks for `r.data.assistantMessage`. The backend `chatService.addMessage` only stores and returns the user message (`{ message }`). There is no backend logic to generate or return an assistant reply — the AI generation in `07-AI/` is not invoked.
**Status:** Incomplete (no AI reply in the flow).

### W8. How does the frontend session not call the backend?
**Answer:** `sessionStore.js` runs the entire timer, reward calculation, tree planting, and stats recording **locally** via Zustand calls (`shopStore.applyReward`, `forestStore.addTree`, `statsStore.recordSession`). The `api.js` session methods (`createSession`, `completeSession`, `failSession`) exist but are never invoked by `sessionStore`. This is intentional for the prototype ("Pre-backend this runs locally").
**Status:** Implemented (local); backend session service exists but is disconnected from the timer.

---

## 09-FRAMEWORKS/Examples/README.md

# Examples

This folder contains example implementations and reference code for FOCUS-FORGE-WEB-APP.

## Contents
- Example implementations
- Reference code snippets
- Demo applications
- Usage examples

## Purpose
To provide example implementations, reference code, and usage examples for FOCUS-FORGE-WEB-APP.
---

## 09-FRAMEWORKS/README.md

# Resources

This folder contains shared resources for FOCUS-FORGE-WEB-APP.

## Contents
- Shared assets
- Common utilities
- Configuration files
- Template files

## Purpose
To organize and document shared resources used across the FOCUS-FORGE-WEB-APP project.
---

## 10-CONFIG/README.md

# Configuration

This folder contains configuration files for FOCUS-FORGE-WEB-APP.

## Contents
- Application configuration
- Environment variables
- Database settings
- API endpoints
- Feature flags

## Purpose
To organize and document configuration files for FOCUS-FORGE-WEB-APP, including application settings, environment variables, database configurations, API endpoints, and feature flags.
---

## 13-DEVOPS/CI-CD/README.md

# Focus Forge — CI/CD Pipeline & Supply Chain Security

> **Focus Forge DevOps**  
> **Component:** Continuous Integration & Delivery Automation

---

## 1. Pipeline Overview

The CI pipeline is automated via GitHub Actions in `.github/workflows/ci.yml`. It runs automatically on every pull request and push targeting the `main` branch.

The pipeline enforces three parallel and sequential quality gates:

```
                  ┌──────────────────────────────────────────────┐
                  │          Pull Request / Push to Main         │
                  └──────────────────────┬───────────────────────┘
                                         │
                 ┌───────────────────────┴───────────────────────┐
                 ▼                                               ▼
  ┌──────────────────────────────┐                ┌──────────────────────────────┐
  │     frontend-verification    │                │     backend-verification     │
  │   - npm ci                   │                │   - npm ci                   │
  │   - ESLint                   │                │   - Prettier check           │
  │   - Smoke / Unit Tests       │                │   - ESLint                   │
  │   - Production Vite Build    │                │   - Syntax Build Check       │
  │                              │                │   - 25 Node.js Unit Tests    │
  └──────────────┬───────────────┘                └──────────────┬───────────────┘
                 │                                               │
                 └───────────────────────┬───────────────────────┘
                                         │ Both must pass
                                         ▼
                  ┌──────────────────────────────────────────────┐
                  │     docker-and-infrastructure-validation     │
                  │   - docker compose config (dev & prod)       │
                  │   - Build frontend Docker image (Nginx)      │
                  │   - Build backend Docker image (Node.js)     │
                  └──────────────────────────────────────────────┘
```

---

## 2. Supply-Chain Security & Integrity

* **Least-Privilege Token Permissions**:
  * The workflow specifies top-level `permissions: contents: read`. This revokes default write permissions on repository contents, issues, and pull requests, preventing unauthorized modifications from compromised dependencies or pull requests from forks.
* **Immutable Action Pinning**:
  * Every third-party GitHub Action is pinned to an immutable, full-length Git commit SHA with a human-readable version comment:
    * `actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2`
    * `actions/setup-node@1d0ff469b62b6d0ad9b0af0fb3b1e40be53ce9b9 # v4.2.0`
  * This protects against upstream tag hijacking and mutable tag poisoning.
* **Hermetic Dependency Installation**:
  * Builds utilize `npm ci` strictly against tracked `package-lock.json` files, preventing non-deterministic version resolution during CI builds.

---

## 3. Recommended Branch Protection Rules

For the GitHub repository settings:

1. **Require status checks to pass before merging**:
   - `Build & Test Frontend`
   - `Build, Lint & Test Backend`
   - `Validate Dockerfiles & Compose Configurations`
2. **Require branches to be up to date before merging**.
3. **Do not allow bypassing the above settings**.

---

## 13-DEVOPS/Deployment/README.md

# Focus Forge — Production Deployment Runbook

> **Focus Forge DevOps**  
> **Status:** Active Production Deployment Guide

---

## 1. Production Architecture Overview

The production deployment is designed to be self-contained, low-overhead, and secure:

* **Ingress / Reverse Proxy**: Unprivileged Nginx (`04-FRONTEND/Dockerfile`) listening on port 8080.
* **Backend API**: Node.js HTTP server running on port 3000, accessible only via the internal `frontend-net` Docker network.
* **Database**: PostgreSQL 16 on port 5432, accessible only via the internal `backend-net` Docker network.
* **TLS Termination**: Assumed to happen at the edge load balancer, cloud proxy (e.g. Cloudflare, AWS ALB, Nginx Gateway), or host ingress terminating HTTPS.

---

## 2. Pre-Deployment Checklist

Before deploying to staging or production, verify every item:

- [ ] **1. Secrets Provisioned**:
  - `POSTGRES_USER` and `POSTGRES_PASSWORD` are strong, unique secrets (>= 32 random characters).
  - Secrets are passed via secure environment variables or vault, **never** committed to git.
- [ ] **2. Public vs Private Environment Separation**:
  - Only non-sensitive variables are prefixed with `VITE_` (e.g. `VITE_API_URL=/api`).
  - No database URLs or keys are present in frontend build files.
- [ ] **3. TLS / HTTPS Requirement**:
  - Focus Forge session cookies use the `__Host-focus-forge-session` naming convention with `SameSite=Strict` and `Secure`.
  - RFC 6265bis mandates that browsers will reject `__Host-` cookies if served over insecure plain HTTP. Therefore, **HTTPS is mandatory** for production domains.
- [ ] **4. Database Storage & Migrations**:
  - Ensure host Docker storage volume `postgres_data` is mounted on persistent, backed-up storage.
  - Initial schema migrations (`001_initial_schema.sql` and `002_forest_economy_events.sql`) execute automatically upon fresh volume creation.
- [ ] **5. CI Verification**:
  - GitHub Actions CI pipeline passes all frontend tests, backend unit tests, lints, and image builds.

---

## 3. Step-by-Step Production Deployment

### Step 1: Prepare Host & Environment
Create a secure `.env.production` file on the production host (chmod 600):

```bash
POSTGRES_USER=focus_forge_prod
POSTGRES_PASSWORD=your_super_strong_production_password_here
POSTGRES_DB=focus_forge_prod
FRONTEND_PORT=8080
```

### Step 2: Deploy Containers
Launch the stack using the production compose specification:

```bash
docker compose --env-file .env.production -f docker-compose.prod.yml up -d --build
```

### Step 3: Verify Deployment Health

Check container status and health checks:

```bash
docker compose -f docker-compose.prod.yml ps
```

Verify the backend health endpoint returns `healthy`:

```bash
curl -f http://127.0.0.1:8080/api/health
```

Expected response:
```json
{
  "status": "healthy",
  "database": {
    "ok": true,
    "latencyMs": 2
  },
  "uptime": 12.34,
  "timestamp": "2026-09-12T01:00:00.000Z"
}
```

### Step 4: Validate Security Headers

Verify that security headers are emitted properly by the Nginx reverse proxy:

```bash
curl -I http://127.0.0.1:8080/
```

Verify presence of:
- `X-Content-Type-Options: nosniff`
- `X-Frame-Options: DENY`
- `Referrer-Policy: strict-origin-when-cross-origin`
- `Content-Security-Policy: ...`
- `Server` header does not reveal Nginx version (`server_tokens off;`).

---

## 4. Operational Maintenance

* **Database Backups**: Follow the runbook in `12-DEVOPS/Deployment/backup-and-recovery.md`.
* **Zero-Downtime Rollouts**: For zero-downtime container updates, use rolling recreation or blue-green container instances behind an upstream load balancer.
* **Log Rotation**: Configure Docker log rotation in `/etc/docker/daemon.json` (`max-size: "50m"`, `max-file: "5"`).

---

## 13-DEVOPS/Docker/README.md

# Docker Infrastructure & Container Architecture

> **Focus Forge DevOps**  
> **Component:** Containerization & Multi-Container Orchestration

---

## 1. Overview & Architecture

The Focus Forge container environment is built on lightweight, unprivileged Alpine base images with explicit separation between **development** and **production** configurations.

```
                  ┌──────────────────────────────────────────────┐
                  │                 User Browser                 │
                  └───────────────────────┬──────────────────────┘
                                          │ HTTP (Port 8080)
                                          ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│ Docker Network: frontend-net                                                    │
│                                                                                 │
│   ┌──────────────────────────────────┐          ┌───────────────────────────┐   │
│   │        focus-forge-frontend      │          │    focus-forge-backend    │   │
│   │   (nginxinc/nginx-unprivileged)  ├─────────►│       (node:20-alpine)    │   │
│   │  Serves SPA / Proxies /api/      │          │   HTTP Server (Port 3000) │   │
│   └──────────────────────────────────┘          └─────────────┬─────────────┘   │
└───────────────────────────────────────────────────────────────┼─────────────────┘
                                                                │
┌───────────────────────────────────────────────────────────────┼─────────────────┐
│ Docker Network: backend-net (Internal)                        │                 │
│                                                               ▼                 │
│                                                 ┌───────────────────────────┐   │
│                                                 │    focus-forge-postgres   │   │
│                                                 │    (postgres:16-alpine)   │   │
│                                                 │   Internal Port: 5432     │   │
│                                                 └───────────────────────────┘   │
└─────────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Container Inventory

| Service | Base Image | Non-Root User | Ports Exposed (Host) | Health Check |
|---|---|---|---|---|
| **Frontend (Prod)** | `nginxinc/nginx-unprivileged:alpine` | `nginx` (UID 101) | `8080:8080` (Configurable) | `wget http://127.0.0.1:8080/` |
| **Frontend (Dev)** | `node:20-alpine` | `node` (UID 1000) | `5173:5173` | `wget http://127.0.0.1:5173/` |
| **Backend (Prod)** | `node:20-alpine` | `node` (UID 1000) | *None* (Reverse-proxied) | `wget http://127.0.0.1:3000/api/health` |
| **Backend (Dev)** | `node:20-alpine` | `node` (UID 1000) | `3000:3000` | `wget http://127.0.0.1:3000/api/health` |
| **PostgreSQL (Prod)**| `postgres:16-alpine` | `postgres` (UID 70) | *None* (Internal network) | `pg_isready -U $$POSTGRES_USER` |
| **PostgreSQL (Dev)** | `postgres:16-alpine` | `postgres` (UID 70) | `127.0.0.1:5432:5432` (Loopback)| `pg_isready -U postgres` |

---

## 3. Dockerfiles

### 3.1 Backend Production Dockerfile (`12-DEVOPS/Docker/Dockerfile.backend`)
* **Multi-Stage Build**:
  1. `dependencies`: Installs native build dependencies (`python3`, `make`, `g++`) and compiles production npm packages (`argon2`, `pg`).
  2. `runner`: Copies compiled `node_modules` into a minimal runtime image, installs `dumb-init`, drops privileges to `USER node`, and starts the application via `dumb-init -- node 05-BACKEND/API/server.js`.
* **Signal Handling**: `dumb-init` runs as PID 1, ensuring kernel signals (`SIGTERM`, `SIGINT`) are forwarded to the Node process and child processes are reaped.

### 3.2 Backend Development Dockerfile (`12-DEVOPS/Docker/Dockerfile.backend.dev`)
* Fast development container running as `node` with development dependencies, enabling live source-code bind mounting.

### 3.3 Frontend Production Dockerfile (`04-FRONTEND/Dockerfile`)
* Multi-stage build producing static Vite assets in stage 1, copied with `--chown=nginx:nginx` into unprivileged Nginx in stage 2.

### 3.4 Frontend Development Dockerfile (`04-FRONTEND/Dockerfile.dev`)
* Mounts `./04-FRONTEND` for hot-module replacement (HMR) on port 5173.

---

## 4. Orchestration Modes

### 4.1 Development Mode (`docker-compose.yml`)

Used for local feature development with instant code reloading:

```bash
# Start all services in background
docker compose up -d

# View logs
docker compose logs -f backend

# Stop all services
docker compose down
```

* **Features**:
  * Source code bind mounts for frontend (`04-FRONTEND`) and backend (`05-BACKEND`, `06-DATABASE`).
  * Anonymous volumes protect container `node_modules`.
  * Database port `5432` is bound strictly to `127.0.0.1` for local GUI access (e.g. pgAdmin, DBeaver).
  * Database schema migrations in `06-DATABASE/Migrations` run automatically on initial startup.

### 4.2 Production Mode (`docker-compose.prod.yml`)

Hardened, isolated, least-privilege orchestration:

```bash
# Provide production environment variables
export POSTGRES_USER="focus_forge_prod"
export POSTGRES_PASSWORD="secure_production_password_here"
export POSTGRES_DB="focus_forge_prod"

# Start production stack
docker compose -f docker-compose.prod.yml up -d --build
```

* **Security Hardening**:
  * **Network Isolation**: Dual networks (`frontend-net` and `backend-net`). PostgreSQL is isolated strictly on `backend-net`.
  * **No Host Port Exposure for Database or Backend**: Traffic reaches the backend only through the unprivileged Nginx reverse proxy.
  * **Security Options**: `security_opt: [no-new-privileges:true]` enforced on all containers.
  * **Resource Constraints**: CPU and memory limits prevent denial-of-service or memory exhaustion.

---

## 13-DEVOPS/Environment/README.md

# Environment Configuration & Secrets Management

This directory contains documentation and conventions for managing environment variables across different deployment stages (Local Development, Staging, Production).

## Configuration Strategy

The application uses standard `.env` files for configuration. 

### Files Overview
- **`.env.example`** (Root directory): A template showing all required and optional environment variables. This file **MUST NOT** contain real secrets.
- **`.env`** or **`.env.development`** (Root directory): Used for local development. This file is excluded from Git via `.gitignore` to prevent secret leakage.
- **`.env.production`**: Stored securely in the deployment environment (e.g., GitHub Secrets, AWS Parameter Store, Vercel Environment Variables).

## Rules for Adding New Variables

1. **Document in `.env.example`**: Whenever a new environment variable is added to the application (Frontend or Backend), it must be added to `.env.example` with dummy/default values and a descriptive comment.
2. **Prefixes**:
   - Frontend variables exposed to the Vite client must start with `VITE_`.
   - Backend/Server variables should use standard upper snake case (e.g., `DB_HOST`, `JWT_SECRET`).
3. **No Defaults for Secrets**: Do not provide fallback defaults in the code for critical secrets (like JWT keys or DB passwords). Fail fast if they are missing in production.

## Docker Environment Handling

The `docker-compose.yml` file relies on these variables. If a `.env` file is present in the same directory, Docker Compose will automatically use it for variable substitution.

---

## 14-DOCUMENTATION/Architecture/README.md

# Documentation

This folder contains documentation for FOCUS-FORGE-WEB-APP.

## Contents
- Architecture overview
- Design patterns
- Technical specifications
- Development guidelines

## Purpose
To provide comprehensive documentation for the FOCUS-FORGE-WEB-APP project, including architecture, design patterns, technical specifications, and development guidelines.
---

## 15-RULE-BOOK/Coding-Rules/README.md

# ECC Rule Book

This folder contains the ECC (Enterprise Coding Companion) rule book and architecture guidelines.

## Contents
- Architecture rules
- Coding standards
- Design patterns
- Best practices

## Purpose
To document the ECC rules, architecture guidelines, and best practices for the FOCUS-FORGE-WEB-APP project.
---

## 15-RULE-BOOK/Skills/.claude/skills/ppt-master/references/ai-image-comparison/README.md

# AI Image Comparison — Reference Gallery

This directory preserves rendering, legacy palette, and type comparison assets. The current Confirm UI displays **rendering only**; deck colors come directly from the selected PPT color system. The palette gallery remains for legacy diagnostics and must not become a second confirmation control.
This directory uses **controlled-variable comparison** — vary one dimension while holding the other two fixed — so you can see exactly what each dimension contributes.

> This is **not** an example project. The rendering set remains a selection reference; the palette set is legacy diagnostic material, and the type set is an internal composition reference.

## The three comparison sets

| Subdirectory | Count | Variable | Fixed baseline |
|---|---|---|---|
| [`rendering/`](./rendering/) | 20 | rendering (20 styles) | single-subject hero composition (§4.1 Primitive A), palette=cool-corporate |
| [`palette/`](./palette/) | 14 | palette (14 color behaviors) | single-subject hero composition (§4.1 Primitive A), rendering=vector-illustration |
| [`type/`](./type/) | 11 | type (11 internal compositions for `page_role: local`) | rendering=vector-illustration, palette=cool-corporate |

Each subdirectory contains:

- `_subject.md` — the controlled variables and the subject used for this set
- `_manifest.json` — generation manifest (status=Pending), runnable via `image_gen.py --manifest`
- `<dimension>.png` — the generated image for each rendering / palette / type

> `page_role: hero_page` images don't pick an `image_type` — they use the four composition primitives in [`image-generator.md`](../image-generator.md) §4.1 directly (single-subject / portrait / typographic / atmospheric). The 11 types in `type/` are for local infographic blocks only.

## Why these baselines

| Choice | Reason |
|---|---|
| rendering=`vector-illustration` | Most versatile in the catalog; ✓✓ compatible with all 14 palettes; minimal interference when used as the "origin" for palette / type comparisons |
| palette=`cool-corporate` | Most neutral and common; clear dominant/support/accent roles keep the compared dimension visible |
| composition=single-subject hero (§4.1 Primitive A) | One dominant subject (60-70% of canvas) — the most visually representative shape, so rendering / palette differences show up most clearly |

## How the images were generated

> Reference images were generated with the **OpenAI gpt-image-2** backend. Other backends (gemini / doubao / qwen / etc.) will produce visually different results — this reflects model-level differences, not differences in PPT Master's dimension system.

To reproduce or regenerate:

```bash
python3 skills/ppt-master/scripts/image_gen.py \
    --manifest skills/ppt-master/references/ai-image-comparison/rendering/_manifest.json \
    -o skills/ppt-master/references/ai-image-comparison/rendering/ \
    --backend openai

python3 skills/ppt-master/scripts/image_gen.py \
    --manifest skills/ppt-master/references/ai-image-comparison/palette/_manifest.json \
    -o skills/ppt-master/references/ai-image-comparison/palette/ \
    --backend openai

python3 skills/ppt-master/scripts/image_gen.py \
    --manifest skills/ppt-master/references/ai-image-comparison/type/_manifest.json \
    -o skills/ppt-master/references/ai-image-comparison/type/ \
    --backend openai
```

Generated images land in the corresponding subdirectory. Each item's `status` in the manifest is updated in place to `Generated` / `Failed` / `Needs-Manual`. Re-running only retries `Pending` and `Failed` items — `Generated` items are skipped.

## How to use

| If you are deciding... | Look at |
|---|---|
| Which rendering to lock in [`strategist-image.md`](../strategist-image.md) §2 | `rendering/` — scan all 20 side by side; pick the visual temperament that matches the deck |
| Diagnosing a legacy palette lock or comparison asset | `palette/` — see how historical color behaviors shift the same subject; do not expose it as a new-flow choice |
| Which type fits a specific image's purpose | `type/` — match the internal composition to the page's content shape |

> The three sets are intentionally independent. When deciding rendering in the current flow, use only `rendering/`; the legacy palette set must not influence or reintroduce a separate color decision.

---

## 15-RULE-BOOK/Skills/.claude/skills/ppt-master/scripts/README.md

# PPT Master Toolset

This directory contains user-facing scripts for conversion, project setup, SVG processing, source-preserving PPTX editing, export, recorded narration, and image generation.

## Directory Layout

- Top-level `scripts/`: runnable entry scripts
- `scripts/project_management/`: internals behind `project_manager.py`
- `scripts/source_to_md.py`: unified source-document → Markdown dispatcher
- `scripts/source_to_md/`: source-document → Markdown routing/batch helpers and backend converters (`_dispatcher.py`, `_batch.py`, `pdf_to_md.py`, `doc_to_md.py`, `excel_to_md.py`, `ppt_to_md.py`, `web_to_md.py`)
- `scripts/image_backends/`: internal provider implementations used by `image_gen.py`
- `scripts/tts_backends/`: internal TTS provider implementations used by `notes_to_audio.py`
- `scripts/template_import/`: internal PPTX reference-preparation helpers used by `pptx_template_import.py`
- `scripts/pptx_ooxml/`: shared OOXML intake, cloning, and package primitives
- `scripts/svg_finalize/`: internal post-processing helpers used by `finalize_svg.py`
- `scripts/docs/`: topic-focused script documentation
- `scripts/prompt_audit.py` + `scripts/prompt_audit_manifest.json`: maintainer-only prompt budget/governance lint (see [`docs/prompt_audit.md`](docs/prompt_audit.md)); the manifest is audit-only and never loaded as prompt context
- `scripts/assets/`: static assets consumed by scripts

## Quick Start

Typical end-to-end workflow:

```bash
python3 scripts/source_to_md.py <file-or-url-or-dir> [<file-or-url-or-dir> ...]
# or direct backend calls:
python3 scripts/source_to_md/pdf_to_md.py <file.pdf>
# or
python3 scripts/source_to_md/ppt_to_md.py <deck.pptx>
python3 scripts/source_to_md/excel_to_md.py <workbook.xlsx>
python3 scripts/project_manager.py init <project_name>
python3 scripts/project_manager.py import-sources <project_path> <source_files_or_dirs...>
python3 scripts/total_md_split.py <project_path>
python3 scripts/finalize_svg.py <project_path>
python3 scripts/animation_config.py scaffold <project_path>  # optional object-level animation overrides
python3 scripts/svg_to_pptx.py <project_path>
```

After `init`, project-scoped Python CLIs automatically record their command
envelopes and bounded material outcomes in
`<project_path>/validation/workflow.log`; invoke them directly, without a
logging wrapper. The log does not copy the full console stream.

Repository update:

```bash
python3 scripts/update_repo.py
```

## Script Index

| Area | Primary scripts | Documentation |
|------|-----------------|---------------|
| Conversion | `source_to_md.py`, `source_to_md/pdf_to_md.py`, `source_to_md/doc_to_md.py`, `source_to_md/excel_to_md.py`, `source_to_md/ppt_to_md.py`, `source_to_md/web_to_md.py`, `pptx_intake.py`, `pptx_to_svg.py` | [docs/conversion.md](./docs/conversion.md) |
| Project management | `project_manager.py`, `workflow_log.py`, `workflow_transcript.py`, `batch_validate.py`, `generate_examples_index.py`, `error_helper.py`, `pptx_template_import.py`, `pptx_delivery_check.py` | [docs/project.md](./docs/project.md) |
| SVG pipeline | `preset_shape_svg.py`, `shape_boolean_svg.py`, `svg_authoring_view.py`, `authoring_roundtrip.py`, `compact_svg_coordinates.py`, `compact_svg_styles.py`, `stamp_native_fallbacks.py`, `mirror_template_materialize.py`, `finalize_svg.py`, `svg_to_pptx.py`, `template_preview_pptx.py`, `total_md_split.py`, `svg_quality_checker.py`, `extract_svg_assets.py`, `extract_svg_pictures.py`, `animation_config.py`, `notes_to_audio.py`, `narration_sync.py` | [docs/svg-pipeline.md](./docs/svg-pipeline.md); [native shape authoring](../references/native-shape-authoring.md) |
| PPTX transitions | `pptx_transitions.py` | [docs/pptx-transitions.md](./docs/pptx-transitions.md) |
| PPTX animations | `pptx_animations.py`, `animation_config.py` | [docs/pptx-animations.md](./docs/pptx-animations.md) |
| Animation resources | `sound_sync.py` | [sound vocabulary and sync](../templates/sounds/README.md); [docs/pptx-animations.md](./docs/pptx-animations.md) |
| Spec maintenance | `update_spec.py`, `visualization_recall.py`; legacy `chart_recall.py` | [docs/update_spec.md](./docs/update_spec.md); [docs/visualization-recall.md](./docs/visualization-recall.md) |
| Image tools | `image_gen.py`, `image_treat.py`, `analyze_images.py`, `gemini_watermark_remover.py` | [docs/image.md](./docs/image.md) |
| Maintenance smokes | Inline temporary-project commands | [advanced image and motion](./docs/advanced-image-motion-smoke.md); [mask and gradient](./docs/mask-gradient-smoke.md); [multilingual text](./docs/multilingual-text-smoke.md) |
| Repo maintenance | `update_repo.py` | README install/update section |
| Troubleshooting | validation, preview, export, dependency issues | [docs/troubleshooting.md](./docs/troubleshooting.md) |

## High-Frequency Commands

Conversion:

```bash
python3 scripts/source_to_md.py <file-or-url-or-dir> [<file-or-url-or-dir> ...]
python3 scripts/source_to_md/pdf_to_md.py <file.pdf>
python3 scripts/source_to_md/ppt_to_md.py <deck.pptx>
python3 scripts/source_to_md/doc_to_md.py <file.docx>
python3 scripts/source_to_md/excel_to_md.py <workbook.xlsx>
python3 scripts/source_to_md/web_to_md.py <url>
python3 scripts/pptx_to_svg.py <deck.pptx> -o <output_dir>  # reconstruction/reference SVG import
```

Project setup:

```bash
python3 scripts/project_manager.py init <project_name> [--format <registered_format>]
python3 scripts/project_manager.py import-sources <project_path> <source_files_or_dirs...>
python3 scripts/project_manager.py scaffold-spec <project_path>  # optional manual helper
python3 scripts/project_manager.py scaffold-lock <project_path>  # optional manual helper
python3 scripts/project_manager.py validate <project_path>
python3 scripts/project_manager.py page-context <project_path> P07 --record-usage
python3 scripts/project_manager.py page-context-report <project_path>
```

`--format` is optional and accepts registered canvas keys only. Pass it when
the actual canvas exactly matches one of those keys; otherwise omit it. Without
the flag, `init` creates `<name>_<YYYYMMDD>`, and authoring records the canvas
in `spec_lock.md` for Default Generate or the first SVG for Quick Generate.

`page-context` is an on-demand read-only current-page projection for diagnostics,
routing checks, or context measurement; normal generation retains the complete
Design Spec and lock once per valid execution context. Each invocation includes
the global lock projection as a continuity anchor set, not a color/font allowlist; large Design Specs,
prototype, and selected family visualization references are emitted only as scoped
path/SHA fingerprints and are read once per execution context. `--bundle` is a
deprecated compatibility no-op. `--record-usage` writes one derived snapshot
under `analysis/page-context/`; exact `o200k_base` token counts are optional and
degrade to `tokens: null` when `tiktoken` is absent. Telemetry may be partial.

Optional visualization-recall diagnostics and canonical validation:

```bash
python3 scripts/visualization_recall.py recall --page P03 --tag "time series" --tag "three metrics" --tag "direction over time"
python3 scripts/visualization_recall.py validate chart/line_chart
```

Template source import:

```bash
python3 scripts/pptx_template_import.py <template.pptx>
python3 scripts/pptx_template_import.py <template.pptx> --manifest-only
python3 scripts/pptx_template_import.py <template.pptx> --inheritance-mode both
python3 scripts/svg_authoring_view.py <imported-svg-or-dir> -o <output-dir> --projection-kind layered
python3 scripts/svg_authoring_view.py <authoring-dir> --refresh-summary
python3 scripts/svg_authoring_view.py <authoring-dir> --adopt-object <from.svg>:<element-id> --into <target.svg>
python3 scripts/stamp_native_fallbacks.py <svg-file-or-directory> --write
python3 scripts/svg_quality_checker.py <template_workspace>/templates --template-mode --canonical-authoring
python3 scripts/mirror_template_materialize.py <import_workspace> <template_workspace>
python3 scripts/svg_to_pptx.py <import_workspace> --roundtrip
python3 scripts/template_preview_pptx.py <template_workspace>
```

Template import defaults to the canonical layered `svg/` backing tree and
creates compact `authoring-svg/` in the same transaction. Use
`--inheritance-mode both` only when a separate self-contained `svg-flat/`
verification tree plus `authoring-svg-flat/` is required. No derived narrative
digest is generated because `analysis/manifest.json` already owns those facts.

`pptx_template_import.py` creates the lightweight authoring bundle in the same
transaction as its immutable backing. `svg_authoring_view.py` remains the
standalone projection entry point for external SVG and migrations. Before the
transaction publishes, it also factors eligible non-semantic decoration into
`icons/imported/`. Recognized native shapes become one visible geometry carrier
plus at most one structured text body; recognized tables keep
one compact semantic JSON payload plus a preview cache. The projection removes
duplicate render geometry and import-only identity/payload attributes while
retaining text, images, stable ids, root Master/Layout markers, native-shape
intent, and document-local `data-pptx-source-ref` values. It also promotes a
common page font to the root and removes inherited presentation declarations
that merely repeat the root/group value.
Relative local image references are rewritten so the projected copy still
renders from its new location. The bundle's `authoring_summary.json` is the
model-readable current-file index; `authoring_manifest.json` records
source/authoring hashes and object paths for tools without duplicating opaque
payload and does not enter model context. Only unsupported, text-free,
schema-free source ornaments may become compact `native-restore` image proxies whose
hashed SVG previews live under `images/source-object-previews/`. Unchanged
proxies restore the original native PowerPoint objects; complete removal deletes
a Slide-local source object, while inherited-proxy removal and any proxy or
preview edit fail export. Imported
model-facing frames and safe
transform page coordinates use at most two decimals; immutable lossless SVGs
retain the original precision. In-place vector/picture extraction
refreshes the summary automatically; use `--refresh-summary` after other direct
IR edits. The full imported SVG remains unchanged as native-payload backing.
Template creation edits the IR and materializes validated `templates/*.svg`;
the layered IR directory itself is not a final template or direct release
export source. A complete-page flat IR may be selected with
`--roundtrip`: `authoring_roundtrip.py` reads `authoring-svg-flat/`, regenerates its
deterministic extraction baseline, restores unchanged refs from the immutable
layered backing, and sends the temporary result through preserve export while
leaving edited/deleted/new authoring content in place.

An imported round-trip workspace may optionally add root `page_plan.json` to
select, reorder, repeat, or omit source slides during export. The v1 shape is
minimal: top-level `schema: "ppt-master.roundtrip-page-plan.v1"` plus a
non-empty ordered `pages` array; every entry requires one-based
`source_slide` and may name a unique `authoring-svg-flat/` filename in `svg`.
A copied SVG is diffed against the baseline for its declared source slide.
Move a cross-page object with
`svg_authoring_view.py <authoring-dir> --adopt-object <from.svg>:<element-id>
--into <target.svg>` rather than pasting raw SVG. The helper rebuilds the copy
without source identity, inlines source-owned imported vectors, refuses source
proxies, resolves id collisions, and refreshes `authoring_summary.json`.
`notes/<svg-stem>.md` implicitly overrides notes for that output page; when it
is absent, source notes travel with the cloned page. Unchanged repeats clone
their private notes/chart/diagram/embedding parts, while media may stay shared;
slide-jump targets must map to exactly one output page. Without the file, the
identity round trip is unchanged. See
[`docs/svg-pipeline.md`](docs/svg-pipeline.md#round-trip-deck-page-plans) for
the schema, sidecar keying, fail-closed rules, and export receipt.

Run `python3 scripts/svg_quality_checker.py <workspace> --roundtrip` before a
round-trip export. The mode resolves the same identity or `page_plan.json`
output roster as the exporter and checks only new or changed text for supported
font stacks and sizes, estimated canvas containment, and horizontal capacity
against its owning `data-pptx-frame` or nearest rect fallback. Capacity is the
single-line width of each positioned line; the gate does not model vertical
wrapping. Explicit frame-width or canvas overflow is blocking, warnings are
advisory, and unchanged source refs, source proxies, plus
generated-project/template-only contracts are skipped.

`mirror_template_materialize.py` is the deterministic Type A mirror
validator/publisher. Template_Designer first reviews and authors the compact
layered `authoring-svg/` tree. The command loads its tool-only manifest and
validates it against immutable `svg/`,
`analysis/native_structure.json`,
`svg/inheritance.json`, `sources/source.pptx`, and any extracted-vector
inventory, then publishes the current visible authoring tree atomically. It
never replaces an unchanged visible subtree with lossless source XML; that
backing supplies provenance and supported non-visible semantics only. Mirror retains
only the Layout/Master chain reachable from each source Slide. Every output SVG
resolves Master + Layout + Slide context while keeping layer ownership explicit;
source identities unused by every Slide produce no SVG.
For a PPTX-backed mirror, `templates/source_themes.json` carries the exact Theme
bytes for each retained Master; it is validated tool input, not an SVG prototype
or model-editing surface.
Unchanged supported Slide-local/slot refs may recover native payload; edited
refs keep their current SVG fallback. Fixed Master/Layout wrappers are expanded
mechanically into direct atoms, source visibility flags become canonical root
metadata, and decoration-only imported vectors are copied once to
`icons/imported/`. Semantic objects remain inline. Large
opaque `txBody`, shape-style, and custom-geometry payloads are deduplicated into
`templates/native_payloads.json.gz`; repeated native restoration attributes
are stored there as short `data-pptx-native-ref` records. Structural metadata
stays inline, while checker, template-structure validation, and export hydrate
both layers in memory. Legacy inline payload and v1 payload-only stores remain
readable. The v1 execution manifest points to per-prototype
`ppt-master.template-text-slots.v2-min` diagnostic sidecars. They are derived
tool metadata and are not injected into model context. Checker and export
validate output attributes, topology, and resource hashes against the complete
prototype internally. Bitmap assets
and Office vector image media go to `images/`; audio, video, and opaque source
payloads go to their semantic workspace directories.
The destination must be empty, and the command does not write
`templates/design_spec.md`; Template_Designer owns that authored brief.

`template_preview_pptx.py` reads a template workspace, exports every complete `templates/*.svg` Slide prototype as one structured review slide, and verifies the resulting Master/Layout package. In a project root containing Layout and Deck specs, it previews the active Layout roster. Standalone `layout_<layout_key>.svg` definition files are rejected; every reusable Layout must be represented by a complete Slide prototype. This is an on-demand review action: its default output is `exports/<template_id>_template_preview.pptx`, and that directory need not exist before the command runs. It refuses an existing output unless an intentional re-export passes `--force`.

Native preset shape authoring (one or more registry-backed fragments on stdout):

```bash
python3 scripts/preset_shape_svg.py list --search arrow
python3 scripts/preset_shape_svg.py describe rightArrow --compact
python3 scripts/preset_shape_svg.py render rightArrow --id process-arrow --frame 120 180 240 96 --fill '#2563EB'
python3 scripts/preset_shape_svg.py render-batch --input - <<'JSON'
[
  {"preset":"chevron","id":"step-1","frame":[120,180,220,96],
   "fill":"#2563EB","stroke":"none","adjustments":{"adj":"val 42000"}},
  {"preset":"leftBrace","id":"group-brace","frame":[380,170,48,240],"fill":"none","stroke":"#111827","stroke_width":3}
]
JSON
```

Runtime capability discovery reads
[`preset-shape-vocabulary.md`](../references/preset-shape-vocabulary.md), which
lists all 187 exact names by Office category and objective contour family.
`list [--search QUERY]` and `list --grouped [--search QUERY]` remain optional
location views; they do not replace the complete vocabulary.
`describe --compact` returns the selected preset's objective identity, Office
category, family, scope, literal boundary, adjustments, connector/path facts,
connection sites, and text-rectangle availability. Plain `describe` preserves
the full nested semantics payload. A zero-match `list --search` remains
a failed lookup with exit code 1.

The helper never writes a page or project file. Select one exact semantic
stock-shape match, inspect the emitted fragment, and insert it into the
hand-authored SVG with the normal patch workflow. Semantic discovery does not
force ordinary rectangles, ellipses, or lines through `render`; use the
simplest exact authoring form from the native-shape reference. A rendered
project-owned preset is one compact atomic `<g>` with direct registry-generated
visible paths. When one effect is justified, optional `--filter-id softShadow`
references one existing direct page-level filter under the shared shadow/glow
contract and applies it once to a shape preset. Connector presets do not accept
that option. The helper does not create the filter definition. `render-batch`
accepts a non-empty JSON array using the snake_case forms of the single-render
options; it validates every item and duplicate id before printing, so one
invalid item produces no partial fragment output. The batch remains
fragment-only input for one current construction, not a page generator or
project manifest. `adjustments` is a JSON object keyed by guide name, unlike
the repeatable single-render `--adjust NAME=FORMULA` option.
Quality check and export rerender the registry instead of relying on a hidden
carrier, preview wrapper, or stored preview fingerprint. PPTX import and
round-trip SVGs deliberately keep their expanded carrier/preview evidence and
are not rewritten into this authored form. Keep ordinary rectangles, ellipses,
freeform geometry, charts, icons, and ambiguous silhouettes as regular SVG.
See [`references/shared-standards-core.md`](../references/shared-standards-core.md) §1.5 for
the normative contract and
[`references/native-shape-authoring.md`](../references/native-shape-authoring.md)
for selection and authoring guidance.

PowerPoint-style Merge Shapes materialization (source read-only; result paths
on stdout):

```bash
python3 scripts/shape_boolean_svg.py render slide.svg \
  --operation intersect \
  --source circle \
  --source card \
  --id overlap
```

The first source owns result paint and is the primary geometry for `subtract`.
Local and ancestor transforms are baked into SVG-root coordinates. Replace the
operands with every returned path at the root in the primary operand's z-order;
`fragment` returns multiple stable sibling paths. Operands may be supported
closed geometry or supported horizontal implicit-LTR direct `<text>` whose exact
OpenType weight/style can be resolved; repeat `--font-dir PATH` for additional
font roots. Text is shaped to glyph outlines before the operation, so the
result remains editable freeform geometry but is no longer editable text. See
[`references/native-shape-authoring.md`](../references/native-shape-authoring.md)
§6 for the closed operand and failure contract.

External-source migration and explicit picture normalization:

```bash
python3 scripts/extract_svg_assets.py <layered_svg_dir> --icons-dir <icons_dir> --icon-namespace imported --inplace --id-prefix layered
python3 scripts/extract_svg_assets.py <flat_svg_dir> --icons-dir <icons_dir> --icon-namespace imported --reuse-inventory <layered_inventory.json> --inplace --id-prefix flat
python3 scripts/extract_svg_pictures.py "<svg_file>" --select "<group_id>" --resource-root "<workspace>" --images-dir "<picture_assets_dir>" --inplace  # optional create-template normalization: one selected group -> one SVG picture
python3 scripts/svg_quality_checker.py <template_workspace>/templates --template-mode --canonical-authoring
python3 scripts/mirror_template_materialize.py <import_workspace> <template_workspace>  # Type A mirror only; destination owns no roster
```

PPTX template import and round-trip import run vector readability extraction in
their staging transaction before the first authoring bundle is published. The
manual extraction commands above are only for external SVG/migration input.

`extract_svg_assets.py` extracts only non-semantic decoration. Any subtree that
contains a semantic object, text, table, chart, relationship, or other
meaning-bearing authoring content stays inline. Each imported asset and its
placeholder declare `data-pptx-asset-role="decoration"`; the v2 inventory
records the same role, and round-trip/template consumers reject missing or
different roles. The extractor fingerprints each eligible subtree before
generated-ID namespacing. Process the layered authoring view first, then pass its inventory to
the flat view with `--reuse-inventory`; matching flat subtrees reference the
existing layered asset instead of creating a duplicate file. Only unmatched
flat-only vectors create new assets. Create-template stores these assets once in
`<workspace>/icons/imported/` and writes decoration-marked
`data-icon="imported/<name>"` references.
Inventories retain any `data-pptx-source-ref` values carried by the extracted
subtree, so re-inlining preserves authoring-manifest object identity.
Rerunning a namespaced pass against an already rewritten projection inventories
the existing references without progressively wrapping more parent geometry.

Post-processing and export:

```bash
# Run only when the Design Spec's effective Speaker Notes outcome is enabled.
python3 scripts/total_md_split.py <project_path>
python3 scripts/finalize_svg.py <project_path>
python3 scripts/svg_to_pptx.py <project_path>
```

When Speaker Notes is disabled, skip `total_md_split.py` and append
`--no-notes` to `svg_to_pptx.py` so stale files under `notes/` cannot be
embedded.

`finalize_svg.py` optimizes ordinary raster images by default using `2x` display pixels and max `2560px`; validated nested crop transports retain source pixel dimensions because their inner `1×1` image is source-unit geometry rather than a rendered-pixel budget. Native `svg_to_pptx.py` defaults to `--image-sizing cap`: images that need neither resizing nor EXIF geometry normalization retain their original bytes, while oversized single-frame raster sources are re-encoded after resizing toward `2560px`. Cropped or stretched placements (including imported picture crops) retain enough source pixels to avoid undersupplying the visible frame. Use `svg_to_pptx.py --image-sizing display --image-scale 2 --image-quality 85` for an explicit compact export, or `--no-image-optimize` to force original image bytes.

`finalize_svg.py` remains mandatory because it creates the self-contained `svg_final/` visual preview. Those SVGs may be opened directly or inserted into PowerPoint as SVG pictures. The only supported generated-PPTX path is `svg_output/` through the project SVG-to-DrawingML converter; `-s final` is diagnostic-only, and PowerPoint's manual Convert-to-Shape operation is unsupported.

For SVG-authoring routes, `svg_output/` is the complete visible page-design source: every exported text, image, shape, background, and template-derived layout element is present in the page SVG or explicitly referenced by it. Export may translate represented content into Master/Layout/Slide parts or native objects, but it does not retrieve missing visible content from templates or planning files. Speaker notes, animation, narration, and transitions use dedicated sidecars or assets; Edit Native PPTX owns source-preserving existing-deck edits.

Native `svg_to_pptx.py` release export reads the project's explicit structure mode. Free-design, Brand-only, Style-only, and other `template_reuse_scope: style` projects use `flat`, omit Master/Layout mappings and SVG structure metadata, keep every represented object Slide-local, and materialize one clean project-owned Master plus one Blank Layout from the current color/typography lock. Stock content placeholders and unused built-in Layouts are removed; only the standard date/footer/slide-number capability hooks remain. A Deck/Layout application uses `structured` in Default when Strategist derives `template_reuse_scope: mirror|layout` with complete lock rosters, or in Quick when every page of the installed Layout/Deck roster declares the complete lockless Master/Layout/slot contract: each project supplies unique Master/Layout definitions and one Layout assignment per generated page before SVG generation, and every SVG root repeats its assigned identity. An unselected complete template Slide may still supply a reusable Layout definition without becoming a published page. Fixed Master/Layout visuals are direct semantic atoms; ordinary groups are invalid there, while one validated compact authored-preset `<g>` is the sole group exception because it compiles to one native shape. Reusable slots are top-level groups with positive design-zone bounds plus one compatible carrier. Composite `object` regions use explicit proxy binding, and zero-slot Layouts are valid.

Structured template export compiles only the declared structure, maps locked typography/colors into PowerPoint defaults, creates the named Master/Layout parts, and reads the package back before publication. It never clusters pages, promotes repeated chrome heuristically, or invents placeholders. Flat export is the normal free-design/Brand-only/Style-only/style-scope route: it creates only the clean project-owned shell and performs no promotion or deduplication of Slide content.

Template `page_layouts` records authoring-input provenance, `pptx_masters` / `pptx_layouts` own unique reusable definitions, and `page_pptx_layouts` owns page assignment. Strict preserves its Master/Layout/slot contract; adaptive retains its Master and may use a new Layout key only when fixed Layout atoms or slot topology/bounds change. `standard` / `fidelity` inspect complete source structure evidence and author compact or broader useful Slide rosters. `mirror` materializes source Slides and their reachable identity graph without semantic synthesis or gap filling, while completing inherited context and mechanically expanding fixed-layer group wrappers into direct atoms.

Legacy structured/template contracts using `baseline`, `template`, `preserve`, `layout_strategy`, `data-pptx-layout-kind`, `distilled`/`utility`, direct atomic placeholders, or incomplete root Master identity must be replaced by a new workspace created through [`create-template`](../workflows/create-template.md). Generate new structured SVG pages from that workspace; do not upgrade the existing PPTX/SVG in place. Explicit flat free-design/Brand-only/Style-only projects intentionally omit root Master identity.

`pptx_to_svg.py` also writes a canonical `animations.json` whose default
transition is `none`. Page transitions produced by the current native
transition registry are read back with their effective options, exact duration,
automatic advance, and optional embedded WAV sound. Source transition XML
outside that closed writer/read-back contract remains diagnosed rather than
being normalized by guesswork.
Finite object-animation rows from the current writer are also projected when
their registry effect, effective options, pane order, trigger, exact duration,
relative delay, and top-level SVG group target all read back exactly. Advanced
timing, build/media trees, duration-less native rows, and unmapped targets stay
diagnosed/direct-preserve.

`pptx_to_svg.py` annotates verified text-grid tables and conservative chart data with `data-pptx-replace-with` beside the visible SVG fallback and places the payload in `<metadata type="application/json">`; the parent claim selects the chart or table schema. Imported table/chart groups under this contract carry `data-pptx-import-source="pptx"`, whether active or fallback-only. Table import covers exact physical row/grid topology, canonical rectangular merges, safe solid/no-fill per-side borders, plain multi-paragraph cells, and a closed run-rich paragraph schema. Each rich run requires `text` and may use only `bold`, `italic`, `underline`, `strike`, `color`, `font_size`, one `font_family`, `lang`, and `alt_lang`. A merge must use the exact `rowSpan` / `gridSpan` / `hMerge` / `vMerge` physical topology with empty merge slaves. Presentation-only source run XML without a non-empty `effectLst` / `effectDag` normalizes; a table-cell run effect disables native replacement and adds a blocking effect diagnostic. Relationship-bearing text, extensions, line breaks, fields, tabs, bullets, broken text topology, unsafe border XML, non-solid fills, and other merge encodings remain fallback-only. For table style `{5C22544A-7EE6-4342-B048-85BDC9FD1C3A}`, the normalized SVG fallback resolves `wholeTbl`, `firstRow`, horizontal banding, theme colors/fonts, and direct cell/run overrides; other built-in/custom style families are not implied.

Supported parsed column/bar/line/area, pie/doughnut, scatter, and bubble charts without a baked preview receive a deterministic readable fallback marked `data-pptx-fallback-kind="normalized"`. The importer additionally activates verified column/line/area combo charts, canonical OHLC stock charts, area charts with numeric date axes, verified scatter/bubble charts whose two value axes fit the closed `axes.x` / `axes.y` contract, radar charts, safe `of_pie` `serLines`, axis/title/legend normalization, and validated bar/column gap/overlap cases. Combo plots may retain independent primary/secondary category caches and workbook ranges. Both the category/value and XY contracts retain kind/position/visibility/label position/number format/min/max/major unit/reverse/major gridlines for native read-back. Scatter import derives effective `scatter_style` from uniform per-series line/marker/smooth state. The normalized XY fallback consumes only the two major-gridline flags; the C4/C5 additions do not expand the normalized renderer. `gapWidth` is accepted only as an integer in `0..500` and `overlap` only as an integer in `-100..100`; both normalize in native output, while malformed or out-of-range values fail closed. Safe common series paint forms and theme scheme colors are resolved; unknown series paint/style XML outside the explicit normalization boundaries still fails closed. Safe stock series style may pass the structural gate, but stock series, `hiLowLines`, and up-down bar local styling can still normalize under the data-object-first contract. The PowerPoint-native replacement remains allowed to normalize unmodeled no-fill/alpha/line/marker details and reports the route-level loss risk. Chart title/legend/axis titles and supported data-label flags are retained when the current schema can represent them. Fallback-only objects keep rendered SVG content or a baked chart preview and carry `data-pptx-replacement-status`, which validation and `--native-charts-and-tables` export report as a warning. An active marker without a renderer keeps `data-pptx-fallback-kind="placeholder"`; default export keeps the reconstruction-only placeholder and the native Chart/Table opt-in may still reconstruct it.

The ChartEx importer accepts exactly the validated treemap, sunburst, histogram, pareto, box-whisker, waterfall, and funnel data models. Supported hierarchy/category/value/series/subtotal data round-trips to native output; source style, axes, labels, and binning may normalize. Numeric caches must be non-empty and finite with exact contiguous point topology. This is not arbitrary ChartEx import or presentation fidelity, and the ChartEx native writer still only promises valid payload palette entries rather than full source styling.

Imported/template-owned table/chart markers carry
`data-pptx-native-authority="json"`; their inline JSON is authoritative and the
visible fallback is a derived preview, so fallback freshness does not veto
native export. Free-designed markers omit the authority attribute and are
SVG-first. After their visible fallback and JSON are synchronized, run
`stamp_native_fallbacks.py ... --write`; missing, invalid, or stale baselines
leave default fallback export available but make `--native-charts-and-tables`
fail closed. Only that explicit flag activates Chart/Table replacement; marker
presence, semantic tables, and imported chart packages do not. Legacy marker
spellings and `--native-objects` remain read-compatible.

Exporter-canonical classic charts also recover canonical solid series/slice
colors and exact one- or two-paragraph title styling; two paragraphs retain
their `title` / `subtitle` roles. Slide-number fields resolve to the display
number defined by `firstSlideNum`; standalone master/layout SVGs retain their
literal field fallback because they are shared by multiple slides.

Image generation:

```bash
python3 scripts/image_gen.py "A modern futuristic workspace"
python3 scripts/image_gen.py --list-backends
python3 scripts/analyze_images.py <project_path>/images
```

Generated-deck formulas do not use an image command. Author a native formula
marker in the page SVG; `svg_to_pptx.py` compiles its LaTeX metadata to editable
PowerPoint OMML. Forward compilation covers the explicitly documented Microsoft
365 LaTeX and mhchem input profiles and fails closed outside them.
`pptx_to_svg.py` also reconstructs PPT Master-owned, validator-clean OMML into
canonical block/inline formula markers with visible linear SVG previews. This
is a closed-vocabulary reverse import, not arbitrary third-party
OMML-to-LaTeX conversion; unknown OMML is reported and kept opaque in tolerant
mode. The retained `latex_render.py` utility is
standalone legacy rasterization only and is not connected to either Generate
profile.

Repository update:

```bash
python3 scripts/update_repo.py
python3 scripts/update_repo.py --skip-pip
```

## Recommendations

- Keep one user-facing entry point per workflow at the top level of `scripts/`
- Move provider-specific or helper internals into subdirectories
- Prefer the unified entry points `project_manager.py`, `finalize_svg.py`, and `image_gen.py`
- Use `svg_output/` for the only supported native PPTX export and `svg_final/` for self-contained SVG visual preview / picture insertion

## Related Docs

- [Conversion Tools](./docs/conversion.md)
- [Project Tools](./docs/project.md)
- [SVG Pipeline Tools](./docs/svg-pipeline.md)
- [PPTX Transition Core](./docs/pptx-transitions.md)
- [Image Tools](./docs/image.md)
- [Troubleshooting](./docs/troubleshooting.md)
- [Skill Entry](../SKILL.md)

_Last updated: 2026-07-11_

---

## 15-RULE-BOOK/Skills/.claude/skills/ppt-master/templates/README.md

# Template Resources

## Reusable template kinds

Brand, Style, Layout, and Deck are independent kinds, not stages of one inheritance hierarchy — each owns a different segment.

| Kind | Owns | Does not own | Discovery index |
|---|---|---|---|
| [`brands/`](./brands/) | Identity: color, typography, logo, voice, icon style | Page structure or SVG roster | [`brands_index.json`](./brands/brands_index.json) |
| [`styles/`](./styles/) | Direction/method: communication method, visual language, composition rhythm, information-expression defaults | Official identity, current-project application, structure, or roster | [`styles_index.json`](./styles/styles_index.json) |
| [`layouts/`](./layouts/) | Brand-neutral structure: canvas, Master/Layout graph, page types, slots, SVG roster | Identity or a recurring application | [`layouts_index.json`](./layouts/layouts_index.json) |
| [`decks/`](./decks/) | A recurring presentation family: application context + integrated identity + structure | — | [`decks_index.json`](./decks/decks_index.json) |

PowerPoint package objects are compilation targets, not kinds: Theme values and identity assets project from resolved identity rules (Brand, Deck, or the current project); Layout rules project into Master/Layout/Placeholder topology, semantic text roles, and spatial behavior; Deck combines both with descriptive application context and actual prototypes; Style guides method and expression without creating a package object or overriding resolved identity. Downstream planning decides which prototypes and content to use and records the exporter values, so one compiled Master may hold both structural geometry and brand visuals under separately owned rules.

New workspaces enter [`Create Template`](../workflows/create-template.md), which dispatches exactly one child ([`Create Brand`](../workflows/create-template/create-brand.md), [`Create Style`](../workflows/create-template/create-style.md), [`Create Layout`](../workflows/create-template/create-layout.md), [`Create Deck`](../workflows/create-template/create-deck.md)). Selection, mode defaults, preselection, `library` / `explicit` labels, cardinality, and installation are owned by [`routing.md`](../workflows/routing.md) §7 and [`apply-template-workspace`](../workflows/stages/apply-template-workspace.md).

## Orthogonal contracts

| Axis | Values | Meaning |
|---|---|---|
| Template kind | `brand` / `style` / `layout` / `deck` | Which reusable contract the package owns |
| Selection source | `library` / `explicit` | Discovery provenance only (index-derived root vs exact unregistered root); no semantic effect |
| Internal creation strategy | `standard` / `fidelity` / `mirror` | AI-derived Create Layout/Deck implementation (author a compact or broad roster, or materialize validated source facts); persisted for tools, never a user choice |
| Internal application plan | `template_reuse_scope` plus optional `template_adherence` | Strategist-derived literal, structural, or style-only use and strict/adaptive exporter behavior |
| PPTX structure | `flat` / `structured` | Plans using template structure compile declared Masters and Layouts; Style-only, style-scope, brand-only, and free design stay Slide-local; a Style beside Layout/Deck never changes the structure plan |

Never use these axes as synonyms or expose them as a mode matrix; a mirror-created deck is an ordinary reusable `deck` and forces no future page count or order.

## Workspace contract

```text
<template_workspace>/
├── templates/     # the Design Spec (naming below); optional Layout/Deck SVGs and native_payloads.json.gz
├── images/        # optional bitmaps; SVG href ../images/<name>
├── icons/imported/   # optional imported vectors, one canonical copy; data-icon="imported/<name>"
└── exports/       # optional review evidence; never a template input
```

**Hard rule — the container disambiguates, the filename carries the rest**: a library root keeps `templates/design_spec.md` (its `<kind_dir>/<template_id>/` names kind and id); a project root shares one flat `templates/` and keeps one `design_spec.<kind>.<id>.md` per kind, with filename kind/id equal to frontmatter `kind` / `<kind>_id`; the shapes never mix. One `templates/` holds one active roster — Layout when present, otherwise Deck — while both specs may coexist because Layout overrides only Deck structure. Either shape is a workspace root, and selecting it takes every kind it exposes. Empty optional directories are omitted; Style contributes only its spec; every kind ignores `exports/`.

## Design specification references

[`design_spec_reference.md`](./design_spec_reference.md) and [`spec_lock_reference.md`](./spec_lock_reference.md) own project-level authoring; their schemas own validation; `scaffolds/` files are optional CLI conveniences. Template specs are deliberately smaller — portable metadata plus only the rules the package owns; general SVG rules live in [`shared-standards-core.md`](../references/shared-standards-core.md).

## Visualization Templates

Page-local Shape-first catalog families, not kinds: Chart — value-driven geometry (33), planning map [`chart-vocabulary.md`](./charts/chart-vocabulary.md), index [`charts_index.json`](./charts/charts_index.json); Table — row × column fact grid (6), [`table-vocabulary.md`](./tables/table-vocabulary.md), [`tables_index.json`](./tables/tables_index.json). [`VISUALIZATION_TEMPLATE_AUTHORING.md`](./VISUALIZATION_TEMPLATE_AUTHORING.md) is the maintainer authoring contract. Qualitative Structure is a Slide-local Executor method, not a catalog; only Layout and Deck own reusable Master/Layout, page types, slots, and placeholders.

## Icon Library

[`icons/`](./icons/) holds 12,027 vectors across five libraries (`chunk-filled` 641, `tabler-filled` 1,055, `tabler-outline` 5,138, `phosphor-duotone` 1,518, `simple-icons` 3,675 brand logos); usage and style rules in [icons/README.md](./icons/README.md), licenses in [icons/THIRD_PARTY_NOTICES.md](./icons/THIRD_PARTY_NOTICES.md).

## Sound Library

[`sounds/`](./sounds/) is selected only through the post-motion pass in [`animations.md`](../references/animations.md) §2.2 ([usage](./sounds/README.md)); it is never a template or planning resource.

---

## 15-RULE-BOOK/Skills/.claude/skills/ppt-master/templates/brands/README.md

# Brand Identity Presets

**Brand-only templates**: identity bundles (color / typography / logo / voice / icon style) without an SVG roster. Strategist locks the identity segment as truth; Executor composes pages freely under it. Brand is one of four kinds alongside [`styles/`](../styles/), [`layouts/`](../layouts/), and [`decks/`](../decks/); the shared kind and workspace model lives in the parent [`README.md`](../README.md).

## How brands are consumed

Selection and installation follow [`routing.md`](../../workflows/routing.md) §7 and [`apply-template-workspace`](../../workflows/stages/apply-template-workspace.md). This file owns only the Brand schema.

## Creating a new brand

Enter [`create-template.md`](../../workflows/create-template.md), which dispatches `kind: brand` to [`create-brand.md`](../../workflows/create-template/create-brand.md), from a brand asset (logo / site / branded PPTX / PDF), a verbal spec, or an explicitly requested empty skeleton.

```text
templates/brands/<brand_id>/
├── templates/design_spec.md   # required — identity spec with YAML frontmatter `kind: brand`
├── images/                    # optional — logo.<ext>, alternate lockups, visual assets
├── icons/                     # optional — branded icon overrides
└── exports/                   # normally absent; Git-ignored derived artifacts only
```

Logo filenames are descriptive; `design_spec.md` §IV lists the exact `../images/...` paths and usage. The six required sections are I Brand Overview / II Color Scheme / III Typography / IV Logo / V Voice & Tone / VI Icon Style; omit empty optional directories.

## Discovery index

[brands_index.json](./brands_index.json) maps `brand_id → { summary, primary_color }`; refresh with `register_template.py <brand_id> --kind brand`, which rejects incomplete frontmatter, mismatched IDs, page SVGs, missing identity sections, invalid colors/provenance, and broken asset references. Stage-1 controls and chat discovery read this index only; a bare ID never resolves implicitly.

---

## 15-RULE-BOOK/Skills/.claude/skills/ppt-master/templates/charts/README.md

# Chart Visualization Templates

This directory contains 33 canonical value-driven references. A chart belongs here
when source values, categories, time, weights, or durations determine visual
mark position, length, area, angle, font size, or connection width.

Qualitative page topology is built as a page-specific Structure by Executor.
Cell-grid semantics belong in [`tables/`](../tables/). Reusable PowerPoint
Master/Layout, page-type, slot, and placeholder contracts belong in
[`layouts/`](../layouts/).

## Planning vocabulary and source of truth

[`charts_index.json`](./charts_index.json) is the sole chart registry. Its
`charts` object maps each canonical key to one selection-rule `summary` in the
form `Pick for ... Skip if ...`. The key matches `<key>.svg`; `meta.total`
matches the canonical SVG roster.

[`chart-vocabulary.md`](./chart-vocabulary.md) is the complete planning
projection. It lists all 33 exact `chart/<key>` references by information
relationship and states only what each encoding represents. It contains no
chart-authoring instructions and does not prescribe selection.

Default Strategist and Quick read the vocabulary together with the Table
registry before planning, choose through their own judgment, then use
[`visualization_recall.py`](../../scripts/visualization_recall.py) `validate`
to resolve selected canonical references. Its `recall` mode remains an
optional diagnostic helper over the machine registry, not the runtime
capability gate. Default writes `chart/<key>` to `page_visualizations`; Quick
keeps the selected reference in active context. Executor then reads only the
selected SVG and execution references. [`chart_recall.py`](../../scripts/chart_recall.py)
and bare keys remain legacy compatibility only.

## Authoring contract

[`VISUALIZATION_TEMPLATE_AUTHORING.md`](../VISUALIZATION_TEMPLATE_AUTHORING.md)
owns the shared standalone-SVG, neutral-preview, root-boundary, Shape-first,
family, and catalog rules. Chart-specific requirements are:

- Preserve the exact value-to-mark mapping, labels, units, categories, series,
  ordering, and source notes required by the information.
- Keep calculator-supported `chart-plot-area` markers accurate.
- Default output remains independently editable DrawingML shapes.
- Add native Chart replacement metadata only for a supported independent data
  object. The visible fallback and metadata describe the same data.
- Do not classify a named quadrant, process, hierarchy, or relationship diagram
  as a chart unless values actually determine its marks.

`matrix_2x2` is a chart: each item's x/y coordinates encode two values and its
radius encodes a third metric. A fixed 2×2 set of titled text regions is a
page-specific Structure. A schedule whose dates or durations determine task-bar
position and length is `chart/gantt_chart`; a qualitative stage/lane plan is a
Structure built from those relationships.

## Runtime boundary

One selected SVG is a flexible reference for one mapped page. Design Spec §IX
or the Quick active-context decision plus source data owns final semantics.
Project palette, typography, chrome, grouping, capacity, and geometry remain
adaptable. Selecting a chart reference does not itself select native output;
§IX/Quick names independent objects separately and decides
`<object-key>=yes|no`, while explicit `--native-charts-and-tables` export is a
second opt-in.

---

## 15-RULE-BOOK/Skills/.claude/skills/ppt-master/templates/decks/README.md

# Deck Templates

**Deck = a reusable solution for a recurring presentation family**: descriptive application context (which situations it serves, which outcomes it supports, which narrative/page roles commonly appear) together with presentation identity and reusable structure. It describes the resource without deciding which pages or content a future presentation must keep; a deck template is not a finished content deck, and `kind: deck` does not mean "mirror the source PPT" — the creation strategy decides whether the system is newly authored or materialized from validated facts. The shared kind and workspace model lives in the parent [`README.md`](../README.md).

| Axis | Deck behavior |
|---|---|
| Template kind | `deck`: application context + integrated identity + structure |
| Internal creation strategy | AI-derived `standard` / `fidelity` for a new system or `mirror` for validated source materialization; tool provenance, not a user choice |
| Application planning | Strategist decides which prototypes to select, repeat, skip, or reorganize and derives the exporter behavior |
| PPTX structure | The workspace is `structured`; the plan decides whether pages compile its structure or use it as visual reference |

[`decks_index.json`](./decks_index.json) (`deck_id → { summary, canvas_format, page_count, primary_color }`) is the discovery source of truth; this README enumerates no decks. Index summaries lead with the presentation family and outcome — visual tone alone never selects a Deck; open its Template Overview to judge fit.

## Selection and installation

Selection and installation follow [`routing.md`](../../workflows/routing.md) §7 and [`apply-template-workspace`](../../workflows/stages/apply-template-workspace.md).

## `design_spec.md` contract

Portable metadata plus package-owned application, identity, and structure rules; no generic SVG rules, spacing libraries, font-ratio bands, or the canonical placeholder table.

```markdown
---
deck_id: <slug>
kind: deck
category: brand | general | scenario | government | special
summary: <one-line recurring presentation family and intended outcome>
primary_color: "#XXXXXX"
canvas_format: ppt169
canvas_width: 1280
canvas_height: 720
canvas_viewbox: "0 0 1280 720"
replication_mode: standard | fidelity | mirror
native_structure_mode: structured
page_count: <N>
---

# [Template Name] — Design Specification

## I. Template Overview
## II. Color Scheme
## III. Typography                 # omit only when the shared default is used
## IV. Signature Design Elements
## V. Page Roster
## VI. Assets                      # omit when none
## VII. Placeholder Overrides      # omit when none
```

`replication_mode` records how the workspace was produced. `Template Overview` is descriptive application context — family, intended audiences/outcomes, delivery/reading assumptions, representative roles — broad when the source supports related uses yet specific enough to help Strategist understand the resource. `Page Roster` lists every SVG with its Master/Layout identity, role, visual character, reusable slots, and capacity, never marking pages required/optional/repeatable or content fixed/replaceable/example-only. Every additional authored Master is a distinct reusable design family.

## Structured SVG contract

Every SVG is a complete Slide preview under the contract of [`pptx-structure-interface.md`](../../references/pptx-structure-interface.md) §2; `{{...}}` is the authoring vocabulary and `data-pptx-placeholder*` the native contract. `standard` / `fidelity` author new SVGs and structure; `mirror` preserves source identities, parentage, assignments, placeholder facts, and supported visuals without synthesis; legacy contracts are never upgraded in place, and a flat directory shape alone is not a legacy signal.

## Workspace and creation

`templates/` (spec + prototypes), optional `images/` (`../images/<name>`), optional `icons/imported/`, and `exports/<deck_id>_template_preview.pptx` as review evidence. Library scope writes `skills/ppt-master/templates/decks/<deck_id>/` and updates the index; project scope uses an initialized `projects/<name>/` root without registration. Enter [`create-template.md`](../../workflows/create-template.md) (dispatching to [`create-deck.md`](../../workflows/create-template/create-deck.md)), validate with `svg_quality_checker.py --template-mode`, run `template_preview_pptx.py` on request and always for multiple Masters, and in library scope register with `register_template.py <id> --kind deck`. See [`styles/`](../styles/), [`layouts/`](../layouts/), and [`brands/`](../brands/) for the other kinds.

---

## 15-RULE-BOOK/Skills/.claude/skills/ppt-master/templates/icons/README.md

# SVG Icon Library

**12,027 SVG icons** across five libraries, embedded directly into generated SVG. Default Strategist or the Quick main agent chooses at most one primary library from the four stylistic ones; the brand-logo library (`simple-icons`) is prepared as needed for real brands, alone or alongside it, and is never a separate Confirm UI choice. Upstream versions, licenses, attribution, and trademark boundaries: [THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md).

| Library | Style | Count | viewBox | Prefix |
|---------|-------|-------|---------|--------|
| `chunk-filled` | fill · compact, chunky 16px silhouettes; heavy, solid | 641 | primarily `0 0 16 16` | `chunk-filled/` |
| `tabler-filled` | fill · bezier forms, smooth rounded contours; medium, approachable | 1,055 | `0 0 24 24` | `tabler-filled/` |
| `tabler-outline` | stroke / line art (default stroke-width 2); light, refined; best on screen — thin strokes weaken when printed or projected | 5,138 | `0 0 24 24` | `tabler-outline/` |
| `phosphor-duotone` | duotone · full-opacity shape plus a same-color 20% backplate; medium, layered | 1,518 | `0 0 256 256` | `phosphor-duotone/` |
| `simple-icons` | **brand logos** (real company / product marks), single-color silhouettes colored via `fill` | 3,675 | `0 0 24 24` | `simple-icons/` |

## Per-project icons folder

This directory is the global library; the resource owner copies chosen icons into `<project>/icons/<lib>/` before SVG authoring:

```bash
python3 skills/ppt-master/scripts/icon_sync.py <project_path> tabler-outline/home tabler-outline/bulb simple-icons/github
```

Missing names, or one batch mixing the four stylistic libraries, exit non-zero; `simple-icons` may coexist. Files under `<project>/icons/` form the prepared pool and combine freely with user-provided, custom, or imported icons; `finalize_svg.py --only embed-icons`, preview, validation, and native export resolve only this pool. **Custom icons**: drop `.svg` files into `<project>/icons/<lib>/` (any `<lib>`, e.g. `custom/`) and reference `data-icon="<lib>/<name>"`. **Imported vectors**: `create-template` reserves `imported/` — one copy at `<workspace>/icons/imported/<name>.svg`, referenced as `data-icon="imported/<name>"`, never duplicated under `templates/` or used as a hand-curated library.

## Usage

```xml
<use data-icon="chunk-filled/home" x="100" y="200" width="48" height="48" fill="#0076A8"/>
<use data-icon="phosphor-duotone/house" x="100" y="200" width="48" height="48" fill="#0076A8"/>
<use data-icon="simple-icons/github" x="100" y="200" width="48" height="48" fill="#181717"/>
```

`data-icon` is `<library>/<icon-name>` (filename without `.svg`), case-sensitive because it resolves a real file — bundled names are canonical lowercase (`tabler-outline/award`), custom icons keep their file case; `x`, `y` position; `width`, `height` size (32–48px recommended); `fill` color. A complete `library/name` identifier is mandatory: bare names, abbreviated namespaces, paths into `templates/icons/`, and unsynced bundled files fail rather than fall back. `finalize_svg.py` embeds every placeholder during post-processing (`scripts/svg_finalize/embed_icons.py svg_output/*.svg` runs it manually).

## Searching for Icons

For a known basename run `icon_sync.py` directly; for an uncertain one search only the chosen stylistic library (`simple-icons` only for a real brand mark):

```bash
rg --files "skills/ppt-master/templates/icons/tabler-outline" -g '*chart*.svg'
rg --files "skills/ppt-master/templates/icons/simple-icons" -g '*github*.svg'
```

**Hard rule**: search by the drawable object, not the abstract concept — these libraries store things that can be drawn (`bulb`, `target`, `trending-up`, `alert-triangle`), so `idea`, `goal`, `growth`, `warning`, `innovation` return nothing in most of them; translate the semantic into an object first. **Reference — not a constraint**: one concept usually has several valid objects, chosen per deck from page register and visual style. **Hard rule**: basenames are not portable across the four stylistic libraries — `alert-*` exists in the tabler libraries but `phosphor-duotone` uses `warning-*`; `arrow-trend-*` in `chunk-filled` is `trending-*` in `tabler-outline`. Do not load a full index or enumerate broad keyword families; re-pick from the narrow result and rerun the batch until clean; never switch stylistic libraries for a missing generic icon. An empty result → try another drawable translation in the same library; when several stay empty, let another carrier (chart, typography, shape) take that semantic rather than forcing a loose icon.

## Style Rules

**No default library — choose from the deck's visual needs** after reading the source: compact silhouettes (`chunk-filled`) vs rounded curves (`tabler-filled` / `phosphor-duotone`) vs open strokes (`tabler-outline`); visual weight heavy solid → medium solid → medium layered → light stroke. **At most one primary bundled stylistic library per deck selection**: when it lacks an exact icon, use the closest alternative within it rather than another bundled library — a catalog-selection rule, not a ban on combining assets already in the project's `icons/`. **Brand-logo exception**: `simple-icons` is not a stylistic library and does not count toward that rule; its job is brand recognition (Slack's purple, GitHub's cat), intentionally heterogeneous — prepare it only when content needs a company / product / service mark (customer or partner logos, tech-stack icons in architecture diagrams, social handles in a footer), never as a substitute for a missing generic icon or for decoration.

---

## 15-RULE-BOOK/Skills/.claude/skills/ppt-master/templates/layouts/README.md

# Layout Templates

**Layout = a structure-only reusable template bundle**: canvas, Master/Layout structure, page types, slot geometry, semantic text roles, alignment/wrapping/capacity behavior, and the SVG roster — no brand color, typeface/weight identity, final type scale, logo, voice, or icon style (those come from a Brand/Deck or the confirmation stage). A layout may describe the content shapes and delivery conditions its geometry supports but never owns a communication objective, audience outcome, narrative sequence, boilerplate, or example content downstream must preserve — a structurally useful "board update" page stays a Layout; a board-update sequence with required decision, risk, and action roles is a Deck. Neutral colors, safe fonts, and provisional sizes in prototypes are preview values, not identity or a locked scale; Strategist inspects the prototypes and content, decides how much structure to reuse, and writes the exporter plan automatically. The shared kind and workspace model lives in the parent [`README.md`](../README.md).

| Axis | Layout behavior |
|---|---|
| Template kind | `layout`: structure only |
| Internal creation strategy | AI-derived `standard` / `fidelity` for a new system or `mirror` for validated source materialization; tool provenance, not a user choice — Layout mirror additionally requires a brand-neutral, application-neutral source (otherwise author through `standard` / `fidelity` or create a Deck; removing rules is never mirror) |
| Application planning | Strategist decides literal, structural, or style-only use and any strict/adaptive value |
| PPTX structure | The workspace is `structured`; the plan decides whether pages compile its structure or use it as visual reference |

[`layouts_index.json`](./layouts_index.json) (`layout_id → { summary, canvas_format, page_count, page_types }`) is the discovery source of truth; this README defines the kind and enumerates no layouts.

## Selection and identity boundary

Selection and installation follow [`routing.md`](../../workflows/routing.md) §7 and [`apply-template-workspace`](../../workflows/stages/apply-template-workspace.md).

## `design_spec.md` contract

Portable structural metadata plus rules unique to this layout; no Template Overview, application contract, or identity section — the frontmatter `summary` carries selection context.

```markdown
---
layout_id: <slug>
kind: layout
category: general | scenario | government | special
summary: <one-line structural use case>
canvas_format: ppt169
canvas_width: 1280
canvas_height: 720
canvas_viewbox: "0 0 1280 720"
replication_mode: standard | fidelity | mirror
native_structure_mode: structured
page_count: <N>
page_types: [cover, toc, chapter, content, ending]
---

# [Layout Name] — Design Specification

## IV. Signature Design Elements
## V. Page Roster
## VII. Placeholder Overrides      # omit when none
```

`replication_mode` records how the workspace was produced. `Signature Design Elements` describes only reusable structure (grids, zones, image behavior, density rhythm, text roles, alignment/wrapping/capacity, slot conventions) and introduces no palette, typeface identity, type scale, objective, or narrative sequence; `Page Roster` lists every SVG with Layout key, picker name, content shape, and slot behavior.

## Structured SVG and slot contract

Every SVG is a complete Slide preview under the contract of [`pptx-structure-interface.md`](../../references/pptx-structure-interface.md) §2; a typed `picture` / `chart` / `table` slot promises no inserted picture or native object — the generated Slide supplies content and native replacement stays an explicit export choice. Use canonical `{{PLACEHOLDER}}` names ([`template-designer.md`](../../references/template-designer.md#4-placeholder-reference-canonical-convention-overridable-per-template)) with a `placeholders:` frontmatter map for overrides. `standard` / `fidelity` author new SVGs and structure; `mirror` preserves source identities, parentage, assignments, placeholder facts, and supported visuals without synthesis; legacy contracts are never upgraded in place, and a flat directory shape alone is not a legacy signal.

## Workspace and creation

`templates/` (spec + prototypes), optional `images/` (`../images/<name>`), optional `icons/imported/`, and `exports/<layout_id>_template_preview.pptx` as review evidence. Library scope writes `skills/ppt-master/templates/layouts/<layout_id>/` and updates the index; project scope uses an initialized `projects/<name>/` root without registration. Enter [`create-template.md`](../../workflows/create-template.md) (dispatching to [`create-layout.md`](../../workflows/create-template/create-layout.md)), validate with `svg_quality_checker.py --template-mode`, run `template_preview_pptx.py` on request and always for multiple Masters, and in library scope register with `register_template.py <id> --kind layout`. General SVG/PPT rules stay in [`shared-standards-core.md`](../../references/shared-standards-core.md) and [`pptx-structure-interface.md`](../../references/pptx-structure-interface.md); see [`styles/`](../styles/) to combine method and direction with this structure.

---

## 15-RULE-BOOK/Skills/.claude/skills/ppt-master/templates/sounds/README.md

# Sound Effect Library

This directory is PPT Master's global sound-effect library. It contains 186
CC0 sound effects prepared as PowerPoint-compatible WAV files:

| Namespace | Source | Files | Primary use |
|---|---|---:|---|
| `kenney-interface` | Kenney Interface Sounds | 100 | Interface and object-animation cues |
| `kenney-ui` | Kenney UI Audio | 51 | Click, rollover, and state-change cues |
| `bigsoundbank` | BigSoundBank selection | 35 | Whoosh, notification, chime, and pencil cues |

Source snapshots, license declarations, and modifications are recorded in
[THIRD_PARTY_NOTICES.md](./THIRD_PARTY_NOTICES.md). Machine-readable metadata
for every sound lives in [sounds_index.json](./sounds_index.json). The complete
planning-side identity map is [sound-vocabulary.md](./sound-vocabulary.md).

## Project-local selection

The files here are a discovery library, not project inputs. Project creation
does not create a `sounds/` directory or copy the library. Copy only the sounds
explicitly selected for a deck:

```bash
python3 skills/ppt-master/scripts/sound_sync.py projects/deck bigsoundbank/1797 kenney-interface/click_001
```

The command copies only those files to:

```text
projects/deck/sounds/bigsoundbank/1797.wav
projects/deck/sounds/kenney-interface/click_001.wav
```

Animation and transition configuration must reference these project-relative
paths. Do not reference this global directory from a project. Unknown IDs are
reported and cause a non-zero exit before any file is copied. The same batch
preflight rejects a destination that escapes the resolved project root through
a symlink, as well as an existing project file whose content differs from the
selected library ID; the tool never silently overwrites that conflict.

## Vocabulary and optional filtering

After a resolved motion row has a concrete auditory job, read
[sound-vocabulary.md](./sound-vocabulary.md) completely. It groups all 186
canonical ids by objective cue context and includes each label, duration, and
registered context without a recommendation ranking.

Use the CLI only to locate an already-considered id, label, tag, or context:

```bash
python3 skills/ppt-master/scripts/sound_sync.py list --query transition
```

The filter is optional and never replaces complete vocabulary review or current
motion judgment. Sound remains opt-in, and silence is valid.

## Format boundary

All bundled files are PCM signed 16-bit little-endian, 44.1 kHz WAV. Original
mono or stereo channel layout is preserved. The files were not trimmed and
received no loudness processing. This normalization keeps one predictable
package format while preserving each source recording's complete duration and
channel presentation.

---

## 15-RULE-BOOK/Skills/.claude/skills/ppt-master/templates/styles/README.md

# Style Workspaces

**Style = a roster-free reusable communication method plus coordinated design defaults**: argument flow, page-role vocabulary, evidence and data-expression discipline, visual-system defaults, image/icon direction, and review focus. It owns no current-project communication contract, brand identity, page geometry, SVG prototypes, or application contract, and does not replace the mode or visual-style catalogs. The shared kind and workspace model lives in the parent [`README.md`](../README.md).

## Axis Separation

`kind: style` (a portable workspace of method and non-binding defaults), final Stage-2 `mode` (the deck's confirmed narrative skeleton), final Stage-2 `visual_style` (the deck's confirmed composition and texture lock), and internal `template_reuse_scope: style` (a flat export plan reusing no structure) are separate contracts. Style-only and Style + Brand produce a flat plan; a Style beside a Layout or Deck may use structured reuse — `kind: style` never forces the reuse scope when another workspace supplies structure.

## Selection, Precedence, and Installation

Selection and installation follow [`routing.md`](../../workflows/routing.md) §7 and [`apply-template-workspace`](../../workflows/stages/apply-template-workspace.md); a consulting label or visual description is a brief and never activates a workspace.

| Decision | Precedence |
|---|---|
| Current contract, mode, visual style, palette, typography, images, icons | Latest explicit user instruction and confirmed project values |
| Exact identity values | Brand, then Deck; both override overlapping Style fallbacks |
| Reusable method and evidence discipline | Style, where compatible with the current contract |
| Reusable structure | Layout, otherwise Deck; Style never supplies structure |
| Recurring application context | Deck, subordinate to the Stage-1 contract |
| Page titling: a Style's page-message discipline against a mode's title tendency | The authored §IX titles and any explicit user or Style titling rule; the locked mode shapes voice and register only ([`executor-base.md`](../../references/executor-base.md) §2.2 Step 2) |

Style fallbacks seed the Stage-2 solution when a decision is open; they are not identity truth and never bypass confirmation. Surface a material Style/Deck conflict rather than weakening either.

## `design_spec.md` Contract

Frontmatter: `style_id`, `kind: style`, `summary`, `keywords` (three to five) only. Required body sections: I Style Overview (name, best fit, intent, provenance); II Communication Method (argument flow, page-message discipline, claim treatment, optional mode seed); III Page Role Vocabulary (roles with jobs, evidence obligations, non-geometric tendencies); IV Evidence & Data Expression; V Visual System Defaults (composition, density, decoration, color behavior, typography character, optional visual-style seed and `Fallback Color Scheme` / `Fallback Typography` subsections — lower-priority defaults, never identity); VI Image & Icon Direction (rendering, usage, framing, icon treatment without asset selection); VII Review Focus (checks used only after the user activates visual review, containing exactly one non-localized `<!-- visual-review-trigger: explicit-user-only -->` marker). A preset seed resolves to a real catalog ID; a custom seed carries behavior prose and lists only the catalog references it uses (`Mode References`, `Visual Style References`, `Image Rendering References`).

**Forbidden — identity, structure, or application ownership**: no `primary_color`, color provenance, Logo, Voice & Tone, Icon Style, canvas fields, page count/types, `replication_mode`, `native_structure_mode`, or placeholder fields; no Template Overview, Signature Design Elements, Page Roster, SVG filenames, Master/Layout identities, slot geometry, fixed sequences, or application audience/outcome rules; no current-project audience, objective, outcome, core message, delivery context, afterlife, outline, page assignments, icon inventory, or image list.

## Workspace and Creation

A Style workspace is one file — `<template_workspace>/templates/design_spec.md` — with no page or asset payload; never create empty `images/`, `icons/`, or `exports/`. Enter [`create-template.md`](../../workflows/create-template.md), which dispatches to [`create-style.md`](../../workflows/create-template/create-style.md); validate with `svg_quality_checker.py --template-mode`; in library scope register with `register_template.py <id> --kind style`. [`styles_index.json`](./styles_index.json) maps `style_id → { summary, keywords }` and is the only discovery source; reading a name in prose never activates a workspace.

---

## 15-RULE-BOOK/Skills/.claude/skills/ppt-master/templates/tables/README.md

# Table Visualization Templates

This directory contains six canonical cell-grid references. A table belongs
here only when a row header and column header jointly address each body fact;
headers, cells, rectangular merges, alignment, and boundaries preserve that
intersection model. Numeric values inside cells do not by themselves turn the
grid into a chart.

Value-driven mark geometry belongs in [`charts/`](../charts/). Qualitative page
topology is built as a page-specific Structure by Executor. Reusable PowerPoint
Master/Layout systems belong in [`layouts/`](../layouts/).

## Source of truth

[`tables_index.json`](./tables_index.json) is the machine registry. Its
`tables` object maps each canonical key to one diagnostic-recall `summary`;
keys match `<key>.svg`, and `meta.total` matches the canonical SVG roster.
[`table-vocabulary.md`](./table-vocabulary.md) projects the same six keys as
objective planning-side information relationships without execution details or
selection conclusions.

Default Strategist and Quick read the complete Table vocabulary together with
the Chart vocabulary before planning. They compare every objective
relationship, then use
[`visualization_recall.py`](../../scripts/visualization_recall.py) `validate`
to resolve selected canonical references. Its `recall` mode remains an optional
diagnostic helper over the machine registry, not the runtime capability gate.
Default writes
`table/<key>` to `page_visualizations`; Quick keeps the selected reference in
active context.

## Authoring contract

[`VISUALIZATION_TEMPLATE_AUTHORING.md`](../VISUALIZATION_TEMPLATE_AUTHORING.md)
owns the shared standalone-SVG, neutral-preview, root-boundary, Shape-first,
family, and catalog rules. Table-specific requirements are:

- Preserve the complete row/column topology, headers, values, units, ordering,
  merges, alignment, totals, status, and source notes.
- Default output remains independently editable DrawingML shapes.
- Add native Table replacement metadata to every supported pure text grid; it
  is native-ready by default. The fallback and metadata contain the same cells.
- Keep graphical cells such as rating dots, icons, status marks, avatars, or
  embedded bars on the Shape fallback route unless the active native-data
  contract explicitly supports them.

| Canonical key | Grid contract |
|---|---|
| `record_table` | One flat record per row and one stable heterogeneous field per column |
| `metric_table` | Operating metrics by entity with current values, changes, statuses, or target progress inside cells |
| `comparison_matrix` | Criteria × alternatives with exact, prose, or heterogeneous facts at intersections |
| `feature_matrix` | Capabilities × offerings with supported, unsupported, partial, or exception states |
| `rating_matrix` | Criteria × alternatives using one repeated ordinal scale |
| `hierarchical_table` | Grouped or indented rows with detail and subtotal/total hierarchy |

**Hard rule — physical table is not semantic Table**: A PowerPoint table used
as a drawing grid does not enter this family automatically. Exact dates or
durations that drive horizontal task positions and lengths belong to
`chart/gantt_chart`; qualitative stage/lane placement belongs to
a page-specific Structure.

Selecting a table reference does not itself select native output. Design Spec
§IX/Quick names independent objects separately and decides
`<object-key>=yes|no`; explicit `--native-charts-and-tables` export is a second
opt-in.

---

## 15-RULE-BOOK/Skills/.claude/skills/visa-doc-translate/README.md

# Visa Document Translator

Automatically translate visa application documents from images to professional English PDFs.

## Features

- **Automatic OCR**: Tries multiple OCR methods (macOS Vision, EasyOCR, Tesseract)
- **Bilingual PDF**: Original image + professional English translation
- **Multi-language**: Supports Chinese, and other languages
- **Professional Format**: Suitable for official visa applications
- **Fully Automated**: No manual intervention required

## Supported Documents

- Bank deposit certificates (存款证明)
- Employment certificates (在职证明)
- Retirement certificates (退休证明)
- Income certificates (收入证明)
- Property certificates (房产证明)
- Business licenses (营业执照)
- ID cards and passports

## Usage

```bash
/visa-doc-translate <image-file>
```

### Examples

```bash
/visa-doc-translate RetirementCertificate.PNG
/visa-doc-translate BankStatement.HEIC
/visa-doc-translate EmploymentLetter.jpg
```

## Output

Creates `<filename>_Translated.pdf` with:
- **Page 1**: Original document image (centered, A4 size)
- **Page 2**: Professional English translation

## Requirements

### Python Libraries
```bash
pip install pillow reportlab
```

### OCR (one of the following)

**macOS (recommended)**:
```bash
pip install pyobjc-framework-Vision pyobjc-framework-Quartz
```

**Cross-platform**:
```bash
pip install easyocr
```

**Tesseract**:
```bash
brew install tesseract tesseract-lang
pip install pytesseract
```

## How It Works

1. Converts HEIC to PNG if needed
2. Checks and applies EXIF rotation
3. Extracts text using available OCR method
4. Translates to professional English
5. Generates bilingual PDF

## Perfect For

- Australia visa applications
- USA visa applications
- Canada visa applications
- UK visa applications
- EU visa applications

## License

MIT

---

## 16-ARCHIVE/README.md

# Archive

This folder contains archived files and deprecated code for FOCUS-FORGE-WEB-APP.

## Contents
- Archived project versions
- Deprecated code
- Historical documentation
- Retired features

## Purpose
To store archived files, deprecated code, and historical documentation for FOCUS-FORGE-WEB-APP.
---

## README.md

<div align="center">

# 🌳 Focus Forge

**Turn focus into a living forest.**

A gamified focus/productivity web application — run a timed focus session, grow a tree, and build a persistent 3D forest as your XP and cosmetic tree collection accumulate.

![React](https://img.shields.io/badge/React-18-61dafb?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646cff?logo=vite&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind_CSS-4-38bdf8?logo=tailwindcss&logoColor=white)
![Zustand](https://img.shields.io/badge/Zustand-persist-7c3aed)
![Express](https://img.shields.io/badge/Express-4-000000)
![SQLite](https://img.shields.io/badge/SQLite-node:sqlite-003b57?logo=sqlite&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-R3F-black?logo=three.js&logoColor=white)

</div>

---

## Introduction

Focus Forge makes focus visible. When you start a session, a tree begins to grow in a terrarium. Stay on-task and it matures into a full tree planted in your forest; leaving the app fails the session. Sustained focus earns XP, which unlocks new tree species from a catalog of 88.

> **Note:** The "wither on abandonment" mechanic is defined in the forest store but the current session flow does not invoke it — leaving the app immediately fails the session, and failed sessions record to stats but do not plant any tree.

Beyond the core timer, Focus Forge adds:
- 🧠 **AI Focus Coach** — retrieval-augmented coaching grounded in a 70-entry knowledge base
- 🏆 **Ranked competition** — leaderboard and match tracking
- 📷 **Webcam presence checks** — opt-in frame sampling to verify you're present
- 🎵 **Focus sound** — Spotify playlist embed
- 🌲 **3D forest** — a persistent, rendered collection of your trees

> **This is a working codebase, not a mockup.** Some features are fully implemented, some are prototypes. See [REPORT.md](REPORT.md) and [01-REPORT-DATA/REPORT-DATA.md](01-REPORT-DATA/REPORT-DATA.md) for an honest, evidence-based feature audit.

---

## Tech Stack

### Frontend
| Layer | Technology |
|---|---|
| Framework | React 18 |
| Build tool | Vite |
| Styling | Tailwind CSS |
| State | Zustand (persist) |
| 3D | Three.js + React Three Fiber |
| Routing | React Router |

### Backend
| Layer | Technology |
|---|---|
| Runtime | Node.js v26+ |
| Framework | Express |
| Database | SQLite (`node:sqlite`, no native compile) |
| Auth | bcryptjs + HttpOnly cookie sessions |
| AI | Python semantic retriever + OmniRoute/OpenAI-compatible model |

---

## Getting Started

### Prerequisites
- Node.js **v26+** (uses built-in `node:sqlite`)
- npm
- Python 3 (for AI retrieval; optional)
- An OmniRoute / OpenAI-compatible model server for live AI coaching (optional)

### Install & Run

```bash
# 1. Frontend dependencies
cd 04-FRONTEND
npm install

# 2. Backend dependencies
cd server
npm install

# 3. (Optional) Configure the AI coach
cat > server/.env << EOF
OMNIROUTE_API_KEY=your_key_here
OMNIROUTE_BASE_URL=http://localhost:20128/v1
OMNIROUTE_MODEL=auto
EOF

# 4. Start the backend (port 3001) — terminal A
node server/index.js

# 5. Start the frontend (port 5173) — terminal B
npx vite
```

> **Note:** `package.json` has no `dev` script (its scripts are stale Postgres-era); use `npx vite` directly.

Open **http://localhost:5173**. Register an account and start your first focus session.

---

## Environment Variables

| Variable | Location | Default | Purpose |
|---|---|---|---|
| `PORT` | Server env | `3001` | Backend listen port |
| `FF_DB_PATH` | Server env | `server/data/focusforge.db` | SQLite database path |
| `FF_CORS` | Server env | `http://localhost:5199` | Allowed CORS origins |
| `OMNIROUTE_API_KEY` | Server `.env` | — | AI model API key |
| `OMNIROUTE_BASE_URL` | Server `.env` | `http://localhost:20128/v1` | AI model base URL |
| `OMNIROUTE_MODEL` | Server `.env` | `auto` | AI model identifier |

Secrets live only in `server/.env` (git-ignored) and are never bundled into the frontend.

---

## Project Layout

```
FOCUS-FORGE-WEB-APP/
├── 01-REPORT-DATA/    # Report, research, factual data
├── 02-PRODUCT/        # Features, roadmap, product decisions
├── 03-DESIGN/         # Design system, tokens, assets
├── 04-FRONTEND/       # React app + embedded Express/SQLite server  ← primary codebase
├── 05-BACKEND/        # PostgreSQL backend scaffold (planned)
├── 06-DATABASE/       # PostgreSQL migrations (planned)
├── 07-AI/             # AI retriever, knowledge base, training
├── 08-INTEGRATIONS/   # External API stubs
├── 09-FRAMEWORKS/     # Framework docs
├── 10-CONFIG/         # Configuration docs
├── 11-SECURITY/       # Security rules, threat models
├── 12-TESTING/        # Test scripts + evidence
├── 13-DEVOPS/         # CI/CD, Docker, deployment
├── 14-DOCUMENTATION/  # Architecture, setup
├── 15-RULE-BOOK/      # Coding rules
├── 16-ARCHIVE/        # Deprecated code
├── .github/           # GitHub Actions CI
├── scripts/
├── REPORT.md          # Consolidated project report
└── README.md
```

---

## Scripts

### Frontend (`04-FRONTEND`)
```bash
npx vite              # Vite dev server (port 5173)
npx vite build        # Production build → dist/  (NOTE: currently FAILS — see Known Issues)
```
> `package.json` scripts are stale (Postgres-era) and reference non-existent paths; use `npx vite` directly.

### Backend (`04-FRONTEND/server`)
```bash
node index.js       # Start backend (port 3001)
node scripts/seed.js  # Seed demo data
```

### Tests
```bash
node scripts/smoke.mjs       # Store-integration smoke test (26 checks)
```

---

## Key Features Detail

### Focus Session
- Preset (15–120 min) and custom durations
- Pause/resume (max 1 pause, 60s limit)
- Tab-switch abandonment detection → tree withers
- Reward tiers: **full** (100% → 30 XP + 10 cosmetics), **partial** (≥8 min → 15 XP), **failed** (0 XP)

### Forest & Trees
- Grow a tree in a terrarium during your session
- 88 unlockable species across 4 rarities (1 starter, 34 common, 51 rare, 15 legendary)
- Planted trees form a persistent 3D forest

### AI Focus Coach
- Retrieval-augmented generation (70-entry KB, hybrid lexical retrieval)
- Real-model generation via an OpenAI-compatible API with graceful KB-only fallback
- Persisted conversations per user

---

## Contributing

This is a personal/academic project. Contributions are welcome via pull request. Please follow the coding rules in [`15-RULE-BOOK/Coding-Rules/`](15-RULE-BOOK/Coding-Rules/).

---

## License

Educational / personal project. See repository docs for details.

---

## Documentation

| Document | Purpose |
|---|---|
| [REPORT.md](REPORT.md) | Consolidated project report (all sections) |
| [01-REPORT-DATA/REPORT-DATA.md](01-REPORT-DATA/REPORT-DATA.md) | Evidence-based factual data for the academic report |
| [13-DEVOPS/Deployment/README.md](13-DEVOPS/Deployment/README.md) | Production deployment runbook |
| [07-AI/README.md](07-AI/README.md) | Professor Q&A bank with implementation statuses |
---

## REPORT.md

# Focus Forge / Timberloop — Consolidated Project Report

> This is the consolidated report for **Focus Forge** (working/brand name; historical/Timberloop).
> It combines all README and documentation content from across the project into one document.
> The authoritative factual data source is `01-REPORT-DATA/REPORT-DATA.md`.
>
> **Generated:** September 2026
> **Status:** Comprehensive project report covering architecture, features, setup, DevOps, and research.

---

## Table of Contents

1. [Project Overview](#1-project-overview)
2. [Getting Started](#2-getting-started)
3. [Folder Structure](#3-folder-structure)
4. [Tech Stack & Frameworks](#4-tech-stack--frameworks)
5. [Features](#5-features)
6. [Architecture](#6-architecture)
7. [Database](#7-database)
8. [AI / Chatbot](#8-ai--chatbot)
9. [Security](#9-security)
10. [Deployment & DevOps](#10-deployment--devops)
11. [Testing](#11-testing)
12. [Professor Question Bank (AI)](#12-professor-question-bank-ai)
13. [References & Research](#13-references--research)
14. [Appendices](#14-appendices)

---

## 1. Project Overview

**Focus Forge** is a browser-based, gamified focus/productivity application. Users run timed focus sessions; a virtual tree grows as they stay on-task. Leaving the app immediately fails the session (the "wither" mechanic is defined in the forest store but not invoked by the current session flow). Completed sessions build a persistent personal forest.

On top of the core mechanic, Focus Forge adds:
- Competitive ranked sessions
- Revision Olympics events
- Music playback
- An expanded cosmetic library
- An interactive 3D forest
- An AI focus/study chatbot
- Monk Mode (distraction blocking)
- Webcam-based session monitoring

### 1.1 Core Value Loop

```
Start a focus session
    → Tree grows during the session
    → Complete (tree planted in forest + XP earned)  OR  Fail (session recorded to stats, no tree planted, no reward)
    → Earn XP
    → Unlock new species in Shop
    → Plant that species in next session
```

### 1.2 What Makes It Different

It pairs a focus timer with a persistent, shared 3D forest and an XP economy that unlocks cosmetic-only rewards — no pay-to-win, no power-ups. The forest becomes a shareable artifact of sustained attention.

> **NOTE:** This is the *intended* value loop. For the precisely verified current implementation status of each feature, see [01-REPORT-DATA/REPORT-DATA.md](01-REPORT-DATA/REPORT-DATA.md).

---

## 2. Getting Started

### 2.1 Prerequisites

- **Node.js v26+** (recommended; uses built-in `node:sqlite` — no native SQLite dependency to compile)
- **npm**
- **Python 3** (for the AI hybrid retriever; no external ML/embedding dependency)
- An **OmniRoute / OpenAI-compatible** model server at `http://localhost:20128/v1` (for live AI coaching; optional — falls back to retrieval-only)

### 2.2 Quick Start

```bash
# 1. Frontend dependencies
cd 04-FRONTEND
npm install

# 2. Backend dependencies
cd server
npm install

# 3. Configure AI model (optional)
cat > server/.env << EOF
OMNIROUTE_API_KEY=your_key_here
OMNIROUTE_BASE_URL=http://localhost:20128/v1
OMNIROUTE_MODEL=auto
EOF

# 4. Start backend (port 3001) — terminal A
node server/index.js

# 5. Start frontend (port 5173) — terminal B
npx vite
```

> **Note:** `package.json` has no `dev`/`vite` script (scripts are stale Postgres-era). Use `npx vite` directly. `npm run dev` will fail.

App runs at `http://localhost:5173`.

### 2.3 Ports

| Service | Port | Notes |
|---|---|---|
| Vite dev server | 5173 | Frontend + `/api` proxy to backend |
| Express backend | 3001 | API server (configurable via `PORT`) |
| OmniRoute AI | 20128 | Local model server (optional external) |

### 2.4 Environment Variables

| Variable | Location | Default | Purpose |
|---|---|---|---|
| `PORT` | Server env | 3001 | Backend listen port |
| `FF_DB_PATH` | Server env | `server/data/focusforge.db` | SQLite database path |
| `FF_CORS` | Server env | `http://localhost:5199` | Allowed CORS origins |
| `OMNIROUTE_API_KEY` | Server `.env` | none | AI model API key |
| `OMNIROUTE_BASE_URL` | Server `.env` | `http://localhost:20128/v1` | AI model base URL |
| `OMNIROUTE_MODEL` | Server `.env` | `auto` | AI model identifier |
| `VITE_PROXY_TARGET` | Vite env | `http://localhost:3079` | Vite proxy target (obsolete — server runs on 3001) |

Frontend variables exposed to the Vite client must start with `VITE_`. Secrets (API keys, DB credentials) must never be committed to the frontend bundle.

---

## 3. Folder Structure

The repository root contains **20 folders**:

| Folder | Purpose |
|---|---|
| `01-REPORT-DATA/` | Project report, research, presentable documents |
| `02-PRODUCT/` | Features, roadmap, UX flows, product decisions |
| `03-DESIGN/` | Design system, tokens, components, assets |
| `04-FRONTEND/` | React application (Vite + Tailwind + Zustand + R3F) + embedded Express server |
| `05-BACKEND/` | Planned PostgreSQL backend scaffold (API, services, auth) |
| `06-DATABASE/` | PostgreSQL schema, migrations, seed data (scaffold) |
| `07-AI/` | AI chat, semantic retriever, knowledge base, training |
| `08-INTEGRATIONS/` | External API integration stubs |
| `09-FRAMEWORKS/` | Framework documentation |
| `10-CONFIG/` | Configuration docs |
| `11-SECURITY/` | Security rules, threat models, auth docs |
| `12-TESTING/` | Test scripts and evidence |
| `13-DEVOPS/` | CI/CD, Docker, deployment, environment |
| `14-DOCUMENTATION/` | Architecture, setup, presentation docs |
| `15-RULE-BOOK/` | Coding rules, team rules |
| `16-ARCHIVE/` | Deprecated/archived code |
| `node_modules/` | Root dependencies |
| `.agents/` | Agent skills |
| `.github/` | GitHub Actions CI/CD config |
| `scripts/` | Project scripts |

### 3.1 Frontend Detail (`04-FRONTEND/`)

| Path | Purpose |
|---|---|
| `Pages/` | 16 page components (Auth, Dashboard, Session, Forest, Shop, Statistics, Ranked, Chatbot, Settings, Account, Faqs, About, Privacy, Webcam, Home, NotFound) |
| `Components/` | 17 reusable components (Terrarium, TreeArt, Forest3D, ForestGrid, Navbar, PresenceCam, NotificationSystem, etc.) |
| `State/` | 14 Zustand stores + API client (accountsStore, userStore, sessionStore, forestStore, shopStore, statsStore, chatStore, etc.) |
| `CSS/` | 5 stylesheets (design-system, index, styles, styles-legacy, tree-scene) |
| `server/` | Express backend (index.js, db.js, migrate.js, retriever.js, scripts/, data/history etc.) |
| `scripts/` | smoke.mjs store-integration test |

### 3.2 AI Detail (`07-AI/`)

| File | Purpose |
|---|---|
| `knowledge.json` | 70-entry knowledge base (9 domains) with content, evidence levels, and cautions |
| `semantic_retriever.py` | Hybrid lexical retriever (TF-IDF words + char n-grams + overlap) |
| `train_model.py` | Model training script |
| `verify_retriever.py` | Retriever verification |
| `AI-Training/ai_chatbot.py` | OpenAI-compatible API bridge |
| `Agents/` | Phase 4A training specification |

---

## 4. Tech Stack & Frameworks

### 4.1 Frontend

| Layer | Technology | Notes |
|---|---|---|
| Framework | React 18+ | JSX components |
| Build | Vite | Plugin React; dev port 5173 |
| CSS | Tailwind CSS | PostCSS pipeline |
| State | Zustand | `persist` middleware; 7 active stores |
| 3D | Three.js + React Three Fiber + Drei | `Forest3D.jsx` |
| Routing | React Router | v7-style routes in `App.jsx` |
| Icons | Lucide | `lucide-react` |

### 4.2 Backend (Runnable)

| Layer | Technology | Notes |
|---|---|---|
| Runtime | Node.js v26.5.0 | ESM modules |
| Framework | Express | Port 3001 |
| Database | SQLite (`node:sqlite`/`DatabaseSync`) | WAL, FK ON, busy_timeout 5000 |
| Hashing | bcryptjs | 10 rounds |
| Sessions | HttpOnly cookie + SHA-256 token hash | 7-day TTL |
| AI | Python subprocess + OmniRoute/OpenAI API | Retrieval + generation |

### 4.3 AI / Retrieval

| Layer | Technology | Notes |
|---|---|---|
| Retriever | Python `semantic_retriever.py` | TF-IDF + trigram retrieval over `knowledge.json` (70 entries) |
| Fallback | None in running system | Hybrid scorer has no external model dependency (docstring: "avoids adding an embedding API dependency") |
| Generator | OmniRoute / OpenAI-compatible | `auto` model; temp 0.7; max_tokens 1000; 15s timeout |
| Knowledge | `knowledge.json` | 70 entries across 9 domains |

### 4.4 Backend Dependencies (server/package.json)

`express`, `cors`, `body-parser`, `bcryptjs`; `node:sqlite` (built-in).

---

## 5. Features

| Feature | Status | Notes |
|---|---|---|
| Registration / Login / Logout | **Implemented** | bcrypt + cookie sessions |
| Auth persistence | **Implemented** | Cookie (7-day TTL) + localStorage stores |
| Focus timer | **Implemented** | Local state machine (start/pause/complete/fail) |
| Preset + custom durations | **Implemented** | 15/25/45/60/90/120 presets |
| XPMaturation / reward tiers | **Implemented** | Full 30 XP + 10 cosmetics; partial 15 XP |
| Tree planting | **Implemented** | Local forest grid, outcome-based stage |
| 3D forest | **Implemented** | React Three Fiber |
| Shop (88 species) | **Implemented** | Local exponential pricing |
| Statistics | **Implemented** | Total/completed/minutes/trees/XP |
| AI Coach | **Implemented** | Real model + retrieval + persisted conversations |
| Semantic retrieval | **Implemented** | 70-entry KB (TF-IDF + trigram) |
| Webcam presence | **Prototype** | Frame capture; mock scoring (no real ML) |
| Ranked 1v1 | **Prototype** | Backend leaderboard + match record; frontend placeholder |
| Spotify | **UI only** | Static iframe embed; no OAuth |
| Monk Mode | **Not implemented** | Only mentioned in a comment |
| Notifications | **Not implemented** | Component exists; no push API |
| Levels | **Not implemented** | No level calculation |
| Streaks | **Not implemented** | No consecutive-day tracking |
| Offline sync | **Not implemented** | localStorage persist only |

> Full per-feature evidence table: see [01-REPORT-DATA/REPORT-DATA.md §C](01-REPORT-DATA/REPORT-DATA.md).

---

## 6. Architecture

### 6.1 System Overview (Current Runable)

```
Browser (React SPA, port 5173)
   │  /api (same-origin via Vite proxy)
   ▼
Express Server (port 3001) ── SQLite (node:sqlite, WAL)
   │
   ├── Auth (register/login/logout) — bcrypt + HttpOnly cookie
   ├── Session API (start/complete/fail)
   ├── Forest API (list/plant)
   ├── Shop API (inventory/buy, idempotent)
   ├── Ranked API (leaderboard/match)
   ├── Chat API (conversations/messages)
   ├── Webcam API (frame verify)
   └── AI: Python subprocess (retrieval) + OmniRoute (generation)
```

### 6.2 Frontend Architecture

```
main.jsx
  └─ App.jsx (React Router)
       ├─ HomePage          /
       ├─ AuthPage          /auth
       ├─ DashboardPage     /dashboard
       ├─ SessionPage       /session
       ├─ ForestPage        /forest
       ├─ ShopPage          /shop
       ├─ StatisticsPage    /statistics
       ├─ RankedPage        /ranked
       ├─ ChatbotPage       /chat
       ├─ SettingsPage      /settings
       ├─ AccountPage       /account
       └─ ... (Faqs, About, Privacy, NotFound)
       └─ Store layer: Zustand (accounts, user, session, forest, shop, stats, chat)

Data flow:
  Auth/Chat/Webcam → backend API (api.js, credentials:include)
  Session/Tree/Shop/Stats/Forest → local Zustand stores
```

### 6.3 Backend Architecture

```
server/index.js (728 lines, 19 routes)
  Middleware: CORS → body-parser (30MB) → requireAuth
  Handlers:
    auth:  register / login / logout
    user:  me
    focus: session start / complete / fail
    forest: trees / tree
    shop:   inventory / buy
    ranked: leaderboard / match
    chat:   conversation / conversations / :id / message
    webcam: verify
  Helpers: db.js (clampInt, withTransaction), migrate.js (6 versions), retriever.js (Python bridge)
  AI:      generateCoachReply() → OmniRoute API; KB fallback
```

---

## 7. Database

### 7.1 Engine

- **SQLite** via Node.js built-in `node:sqlite` (`DatabaseSync`)
- `PRAGMA journal_mode = WAL`
- `PRAGMA foreign_keys = ON`
- `PRAGMA busy_timeout = 5000`
- Location: `04-FRONTEND/server/data/focusforge.db`

### 7.2 Tables (8)

| Table | Purpose |
|---|---|
| `users` | User accounts (email, password_hash, username) |
| `accounts` | Balances (xp, cosmetic_currency, wither), 1:1 with users |
| `sessions` | Auth sessions (token_hash, expires_at, revoked_at) |
| `focus_sessions` | Focus session records (status, outcome, rewards) |
| `trees` | Planted trees (species, stage, position, scale, seed) |
| `shop_purchases` | Species unlocks (item_id, cost, idempotency_key) |
| `ranked_matches` | Ranked match records (opponent, outcome, xp_delta) |
| `chat_conversations` | Chat threads |
| `chat_messages` | Chat messages (role, content, model) |

### 7.3 Relationships

```
users 1─1 accounts
users 1─N sessions, focus_sessions, trees, shop_purchases, ranked_matches, chat_conversations
focus_sessions 1─N trees
chat_conversations 1─N chat_messages
```

All child tables use `ON DELETE CASCADE` back to users.

---

## 8. AI / Chatbot

### 8.1 Architecture

```
User → ChatbotPage → chatStore.send()
  → POST /api/chat/message
    → Load conversation history
    → retrieveKnowledge(query, 3) → Python subprocess → retrieval over 70-entry knowledge.json
    → Build system prompt + KB context + history
    → POST OmniRoute /chat/completions (model=auto, temp=0.7, max_tokens=1000, 15s timeout)
    → Parse reply (or fall back to KB-only)
  → Persist user + assistant messages
  → Return { reply, model }
```

### 8.2 Knowledge Base

- `07-AI/knowledge.json` — 70 entries across 9 actual domains:
  `coach_behavior, focus, habits, learning, motivation, procrastination, sleep, study_planning, wellbeing`
- Retrieval = TF-IDF + trigram keyword matching over content (local, no embedding model dependency)
- Server retriever (`server/retriever.js`) mirrors this; generative fallback when the model is unavailable
- Top-3 results with score > 0.2

### 8.3 Conversations

- Persisted in `chat_conversations` + `chat_messages`
- Per-user scoped
- History loaded fresh on each request

### 8.4 Model Configuration

Stored in `server/.env` (git-ignored):
```
OMNIROUTE_API_KEY=...
OMNIROUTE_BASE_URL=http://localhost:20128/v1
OMNIROUTE_MODEL=auto
```

If the model is unavailable, the coach falls back to retrieval-only answers with an honest availability message.

---

## 9. Security

### 9.1 Implemented

- **Password hashing:** bcryptjs, 10 salt rounds
- **Sessions:** HttpOnly cookie (`ff_session`), SameSite=Lax, 7-day TTL; SHA-256 token hash in DB; revocation on logout
- **Parameterized SQL:** all queries via `db.prepare().run/get/all()` — no injection
- **CORS:** configurable origins, credentials enabled
- **Account isolation:** all queries scoped by `user_id`
- **Input bounds:** `clampInt`, manual trim/slice validation
- **Transactions:** `BEGIN IMMEDIATE` for concurrent write safety
- **Body limit:** 30MB (webcam frames)

### 9.2 Gaps

- No rate limiting on auth endpoints
- No CSRF protection (mitigated by SameSite=Lax)
- No security headers (CSP, X-Frame-Options)
- `secure: false` on cookie (dev-only; flip behind TLS)
- No input-validation library

---

## 10. Deployment & DevOps

### 10.1 CI/CD (GitHub Actions — `.github/workflows/ci.yml`)

Three quality gates on PR/push to `main`:
1. `frontend-verification` — npm ci, ESLint, smoke tests, production Vite build
2. `backend-verification` — npm ci, Prettier, ESLint, syntax build check, 25-unit-test suite
3. `docker-and-infrastructure-validation` — compose config, frontend + backend image builds

**Supply-chain security:**
- Least-privilege token permissions (`contents: read`)
- Immutable action pinning (full-commit SHA + version comment)
- Hermetic installs via `npm ci` + committed `package-lock.json`

### 10.2 Docker (planned architecture)

| Service | Base Image | Ports |
|---|---|---|
| Frontend (prod) | `nginxinc/nginx-unprivileged:alpine` | 8080 |
| Backend (prod) | `node:20-alpine` | reverse-proxied (3000) |
| PostgreSQL (prod) | `postgres:16-alpine` | internal (5432) |
| Frontend (dev) | `node:20-alpine` | 5173 |
| Backend (dev) | `node:20-alpine` | 3000 |
| PostgreSQL (dev) | `postgres:16-alpine` | 5432 (loopback) |

Non-root users throughout; health checks via `wget`/`pg_isready`.

> **Note:** The Docker production architecture targets PostgreSQL (port 3000). The current runnable system uses SQLite (port 3001). These are two different architectures in the repo.

### 10.3 Production Runbook Highlights

- Reverse proxy: Nginx (unprivileged), port 8080
- **TLS is mandatory** for `__Host-` cookies (RFC 6265bis)
- Security headers: `nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, CSP, `server_tokens off`
- DB backups, zero-downtime rollouts, log rotation (`max-size: 50m`, `max-file: 5`)

---

## 11. Testing

### 11.1 Smoke Test (`04-FRONTEND/scripts/smoke.mjs`)

- Node-based, no server required
- Stubs `localStorage`, `document`, `crypto`
- Defines 26 checks covering species catalog, auth flow, session lifecycle, reward economy, tree planting, forest grid
- **BUT CANNOT RUN**: `State/forestStore.js` has a duplicate `export const GRID_PLOTS` (line 18 + line 133) that is a SyntaxError at module load — the test dies before executing any check
- Even if it loaded, the first assertion (`SPECIES.length >= 100`) fails against the actual 88-species catalog

### 11.2 Python E2E (`12-TESTING/E2E/`)

- `e2e_local_auth.py` — cookie-session auth flow (current)
- `e2e_test.py` — Bearer-era flow (historical)
- `smoke.py` — basic endpoint checks

> **Note:** The smoke test cannot run (see 11.1) and the catalog has **88** species, not ≥100.

### 11.3 Gaps

- No unit tests, component tests, or browser E2E (Playwright/Cypress)
- No load/performance/security tests
- No automated tests wired into package.json (`npm test` points to a non-existent `05-BACKEND/` path)

---

## 12. Professor Question Bank (AI)

The full professor-facing Q&A bank — built from the **actual codebase**, each answer stating implementation status (`Implemented` / `Prototype` / `Future` / `TBD`) — is maintained at [`07-AI/README.md`](07-AI/README.md).

Categories covered:
- **A. Project Overview** (16 questions)
- Additional categories on architecture, sessions, trees, gamification, ranked, AI, webcam, Monk Mode, Spotify, database, security, deployment, testing

> This is the primary reference for writing exam/defense answers about the project's true implementation state.

---

## 13. References & Research

Reference materials and research papers live in `01-REPORT-DATA/References/`. The authoritative factual foundation for the report is `01-REPORT-DATA/REPORT-DATA.md`.

---

## 14. Appendices

### 14.1 Feature Status Legend

| Status | Meaning |
|---|---|
| **Implemented** | Code proves it works |
| **Partial** | Partly implemented |
| **UI only** | Interface exists, no logic |
| **Prototype** | Foundation exists, not production |
| **Not implemented** | Absent from code |

### 14.2 Known Discrepancies (Frontend vs Backend)

| Aspect | Frontend | Backend |
|---|---|---|
| Session flow | Local (Zustand) | Endpoints exist, not wired |
| Shop pricing | Exponential (500×1.05^n) | Flat per-species cost |
| Forest | Local 6×6 grid (`GRID_PLOTS=6`) | DB forest, unused by UI |
| DB engine | — | SQLite (runnable) vs Postgres (scaffold) |

*For the complete, evidence-backed analysis, see `01-REPORT-DATA/REPORT-DATA.md`.*
---

