# Timberloop Report Evidence — Comprehensive Raw Source Dump

**Purpose:** Verified, line-referenced raw data extracted directly from the live Timberloop codebase on **2026-12-24**. Kept separate from the chapter/report outline in `14-DOCUMENTATION/PROJECT_REPORT.md`.

**Branch / Root:** `D:\Collection\Forest\FOCUS-FORGE-WEB-APP` · Node engine `>=22.12.0`

---

## 1. Documentation Discrepancy & Verification Register

Every item below was checked directly against the live source code on 2026-12-24.

| Topic | Claim in `PROJECT_REPORT.md` prose | Actual Live Code | Evidence |
|---|---|---|---|
| `server/index.js` size | 1,356 lines, 29 inline routes | **283 lines**, 1 inline route (`GET /api/health`); routes refactored into 12 modules under `04-FRONTEND/server/routes/` | `04-FRONTEND/server/index.js:184`, `routes/*.js` |
| Backend route modules | 4 (`auth`, `goals`, `roadmaps`, `admin`) | **12** (`account`, `admin`, `auth`, `chat`, `forest`, `goals`, `misc`, `ranked`, `roadmaps`, `sessions`, `shop`, `stats`) | `04-FRONTEND/server/routes/` |
| Species unlock cost | 35–190 XP, avg 64 XP (Sections 3.2 & 5.2) | **175–950 XP, avg paid 319 XP** (matches auto-metrics) | `04-FRONTEND/app/src/State/species.js` |
| Database table count | 23 tables incl. `schema_migrations` (Section 4.4) | **25** `CREATE TABLE` in SQLite `migrate.js`; **26** in PostgreSQL migrations (adds `user_workspace_prefs`) | `04-FRONTEND/server/migrate.js`, `migrations/postgres/` |
| Postgres migration numbering | 14 files (Section 4.3) / 16 files (auto-metrics) | **16 SQL files**, including duplicate prefix `011_admin_intent.sql` and `011_schema_migrations.sql` | `04-FRONTEND/server/migrations/postgres/` |
| Frontend deps / devDeps | 10 / 23 (auto-metrics) | **16 dependencies / 21 devDependencies** in `04-FRONTEND/app/config/package.json` | `04-FRONTEND/app/config/package.json` |
| Server deps / devDeps | 7 / 5 (auto-metrics) | **7 dependencies / 5 devDependencies** | `04-FRONTEND/server/package.json` |

---

## 2. Backend API Endpoint Inventory (Live Express Routes)

Extracted from `04-FRONTEND/server/index.js` and `04-FRONTEND/server/routes/*.js`.

| Module | Method & Route | Auth / Middleware | Line |
|---|---|---|---|
| `index.js` | `GET /api/health` | Public | 184 |
| `account.js` | `GET /user/me` | `requireAuth` | 45 |
| `account.js` | `GET /account/export` | `requireAuth`, `rateLimit('general')` | 50 |
| `account.js` | `DELETE /account` | `requireAuth`, `rateLimit('general')` | 107 |
| `admin.js` | `GET /overview` | Admin router middleware | 43 |
| `admin.js` | `GET /users` | Admin router middleware | 113 |
| `admin.js` | `PATCH /users/:id` | Admin router middleware | 142 |
| `admin.js` | `GET /system` | Admin router middleware | 169 |
| `admin.js` | `GET /activity` | Admin router middleware | 182 |
| `auth.js` | `POST /register` | `guardOrigin`, `limit('auth')` | 43 |
| `auth.js` | `POST /login` | `guardOrigin`, `limit('auth')` | 107 |
| `auth.js` | `POST /verify-email` | `guardOrigin`, `limit('auth')` | 138 |
| `auth.js` | `POST /resend-verification` | `guardOrigin`, `limit('auth')` | 151 |
| `auth.js` | `POST /forgot-password` | `guardOrigin`, `limit('auth')` | 168 |
| `auth.js` | `POST /reset-password` | `guardOrigin`, `limit('auth')` | 185 |
| `auth.js` | `POST /logout` | `requireAuth`, `limit('auth')` | 203 |
| `chat.js` | `GET /context` | `requireAuth` | 132 |
| `chat.js` | `POST /conversation` | `requireAuth` | 142 |
| `chat.js` | `GET /conversations` | `requireAuth` | 155 |
| `chat.js` | `GET /conversation/:id` | `requireAuth` | 160 |
| `chat.js` | `POST /message` | `requireAuth`, `rateLimit('chat')` | 167 |
| `chat.js` | `POST /message/stream` | `requireAuth`, `rateLimit('chat')` | 216 |
| `forest.js` | `GET /trees` | `requireAuth` | 36 |
| `forest.js` | `POST /tree` | `requireAuth` | 42 |
| `goals.js` | `POST /` | `requireAuth`, `rateLimit('general')` | 20 |
| `goals.js` | `GET /` | `requireAuth` | 37 |
| `goals.js` | `GET /:id` | `requireAuth` | 50 |
| `goals.js` | `PATCH /:id` | `requireAuth`, `rateLimit('general')` | 62 |
| `goals.js` | `DELETE /:id` | `requireAuth`, `rateLimit('general')` | 93 |
| `goals.js` | `POST /:id/roadmap` | `requireAuth`, `rateLimit('general')` | 105 |
| `goals.js` | `GET /:id/roadmap` | `requireAuth` | 118 |
| `goals.js` | `POST /:id/roadmap/generate` | `requireAuth`, `rateLimit('general')` | 130 |
| `misc.js` | `POST /webcam/verify` | `requireAuth`, `rateLimit('webcam')`, `jsonBig` | 30 |
| `misc.js` | `POST /sync/offline-session` | `requireAuth`, `rateLimit('general')` | 63 |
| `misc.js` | `GET /monk-mode/config` | `requireAuth` | 90 |
| `misc.js` | `PUT /monk-mode/config` | `requireAuth`, `rateLimit('general')` | 104 |
| `misc.js` | `GET /monk-mode/enforce` | `requireAuth` | 129 |
| `misc.js` | `GET /audit/trail` | `requireAuth`, `rateLimit('general')` | 140 |
| `ranked.js` | `GET /leaderboard` | `requireAuth`, `rateLimit('general')` | 89 |
| `ranked.js` | `POST /match` | `requireAuth`, `rateLimit('ranked')` | 123 |
| `ranked.js` | `GET /duels` | `requireAuth`, `rateLimit('general')` | 193 |
| `ranked.js` | `POST /duels` | `requireAuth`, `rateLimit('ranked')` | 197 |
| `ranked.js` | `POST /duels/:id/join` | `requireAuth`, `rateLimit('ranked')` | 213 |
| `ranked.js` | `POST /duels/:id/cancel` | `requireAuth`, `rateLimit('ranked')` | 225 |
| `ranked.js` | `POST /duels/:id/complete` | `requireAuth`, `rateLimit('ranked')` | 316 |
| `ranked.js` | `POST /duels/:id/abandon` | `requireAuth`, `rateLimit('ranked')` | 319 |
| `roadmaps.js` | `GET /:id` | `requireAuth` | 17 |
| `roadmaps.js` | `DELETE /:id` | `requireAuth`, `rateLimit('general')` | 29 |
| `roadmaps.js` | `POST /:id/nodes` | `requireAuth`, `rateLimit('general')` | 41 |
| `roadmaps.js` | `PATCH /nodes/:id` | `requireAuth`, `rateLimit('general')` | 63 |
| `roadmaps.js` | `DELETE /nodes/:id` | `requireAuth`, `rateLimit('general')` | 83 |
| `roadmaps.js` | `PATCH /:id/order` | `requireAuth`, `rateLimit('general')` | 95 |
| `roadmaps.js` | `POST /nodes/:id/dependencies` | `requireAuth`, `rateLimit('general')` | 113 |
| `roadmaps.js` | `DELETE /dependencies/:id` | `requireAuth`, `rateLimit('general')` | 142 |
| `sessions.js` | `GET /active` | `requireAuth` | 66 |
| `sessions.js` | `GET /:id` | `requireAuth` | 79 |
| `sessions.js` | `POST /start` | `requireAuth` | 87 |
| `sessions.js` | `POST /complete` | `requireAuth`, `rateLimit('general')`, `validateSessionCompletion` | 103 |
| `sessions.js` | `POST /fail` | `requireAuth`, `rateLimit('general')` | 250 |
| `shop.js` | `GET /inventory` | `requireAuth` | 29 |
| `shop.js` | `POST /buy` | `requireAuth`, `rateLimit('shop')` | 56 |
| `shop.js` | `POST /cosmetics/buy` | `requireAuth`, `rateLimit('shop')` | 112 |
| `shop.js` | `POST /cosmetics/equip` | `requireAuth`, `rateLimit('shop')` | 154 |
| `shop.js` | `GET /catalog` | `requireAuth`, `rateLimit('general')` | 172 |
| `stats.js` | `GET /summary` | `requireAuth`, `rateLimit('general')` | 12 |
| `stats.js` | `GET /daily` | `requireAuth`, `rateLimit('general')` | 56 |

---

## 3. Database Schema & Migrations Inventory

### 3.1 SQLite Tables (`04-FRONTEND/server/migrate.js`) — 25 tables

| Table | Line |
|---|---:|
| `users` | 9 |
| `accounts` | 20 |
| `sessions` | 38 |
| `focus_sessions` | 49 |
| `trees` | 72 |
| `shop_purchases` | 96 |
| `ranked_matches` | 111 |
| `chat_conversations` | 124 |
| `chat_messages` | 133 |
| `auth_attempts` | 148 |
| `ratings` | 159 |
| `offline_sync_logs` | 169 |
| `monk_mode_configs` | 182 |
| `audit_events` | 192 |
| `integrity_events` | 203 |
| `knowledge_embeddings` | 216 |
| `goals` | 227 |
| `roadmaps` | 242 |
| `roadmap_nodes` | 251 |
| `roadmap_dependencies` | 267 |
| `milestones` | 278 |
| `auth_tokens` | 295 |
| `rate_limit_counters` | 323 |
| `cosmetic_purchases` | 335 |
| `schema_migrations` | 350 |

### 3.2 PostgreSQL Migrations (`04-FRONTEND/server/migrations/postgres/`) — 16 files, 26 tables

| File | Table(s) created |
|---|---|
| `001_users_accounts.sql` (40 lines) | `users`, `accounts` |
| `002_sessions_focus_sessions.sql` (60 lines) | `sessions`, `focus_sessions` |
| `003_trees.sql` (30 lines) | `trees` |
| `004_shop_purchases.sql` (17 lines) | `shop_purchases` |
| `005_ranked_ratings.sql` (24 lines) | `ranked_matches`, `ratings` |
| `006_chat.sql` (26 lines) | `chat_conversations`, `chat_messages` |
| `007_auth_offline_monk.sql` (38 lines) | `auth_attempts`, `offline_sync_logs`, `monk_mode_configs` |
| `008_audit_integrity.sql` (25 lines) | `audit_events`, `integrity_events` |
| `009_knowledge_embeddings.sql` (12 lines) | `knowledge_embeddings` |
| `010_goals_roadmaps.sql` (64 lines) | `goals`, `roadmaps`, `roadmap_nodes`, `roadmap_dependencies`, `milestones` |
| `011_admin_intent.sql` (4 lines) | ALTER / intent column addition |
| `011_schema_migrations.sql` (9 lines) | `schema_migrations` |
| `012_workspace_state.sql` (8 lines) | `user_workspace_prefs` |
| `013_auth_email_tokens.sql` (15 lines) | `auth_tokens` |
| `014_rate_limit_counters.sql` (10 lines) | `rate_limit_counters` |
| `015_cosmetics.sql` (16 lines) | `cosmetic_purchases` |

---

## 4. Backend File Inventory (`04-FRONTEND/server/`)

### Core runtime
`config.js` (126), `databaseService.js` (160), `db.js` (66), `embeddings.js` (125), `health.js` (49), `index.js` (283), `migrate.js` (338), `postgresMigrate.js` (26), `retriever.js` (615), `scheduler.js` (84), `security.js` (273), `testDb.js` (27), `testPgConnection.js` (60).

### Route modules (`routes/`) — 12 files
`account.js` (126), `admin.js` (212), `auth.js` (189), `chat.js` (270), `forest.js` (102), `goals.js` (132), `misc.js` (129), `ranked.js` (296), `roadmaps.js` (144), `sessions.js` (245), `shop.js` (163), `stats.js` (77).

### Services (`services/`) — 19 files
`accountView.js` (33), `auditLog.js` (32), `authTokens.js` (10), `coachContext.js` (84), `coachFallback.js` (110), `coachPrompt.js` (14), `duelHub.js` (141), `emailService.js` (60), `goalService.js` (148), `http.js` (24), `modelProvider.js` (53), `monitoring.js` (39), `ollamaChat.js` (153), `rankedService.js` (108), `rateLimitStore.js` (79), `roadmapAi.js` (263), `roadmapService.js` (377), `sqlPlaceholders.js` (4), `validation.js` (150).

### Scripts (`scripts/`) — 6 files
`backup-restore-test.mjs` (77), `phase-tests.mjs` (438), `security-smoke.mjs` (575), `seed.js` (302), `seedFakeUsers.js` (115), `seedFakeUsers.mjs` (131).

### Unit tests (`test/`) — 18 files
`authTokens.test.js` (16), `coachContext.test.js` (83), `config.test.js` (144), `dependencies.test.js` (104), `duelHub.test.js` (57), `emailService.test.js` (48), `example.test.js` (6), `globalSetup.js` (50), `goals.test.js` (49), `knowledgeRetrieval.test.js` (43), `monitoring.test.js` (36), `ollamaChat.test.js` (175), `rateLimitStore.test.js` (112), `retrieval.test.js` (126), `security.test.js` (87), `sqliteMigrations.test.js` (38), `sqlPlaceholders.test.js` (15), `validation.test.js` (89).

---

## 5. Frontend Source Inventory (`04-FRONTEND/app/src/`)

### Pages (`Pages/`) — 22 files
`AboutPage.jsx` (56), `AccountPage.jsx` (494), `AdminPage.jsx` (267), `AuthActionPage.jsx` (68), `AuthPage.jsx` (389), `ChatbotPage.jsx` (415), `DashboardPage.jsx` (486), `FaqPage.jsx` (115), `ForestPage.jsx` (267), `GoalsPage.jsx` (424), `HomePage.jsx` (344), `MiniSessionPage.jsx` (86), `NotFoundPage.jsx` (19), `PrivacyPage.jsx` (50), `RankedPage.jsx` (383), `RoadmapPage.jsx` (252), `SessionPage.jsx` (692), `SettingsPage.jsx` (367), `ShopPage.jsx` (503), `StatisticsPage.jsx` (173), `StudyMethodsPage.jsx` (223), `UserProfilePage.jsx` (295).

### State / Stores (`State/`) — 28 files
`accountsStore.js` (105), `achievementsStore.js` (162), `api.js` (316), `appearanceStore.js` (35), `chatStore.js` (111), `cosmetics.js` (44), `domain.js` (110), `exportStore.js` (246), `forestStore.js` (121), `goalStore.js` (62), `musicStore.js` (104), `notificationStore.js` (161), `offlineQueue.js` (59), `rewardPipeline.js` (88), `roadmapStore.js` (165), `serverStore.js` (35), `serverSync.js` (226), `sessionStore.js` (411), `shopStore.js` (73), `siteBlockStore.js` (164), `siteRules.js` (67), `species.js` (473), `statsStore.js` (50), `taskStore.js` (39), `themeStore.js` (174), `treeGeometry.js` (1057), `useAppStore.js` (13), `userStore.js` (113).

### Hooks (`Hooks/`) — 5 files
`useCamera.js` (118), `useFocusIntegrity.js` (20), `useGazeTracking.js` (364), `useIntegrityMonitor.js` (128), `useMiniTimerWindow.js` (166).

### Services (`Services/`) — 5 files
`antiSpoofing.js` (257), `focusIntegrity.js` (80), `gazeCalibration.js` (63), `spotify.js` (39), `strictIntegrity.js` (409).

### Utilities (`Utils/`) — 8 files
`analytics.js` (101), `camera.js` (23), `chime.js` (32), `cn.js` (6), `focusStats.js` (135), `perf.js` (149), `storage.js` (141), `time.js` (52).

### Styles (`CSS/`) — 5 files
`home.css` (912), `index.css` (775), `pages-v2.css` (1600), `redesign.css` (894), `tokens.css` (175).

### Components (`Components/`) — key modules
- Root: `BrandMark.jsx` (22), `CommandPalette.jsx` (197), `ErrorBoundary.jsx` (54), `FloatingMiniTimer.jsx` (83), `Forest3D.jsx` (585), `forestScenery.js` (709), `ForestScenery.jsx` (176), `MusicPlayer.jsx` (453), `Navbar.jsx` (197), `NotificationBell.jsx` (169), `OnboardingTour.jsx` (190), `PresenceCam.jsx` (76), `Terrarium.jsx` (134), `ThemeToggle.jsx` (43), `TreeArt.jsx` (90), `treeMesh.js` (984).
- `Account/`: `AchievementsPanel.jsx` (115), `ActivityHeatmap.jsx` (161), `FocusGoalCard.jsx` (96), `SessionTimeline.jsx` (77), `SpeciesShowcase.jsx` (63), `TimeDistribution.jsx` (72), `WeeklyChart.jsx` (65).
- `ai/`: `thinkingLoader.css` (156), `ThinkingLoader.jsx` (160).
- `bencho/`: `DurationScrubber.css` (156), `DurationScrubber.jsx` (335).
- `goals/`: `GoalFormModal.jsx` (238), `RoadmapModal.jsx` (244).
- `home/`: `HighPolyForest.jsx` (418), `HighPolyTreeDemo.jsx` (426), `homeForestKit.js` (1138), `homeRuntime.js` (107).
- `reactbits/`: `CountUp.jsx` (417).
- `roadmap/`: `NodeDetail.jsx` (337), `NodeTree.jsx` (138), `ProgressHeader.jsx` (36), `RoadmapGraph.jsx` (542).
- `session/`: `BackgroundPicker.jsx` (45), `MiniTimerHud.jsx` (172), `SessionExtrasPanel.jsx` (70), `SessionGoalPicker.jsx` (77), `SessionRewardCard.jsx` (78), `SessionTasks.jsx` (110).
- `ui/`: `animate-tabs.jsx` (45), `badge.jsx` (22), `button.jsx` (51), `card.jsx` (37), `checkbox.jsx` (14), `ConfirmDialog.jsx` (76), `dialog.jsx` (47), `PageHeader.jsx` (32), `progress.jsx` (26), `sheet.jsx` (26), `Toast.jsx` (80).

### Frontend tests (`test/`) — 18 files
`accountsStore.test.js` (128), `achievementsStore.test.js` (124), `analytics.test.js` (57), `dailyXp.test.js` (53), `example.test.js` (10), `featureUpgrades.test.jsx` (109), `focusIntegrity.test.js` (64), `miniTimer.test.jsx` (82), `offlineQueue.test.js` (45), `sessionPageTimer.test.jsx` (59), `sessionVisibility.test.js` (26), `setup.js` (30), `shopAndCoach.test.jsx` (79), `siteRules.test.js` (54), `themeStore.test.js` (61), `treeGeometry.test.js` (158), `treeMesh.test.js` (133), `useCamera.test.jsx` (56).

---

## 6. Domain, Economy & Gamification Constants

### 6.1 Focus & Reward Policy (`04-FRONTEND/app/src/State/domain.js`)
- `REWARD_POLICY`: `fullXp = 30`, `partialXp = 15`, `fullCosmeticCurrency = 10`, `minimumPartialSeconds = 480` (8 min), `fullRatioTolerance = 0.98`.
- `FOCUS_POLICY`: `pauseLimitSeconds = 60`, `maxPauseCount = 1`, `browserGraceSeconds = 30`, `minimumFullRatio = 1`.
- Duration bounds: `MIN_DURATION_MIN = 5`, `MAX_DURATION_MIN = 120`, `DEFAULT_DURATION_MIN = 25`.
- Tree stages: `sapling` (0–19%), `bush` (20–44%), `shrub` (45–69%), `small` (70–94%), `mature` (95%+).
- Persisted outcome stage: full → `small`, partial → `bush`, below threshold → `sapling`.
- Session statuses: `idle`, `running`, `paused`, `break_short`, `break_long`, `completed`, `failed`.

### 6.2 Species Catalog (`04-FRONTEND/app/src/State/species.js`)
- Total: **101** species (**1 free starter**, **100 paid**).
- Unlock cost (`unlockCost`): **175–950 XP**, average paid **319 XP**.
- Rarity breakdown: `rare: 51`, `common: 34`, `legendary: 15`, `starter: 1`.
- Schema keys: `id`, `name`, `canopy`, `foliage`, `trunk`, `leafSize`, `unlockCost`, `rarity`, `blurb`.
- Example: `sandalwood` ("Indian Sandalwood", rare, 225 XP, "fragrant, slow, tropical"); `acacia` ("Golden Acacia", common, 175 XP, "golden, wide, dry").

### 6.3 Achievements & Level Formula (`04-FRONTEND/app/src/State/achievementsStore.js`)
- Level thresholds (`levelFromXp`): L1 `<300`, L2 `<600`, L3 `<1000`, L4 `<1500`, L5 `<2100`, L6 `<2800`, L7+ `7 + floor((xp - 2800) / 800)`.
- **16 achievements** persisted in `ff-achievements-v1`:
  1. `first_session` — First Focus (`completedCount >= 1`)
  2. `focus_1h` — One Hour In (`totalMinutes >= 60`)
  3. `focus_10h` — Deep Work (`totalMinutes >= 600`)
  4. `focus_100h` — Century (`totalMinutes >= 6000`)
  5. `streak_3` — On a Roll (`streak >= 3`)
  6. `streak_7` — Week Warrior (`streak >= 7`)
  7. `streak_30` — Unbreakable (`streak >= 30`)
  8. `species_5` — Budding Collector (`ownedSpecies >= 5`)
  9. `species_10` — Arborist (`ownedSpecies >= 10`)
  10. `species_all` — Master Botanist (`ownedSpecies >= totalSpecies`)
  11. `first_tree` — First Sprout (`treeCount >= 1`)
  12. `tree_10` — Young Grove (`treeCount >= 10`)
  13. `tree_50` — Ancient Forest (`treeCount >= 50`)
  14. `level_5` — Rising Focus (`level >= 5`)
  15. `level_7` — Focus Master (`level >= 7`)
  16. `unlock_legendary` — Legendary Touch (`hasLegendary`)

---

## 7. AI Coach & Knowledge Base (`07-AI/Knowledge/knowledge.json`)

- **Total entries:** 81
- **Entry schema:** `id`, `domain`, `topic`, `title`, `content`, `evidence_level`, `cautions`.
- **Top topics:** `memory` (5), `task initiation` (3), `Mental Health` (3), `revision` (2), `understanding` (2), `cognitive load` (2), `metacognition` (2), `motivation` (2), `safety` (2), `Time Management` (2), `Goals` (2), `Help` (2), `Health` (2), plus 48 single-entry topics (`distraction`, `attention`, `breaks`, `sustained attention`, `timers`, `fatigue`, `digital habits`, `avoidance`, `task ambiguity`, `planning`, `perfectionism`, `priorities`, `deadlines`, `workload`, `energy`, `exams`, `sleep quantity`, `schedule`, `late-night studying`, `naps`, `caffeine`, `circadian rhythm`, `sleep routine`, `habit formation`, `environment`, `consistency`, `rewards`, `academic stress`, `overwhelm`, `self-criticism`, `test anxiety`, `failure`, `recovery`, `emotional support`, `support`, `study sessions`, `study methods`, `focus`, `decision making`, `recommendations`, `personalization`, `uncertainty`, etc.).
- **System prompt (`04-FRONTEND/server/services/coachPrompt.js`):** Practical mentor, grounds answers in supplied knowledge context, names user goals/roadmap steps verbatim without inventing them, organizes under `Mental Health`, `Study Tips and Productivity`, `Time Management`, `Goals`, `Help`, `Health`, respects method rejections (e.g., no disguised 20–25 min timers if user rejects Pomodoro), concise 2–6 sentences, plain text, no markdown headers/emoji.

---

## 8. Package Dependencies

### Frontend (`04-FRONTEND/app/config/package.json`)
- **Dependencies (16):** `@fontsource/montserrat`, `@react-three/drei`, `@react-three/fiber`, `border-beam`, `class-variance-authority`, `clsx`, `framer-motion`, `lucide-react`, `motion`, `radix-ui`, `react` (`^18.3.1`), `react-dom` (`^18.3.1`), `react-router-dom` (`7.18.7`), `tailwind-merge`, `thinking-orbs`, `three` (`^0.170.0`), `zustand` (`^5.0.1`).
- **DevDependencies (21):** `@axe-core/playwright`, `@testing-library/dom`, `@testing-library/jest-dom`, `@testing-library/react`, `@testing-library/user-event`, `@types/react`, `@types/react-dom`, `@vitejs/plugin-react`, `autoprefixer`, `eslint`, `eslint-plugin-react`, `eslint-plugin-react-hooks`, `eslint-plugin-react-refresh`, `eslint-plugin-security`, `globals`, `jsdom`, `lighthouse`, `playwright`, `postcss`, `prettier`, `tailwindcss`, `vite` (`8.4.4`), `vitest` (`5.1.2`).

### Server (`04-FRONTEND/server/package.json`)
- **Dependencies (7):** `bcryptjs` (`^2.4.3`), `body-parser` (`^1.20.3`), `cors` (`^2.8.5`), `dotenv` (`^18.0.4`), `express` (`4.22.3`), `nodemailer` (`10.6.7`), `pg` (`^8.23.0`).
- **DevDependencies (5):** `@eslint/js`, `eslint`, `eslint-plugin-security`, `globals`, `vitest` (`^5.0.2`).
