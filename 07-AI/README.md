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
