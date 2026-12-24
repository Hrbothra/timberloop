# 13. Working Features Audit

Date: December 23, 2026
Scope: `04-FRONTEND/app`, `04-FRONTEND/server`, `04-FRONTEND/app/extension`, `04-FRONTEND/app/public/sw.js`

This audit lists the user-facing implementations of the active web app (`04-FRONTEND/app`), the server paths they call (`04-FRONTEND/server`), and the site-block extension and PWA that the app points to. It gives each feature an exact working level and the reason for that level. Legacy folders, CI, and developer scripts are not rated as product features. File paths are relative to the repository root.

A second verification pass on December 23, 2026 checked the items that pass 1 could not check: real AI through local Ollama, SMTP email flows through a local mail catcher, a full 5-minute focus session, duel join and settlement, browser controls, PWA offline reload, extension blocking, PostgreSQL tests, Docker, and synthetic camera cases (two faces, face turned away, denied or missing camera). Section 13 holds the results and the limits that remain. Rows below were updated where that pass changed the level. Raw evidence is in the git-ignored `.qa-run/` folder.

## Rating legend

| Level | Meaning |
| --- | --- |
| **VERIFIED** | Seen working end to end in a real browser against the live server in this audit, or seen through the exact server call the UI makes when the UI path is a simple button or page. |
| **VERIFIED (with limits)** | Seen working, but only under conditions stated in the reason (for example a local service, synthetic media, or a local-only store). |
| **PARTIAL** | Some real parts work and some parts are missing, local only, or not exercised. |
| **API-ONLY** | The server path works and was called directly, but the UI path was not shown working. |
| **CODE-ONLY** | Code, stores, or tests exist, but no live browser or server path was shown working. |
| **NOT WIRED** | Code exists but is not connected to any active screen or route. |
| **NOT CHECKED** | Needs something this audit could not provide, for example a real person in front of a physical webcam or the browser install prompt. |

## Short answer

The app is a working React + Express focus timer with a 3D forest, goals, roadmaps, and a coach, backed by SQLite or PostgreSQL. Many features are real in the browser. Other parts are still local-only, server-only, or only in code.

The main features that work end to end in the browser are:

1. **Accounts:** register, sign in, sign out, email verification and resend, forgot and reset password, account export, and account deletion. SMTP links were seen through a local mail catcher; without SMTP, registration auto-verifies.
2. **Focus sessions:** start, pause, resume, abandon, a full 5-minute completion, and the silent camera stop. A synthetic frontal face kept a session running; two faces or a face turned away stopped it with the gaze message.
3. **Goals and roadmaps:** create, edit, pause, resume, complete, and delete goals; template roadmap generation; and roadmap graph editing (add, select, complete, edit title and notes, delete, zoom, drag, fit).
4. **Shop:** the catalog and the species Unlock button (225 XP) work against the server.
5. **Admin:** overview, access denial, and user role change work in the UI and API.
6. **Ranked:** leaderboard, duel create and join, a full 5-minute duel run, and submit settlement work.
7. **Settings:** theme, accent, timer background, notifications, command palette, local JSON and CSV exports, and local site rules work.
8. **Coach:** with local Ollama running, chat returns a real model answer from `lfm3-vl:latest` in the UI and API. The built-in fallback covers the case when Ollama is off.
9. **PWA and extension:** the service worker serves the app shell offline, and the unpacked extension blocks a test site during a focus session in both block and allow-only modes.

The main findings:

1. **Fallback secrets stay in the browser bundle.** `VITE_FALLBACK_*` values are compiled into the client. If the server is unreachable, demo login works without the API.
2. **Administrator does not mean unlimited XP.** Shop purchases still charge the admin account.
3. **The 3D forest is split.** Purchased species, tree inventory, and some profile data are local-only, while planted trees come from the server.
4. **AI works with Ollama running, but the roadmap timeout is tight.** At the default 30 s roadmap timeout the local model often takes longer, so the browser shows the template fallback. When the timeout was raised, the server saved an AI roadmap after about 80 s, but the browser's 60 s API timeout had already fired, so the UI never showed it.
5. **Verified duels settle on the first submission.** Both players completed a 5-minute session, but the guest's submission first marked the host as loser. The host's own valid session was ignored, and the host's late submit returned `alreadySettled: true`.
6. **Rules and data have several split-brain paths.** Server sync of site rules drops three fields, profile edit is local only, and the extension needs the app tab open.

## Audit setup

First pass (December 23, 2026):

- Server: `04-FRONTEND/server/index.js` with `USE_POSTGRES=false` on an isolated copy of the database, port `3101`.
- Frontend: Vite dev server with proxy to the isolated server, plus `vite preview` and direct Playwright checks.
- Database: SQLite file outside the repository; PostgreSQL tests skipped 10 tests because `TEST_DATABASE_URL` was not set.
- Camera: Chromium fake media device (`--use-fake-device-for-media-stream --use-fake-ui-for-media-stream`), not a real face.
- The original repository database was not used or changed. Raw JSON, logs, and screenshots are in the git-ignored `.qa-run/` folder.

Second pass (December 23, 2026):

- Database: fresh seeded SQLite file `.qa-run/verify-timberloop.db`, backend port `3101`, Vite port `5174`, production build served on port `5175`, and a test target site on port `5176`.
- AI: local Ollama at `127.0.0.1:11434` with `lfm3-vl:latest`.
- Email: local STARTTLS SMTP catcher at `127.0.0.1:2525` set through `FF_SMTP_*`; no public mailbox was used.
- Camera: fake video files built from generated still images in `.qa-run/faces/` (one frontal face, two faces, one face turned away). Denied and missing camera were simulated by making `getUserMedia` reject with `NotAllowedError` and `NotFoundError`.
- PostgreSQL: Docker Desktop container `focus-forge-postgres` (`pgvector/pgvector:pg16`) on `127.0.0.1:55432`, with `DB_HOST=127.0.0.1`.
- Extension: unpacked `04-FRONTEND/app/extension` loaded in headless Chromium; the test host `blocked.test` was mapped to `127.0.0.1` with `--host-resolver-rules`.
- Accounts used: seeded `admin@timberloop.app` and `demo@timberloop.app`, plus disposable verified guest `duelguest-16039@example.com` and email test `emailui-98195@example.com`.

## Evidence table

| Check | Result |
| --- | --- |
| Frontend lint and unit tests (pass 1) | ESLint 0 errors; Vitest 80 passed |
| Frontend production build | Exit 0 (`.qa-run/verify-build.log`) |
| Server Vitest, SQLite (pass 1) | 17 files, 104 passed, 10 skipped (`Tests requiring PostgreSQL will be skipped`) |
| Server Vitest, PostgreSQL (pass 2) | 17 files, 114 passed, 0 skipped; `Test database "timberloop_test" ready with 16 migrations` (`.qa-run/verify-server-tests-pg2.log`) |
| API journey (pass 1) | 15/15 |
| Browser QA (pass 1) | 16/16 |
| Docker stack | `http://127.0.0.1:8090/` 200; `http://127.0.0.1:8090/api/health` 200 with `modelProvider: "ollama-local"` and database up (`.qa-run/verify-docker*.log`) |
| Extra API probe (pass 1) | Species buy 200 (925 → 750 XP), idempotent repeat, cosmetic buy 201 and equip 200 (440 → 420 points), export 200, disposable account delete 200 then `/api/user/me` 401, admin system 200, audit trail 200, daily stats 200 |
| Second-pass API probe | SMTP register/resend/verify/forgot/reset passed; chat 201 from `lfm3-vl:latest` in 34.2 s; roadmap 201 `source: "ai"` with 10 nodes in 29.1 s (`.qa-run/verify-api.json`, `.qa-run/verify-ai.json`) |
| Second-pass browser checks | Settings, goals, roadmap graph, role change, shop Unlock, chat suggestion, sign out, account export/delete, mobile widths, SMTP UI links, full 5-minute session, duel join/run/settle, PWA offline, extension blocking, and camera cases (`.qa-run/verify-*.json`, `.qa-run/verify-*.log`, `.qa-run/verify-shots/`) |

## 1. Accounts and authentication

| Feature | Level | What works (evidence) | Limits or reason |
| --- | --- | --- | --- |
| Register | **VERIFIED** | The register page calls the server and shows validation errors. With SMTP it returns 202 and says `we will email a verification link`; without SMTP it auto-verifies and signs in. | Rate limits exist on the server and were not stress-tested. |
| Sign in | **VERIFIED** | `POST /api/auth/login` returns a session and the UI reaches `/dashboard`. Login before email verification returned 401; an old password after reset returned 401; a new password returned 200. | The local fallback can bypass API auth when the server is unreachable. |
| Sign out | **VERIFIED** | The Account page Sign out button asked for confirmation, then returned to `/login`; `/api/user/me` then returned 401. | `POST /api/auth/logout` revokes the session and clears cookies. |
| Email verification, resend, forgot password, reset password | **VERIFIED** | With the local SMTP catcher: register sent `Verify your Timberloop account`; resend sent a second mail with a different token; verifying from the emailed link opened `Verify your email` with `Your email is verified. You can sign in now.` and reuse returned 400 `invalid_token`; forgot sent `Reset your Timberloop password`; the reset link opened `Choose a new password`, set a new password (200), and the new password signed in to `/dashboard`. Old and reused reset tokens returned 401 and 400. Unknown email for forgot returned the same 202 and sent no mail. | Seen through API and browser with a local SMTP catcher. No public mail provider was used. |
| Account data export | **VERIFIED** | First-pass API returned 200 with all sections. In pass 2 the Account page `Download JSON` button downloaded `timberloop-export-2026-12-23.json` (1,909 bytes) with keys `exportedAt, format, user, account, focusSessions, trees, shopPurchases, cosmeticPurchases, goals, roadmaps, rankedMatches, rating, chat, monkMode, auditEvents, integrityEvents`. | None seen for the export itself. |
| Account deletion | **VERIFIED** | First-pass API deleted a disposable user (200 `{deleted:true}`, then 401). In pass 2 a disposable user clicked `Delete account…`, typed `DELETE`, and clicked `Confirm delete`; the app returned to `/login` and `/api/user/me` returned 401. | None seen for deletion itself. |
| Profile edit | **PARTIAL** | The profile form edits display fields in the UI. | Changes stay in the local store and are not written to the server profile. |

## 2. Focus sessions, camera, XP, and forest

| Feature | Level | What works (evidence) | Limits or reason |
| --- | --- | --- | --- |
| Start, pause, resume, and abandon a session | **VERIFIED** | The session page calls the server; pause and resume work; an active session survives a page reload and is recovered from `/api/session/active`; abandon closes it. | Pause time limits are not enforced. |
| Full timer completion, XP, and tree planting | **VERIFIED** | Two browsers ran 5-minute sessions with the synthetic face video. Both completed: host after about 304 s and guest after about 303 s. The UI showed `Session complete`; server rows for both were `status=completed, outcome=completed, requested=300, active=300, xp_awarded=30, reward_eligible=1`; both accounts gained 30 XP and 10 cosmetic points; each got one `oak` tree at stage `small` with `focus_minutes=5` tied to its `session_id`. | Live full completion at the 5-minute minimum only. A 10- or 25-minute run was not waited for. The server has a daily XP cap of 300, and partial completion gives 15 XP at 8 minutes or more. |
| Silent camera gaze check | **VERIFIED with synthetic media** | Pass 1: a blank fake device moved idle → loading → focused → ended at about 7.9 s with the gaze stop message and `/api/session/active` null. Pass 2: a fake video built from a frontal face image reached `focused` at about 3.5 s and stayed running for 19 s; a two-face image stopped the session at about 9.1 s; a face-turned-away image stopped it at about 9.4 s. Both stops showed `Session stopped automatically because you looked away from the screen.` and left `/api/session/active` null. | The detector responds to face count and head direction in synthetic frames. No real person, physical webcam, or live second person was used. |
| Camera denied or missing | **PARTIAL** | When `getUserMedia` was made to reject with `NotAllowedError` (simulated permission denial) or `NotFoundError` (simulated missing device), the session kept running, stayed `running` on the server, showed no camera message, and the hidden video stayed `idle`. Abandon closed the server session. | The session does not block on camera failure and gives no notice. This was simulated by overriding `getUserMedia`, not by using a real browser prompt or a machine without a camera. |
| Zen mode and floating mini timer | **NOT WIRED** | The timer background setting persists, and the minimal session screen exists. | Zen mode and the mini popup are not connected to the active session flow. |
| 3D forest and tree planting | **PARTIAL** | The forest page renders 3D trees from the server trees, including the two `oak` trees planted by the completed sessions. Species purchase and inventory also exist. | Purchased species, tree inventory, and some profile statistics are stored locally and can disagree with server trees and account data. |

## 3. Shop and inventory

| Feature | Level | What works (evidence) | Limits or reason |
| --- | --- | --- | --- |
| Shop catalog | **VERIFIED** | `/shop` lists species and cosmetics with prices. | The inventory screen shows 101 items, which looks like a counting defect. |
| Buy a species with XP | **VERIFIED** | Pass 1 API bought `acacia` (925 → 750 XP) and the repeat was idempotent. Pass 2: the admin clicked the first `Unlock (225 XP)` button in `/shop`; the toast said `Tree unlocked`, owned species went from 2 to 3, and XP went from 925 to 700. | Admin accounts pay normal prices. |
| Buy and equip a cosmetic | **API-ONLY** | `POST /api/shop/cosmetic/buy` returned 201 and equip returned 200 (440 → 420 points). | The cosmetic buy and equip buttons were not clicked in the browser. |

## 4. Settings, site rules, extension, and local data

| Feature | Level | What works (evidence) | Limits or reason |
| --- | --- | --- | --- |
| Appearance: theme, accent, timer background | **VERIFIED** | Dark mode added the `dark` class and dark body background and stayed after reload; Light removed it. Accent `Sky` set `--accent` to `#2563EB` and stayed after reload. Timer background `Charcoal` became the checked radio and stayed after reload. | Settings has no music or study-methods section. |
| Settings local data export, import, and clear | **PARTIAL** | Settings `Export JSON` downloaded `timberloop-backup-2026-12-23.json` (19,418 bytes) and `Export CSV` downloaded `timberloop-sessions-2026-12-23.csv` (52 bytes, local sessions empty). | JSON and CSV exports were clicked and downloaded; import and Clear all data were not clicked. This is separate from the server account export and delete endpoints. |
| Site rules (local) | **VERIFIED** | Rules save to local storage and the Settings screen lists them; the extension reads the same keys. | Server sync of rules drops three fields. `normalizeHost` requires a dot, so a host such as `localhost` cannot be added. |
| Site-block browser extension | **VERIFIED (with limits)** | Unpacked extension loaded in headless Chromium. With website rules enabled in block mode for `blocked.test` and `onlyDuringSessions` on, the target site loaded normally before the session. After a 5-minute focus session started in the app tab, the target redirected to `chrome-extension://…/blocked.html?site=blocked.test&mode=block&return=…` and showed `blocked.test is on your blocked list for this focus session.` Switching to allow-only mode with an empty allowed list produced the `not on your allowed list` message. | It is not installed automatically, requires the app tab to stay open, publishes rules every second from the app tab, and redirects on navigation (not a network firewall). The guard publishes from the app tab only when localStorage `ff-site-block-v2` exists at document start, so reload the app tab after saving rules. It uses local storage, not the server copy. |

## 5. Goals and roadmaps

| Feature | Level | What works (evidence) | Limits or reason |
| --- | --- | --- | --- |
| Create, edit, pause, resume, complete, and delete goals | **VERIFIED** | New goals appear on reload. Edit saved; pause persisted after reload; resume worked; complete set server status `completed`; delete removed the goal from the server. | None seen. |
| Generate a roadmap | **PARTIAL** | Template generation works in the UI. The API generated an AI roadmap (201, `source: "ai"`, 10 nodes, 29.1 s). At the default 30 s server timeout, UI generation took 30.0 s and used the template toast `planning template was used`. With `FF_ROADMAP_AI_TIMEOUT_MS=120000`, Ollama completed at about 80 s and saved a 9-node AI roadmap in the database, but the frontend API timeout is 60 s (`api.generateRoadmap` timeout 60000), so the UI never displayed it after waiting 135 s. | Timeout mismatch between server (30 s default, 80 s+ local model) and browser (60 s). The API path works with a faster model or smaller load. |
| Roadmap graph display and editing | **VERIFIED** | A roadmap goal (`0044cb11-340b-4e10-a014-162b1e01c061`) rendered 16 treeitems. Add step went 16 → 17. Selecting a node and setting Completed changed its aria-label to `… — completed`. Editing title and notes PATCHed 200 (read back through `GET /api/goals/:id/roadmap`). Zoom in/out, Fit map, and drag changed the transform. Deleting a step went 17 → 16 and removed it on the server. | Dependencies and step reorder controls were not clicked. |

## 6. Coach and knowledge retrieval

| Feature | Level | What works (evidence) | Limits or reason |
| --- | --- | --- | --- |
| Coach chat with fallback | **VERIFIED** | With Ollama off, the chat answered from the built-in fallback and saved the conversation. | Fallback quality is limited. |
| Real model answer | **VERIFIED with limits** | With local Ollama: API chat returned 201, model `lfm3-vl:latest`, 34.2 s, 385 characters (not fallback). In the UI, a suggestion click only prefilled the composer; clicking `Send message` gave a real reply in 35.9 s, and `+ Queue as task` added a task. | Local model only; remote providers were not configured or tested. The UI does not show the model name. Reply speed and quality vary. |
| AI roadmap generation | **PARTIAL** | API roadmap returned 201 `source: "ai"` with 10 nodes in 29.1 s. Server log showed an AI roadmap saved in the database after about 80 s with a raised timeout. | The browser does not show it at the default 30 s timeout, nor with a 120 s server timeout because the client stops at 60 s. |
| Knowledge retrieval | **PARTIAL** | PostgreSQL test suite passed 114/114, including the database-backed suites that were skipped in pass 1. | Live retrieval quality was not checked in a browser. |

## 7. Ranked and duels

| Feature | Level | What works (evidence) | Limits or reason |
| --- | --- | --- | --- |
| Leaderboard and match history | **VERIFIED** | Rated players and match rows appear from server data. | None seen. |
| Duel create, join, and full run | **VERIFIED** | A 5-minute duel was created in the UI; the guest clicked Join; both players started 5-minute sessions with the synthetic face video and completed after about 304 s and 303 s. | Duel rooms live in server memory (`duelHub`), so a server restart drops them. Duel duration select needs value `5` for the 5-minute option. |
| Duel submit and settlement | **VERIFIED** | The guest submitted first: 200 `{verified: true}`, the duel settled, the guest won with +15 XP (rating 1000 → 1012), the host lost with +5 XP (1000 → 988), and both `ranked_matches` rows were written at 12:14:42.474Z. The host's later `/complete` returned 200 `{alreadySettled: true, verified: true}`, and the host UI showed no Submit button because the duel was already settled. | First-submission-wins: the host session ended at 12:14:23 inside the duel window and was reward-eligible, but the server did not wait for it. Eligibility also requires at least 5 minutes, 98% focus ratio, start inside the window, and end no more than 2 minutes after `endsAt`. |
| Rating payout, cooldown, and daily cap | **PARTIAL** | Live payout changed both ratings (1000 → 1012 and 1000 → 988) and awarded 15 XP to the winner and 5 XP to the loser. | Rating cooldown and daily payout cap were not exercised. Practice sessions earn nothing. |

## 8. Admin

| Feature | Level | What works (evidence) | Limits or reason |
| --- | --- | --- | --- |
| Admin overview and access denial | **VERIFIED** | Admin pages load for an admin; non-admin access is denied; `/api/admin/system`, `/api/admin/audit`, and daily stats returned 200 for the admin. | System and audit screens were not viewed in the browser. |
| User list and role change | **VERIFIED** | Changing a user role demo → admin → user worked in the UI and through the API. | None seen. |

## 9. PWA, offline, and app-wide UI

| Feature | Level | What works (evidence) | Limits or reason |
| --- | --- | --- | --- |
| Email action page | **VERIFIED** | The verify link opened `Verify your email` and showed `Your email is verified. You can sign in now.` The reset link opened `Choose a new password` and showed `Your password has been reset. Sign in with your new password.` before `/dashboard`. | Needs a valid token from email. |
| PWA and service worker | **VERIFIED (with limits)** | Production build served on `127.0.0.1:5175` (secure context). Manifest returned 200 with name, short_name, standalone, start_url, theme/background, and 48/128/192/512 icons (all 200). Service worker was active with scope and controller true; 21 shell cache entries included `/index.html`. Offline reload of `/dashboard` rendered the app shell in 2,733 ms with the correct title; offline `/forest` also rendered the shell; offline `/api/health` failed (not cached); back online worked. | Browser install prompt and HTTPS hosting were not tested. API data is not available offline. |
| Navbar, command palette, notifications | **VERIFIED** | Ctrl+K opened the palette; typing `goals` and pressing Enter navigated to `/goals`. The notifications panel showed `Achievement unlocked You earned 3 achievements`, with Mark all read and Clear all; Mark all read was clicked. `CommandPalette` is wired in `App.jsx`. | None seen. |
| Mobile layout | **PARTIAL** | At 320 px and 768 px widths, all checked routes had no horizontal overflow except `/goals` at 320 px (3 px; the Abandon button's right edge is at 323 px). | One small overflow at the narrowest width. |
| Offline queue and 404 route | **CODE-ONLY** | Store and tests exist for the offline queue; a 404 page exists. | Not exercised live. |

## 10. Known gaps and limits

- **AI roadmap timeout mismatch:** server default is 30 s, the frontend client timeout is 60 s, and the local model took about 80 s. The UI falls back to the template at 30 s and cannot display a slow AI result.
- **Duel settlement:** the first valid submission settles the duel and gives the other player a loss without waiting for that player.
- **Camera failure is silent:** denied or missing camera leaves the session running with no message.
- **Local-only data:** profile edits and parts of the forest and profile statistics stay in the local store.
- **Site rules sync:** server sync drops three fields; the extension uses local storage.
- **Not wired or incomplete:** pause time limit, Zen mode, floating mini timer, offline queue live behavior, cosmetic purchase/equip UI, roadmap dependencies and reorder.
- **Data defects:** inventory shows 101 items; `/goals` overflows by 3 px at 320 px width.

## 11. Files that do not drive the active app

Legacy folders (`05-BACKEND`, `16-ARCHIVE`), CI workflows, Docker files used only for deployment, and developer scripts are part of the repository but are not user-facing features of the active web app. They are not rated here.

## 12. Scope of the checks

- All checks ran on an isolated stack with a fresh seeded database. The original repository database was not changed.
- Browser checks used bundled Chromium (Playwright). AI used local Ollama; email used a local SMTP catcher; extension tests used a mapped test host; camera tests used generated still images and Chrome fake media flags; camera denial and missing device were simulated by overriding `getUserMedia`.
- Levels describe what was seen in this pass. They do not prove behavior on other machines, browsers, networks, or real user data.

## 13. Verification pass 2 results (December 23, 2026)

### What was checked and what was seen

| Area | Result |
| --- | --- |
| Server tests with PostgreSQL | 17 files, **114 passed, 0 skipped** with `DB_HOST=127.0.0.1 node node_modules/vitest/vitest.mjs run` against Docker `focus-forge-postgres` on port 55432. Global setup created `timberloop_test` with 16 migrations. Log: `.qa-run/verify-server-tests-pg2.log`. |
| Docker stack | `http://127.0.0.1:8090/` returned 200; `/api/health` returned 200 with `modelProvider: "ollama-local"` and database up. Containers `timberloop-frontend`, `timberloop-backend`, and `focus-forge-postgres` were running. |
| SMTP API flow | Register 202 + verify mail (subject `Verify your Timberloop account`); login before verify 401; resend 202 + new token mail; verify 200 `{verified:true}`; reuse 400 `invalid_token`; login after verify 200; forgot 202 + reset mail (subject `Reset your Timberloop password`); reset 200 `{reset:true}`; reuse 400 `invalid_reset`; old password 401; new password 200; unknown email same 202 with no mail. Evidence: `.qa-run/verify-api.json`, `.qa-run/mail/messages.json`. |
| SMTP UI flow | Register form notice `we will email a verification link`; verify link heading `Verify your email` with `Your email is verified. You can sign in now.`; reset link heading `Choose a new password`, then `Your password has been reset. Sign in with your new password.`; login with new password reached `/dashboard`. Evidence: `.qa-run/verify-email-ui.json`. |
| Real AI chat | API 201, model `lfm3-vl:latest`, 34.2 s, 385 characters. UI: clicking a suggestion only prefilled the composer; `Send message` showed a real reply in 35.9 s; `+ Queue as task` added a task. The fallback seen in pass 1 happened only because Ollama was not running. Evidence: `.qa-run/verify-ai.json`. |
| AI roadmap | API 201, `source: "ai"`, 10 nodes, 29.1 s. UI at default 30 s timeout: template toast. With `FF_ROADMAP_AI_TIMEOUT_MS=120000`, Ollama answered after about 80 s and the server saved a 9-node AI roadmap in the database, but the frontend `api.generateRoadmap` 60 s timeout meant the UI never displayed it after 135 s. Evidence: `.qa-run/verify-ai-roadmap-ui.log`, server log `.qa-run/verify-server4.log`. |
| Settings and appearance | Dark added `html.dark`, body background `rgb(16,26,18)`, persisted reload; Light cleared it. Accent `Sky` set `--accent: #2563EB` and persisted reload (`accentPersisted:true`). Timer background `Charcoal` persisted. Local exports: JSON `timberloop-backup-2026-12-23.json` 19,418 bytes, CSV `timberloop-sessions-2026-12-23.csv` 52 bytes. Evidence: `.qa-run/verify-ui.json`, `.qa-run/verify-ui2.json`. |
| Navigation and notifications | Ctrl+K palette opened; typing `goals` + Enter navigated to `/goals`. Notifications panel showed `Achievement unlocked You earned 3 achievements`; Mark all read clicked. |
| Goals | Create, edit, pause (persisted after reload), resume, complete (server status `completed`), and delete (removed from server) all worked. Evidence: `.qa-run/verify-ui2.json`. |
| Roadmap graph | Goal `0044cb11-340b-4e10-a014-162b1e01c061`: 16 treeitems; add step 16 → 17; select node and set Completed (aria-label `… — completed`); edit title and notes, server PATCH 200 (read via `GET /api/goals/:id/roadmap`); zoom in/out, Fit map, and drag changed the transform; delete step via NodeDetail 17 → 16 and removed on server. Evidence: `.qa-run/verify-ui.json`, `.qa-run/verify-ui2.json`. |
| Admin role change | demo → admin → user worked in the UI and through the API. |
| Shop Unlock | Clicked `Unlock (225 XP)` in `/shop`: owned species 2 → 3, XP 925 → 700, toast `Tree unlocked`. |
| Account export, deletion, and sign out | Download JSON 1,909 bytes with 15 top-level sections; Delete account typed `DELETE` → `/login` → `/api/user/me` 401; Sign out confirm → `/login` → 401. |
| Mobile widths | 320 × 720 and 768 × 900 on `/dashboard /session /forest /shop /statistics /account /settings /ranked /chat /goals /roadmap/:id /admin`: only `/goals` at 320 px overflowed 3 px (button right edge 323). |
| Camera synthetic cases | Frontal face: loading → focused at ~3.5 s, stayed running 18.9 s. Two-face image: auto-stop at ~9.1 s. Face turned away: auto-stop at ~9.4 s. Both stops showed `Session stopped automatically because you looked away from the screen.` and left `/api/session/active` null. Denied/missing simulated: session stayed running 12 s with no camera message; Abandon closed it on the server. Evidence: `.qa-run/verify-camera.json`. |
| 5-minute session and duel | Demo (host) + guest `duelguest-16039@example.com`: 5-minute duel created in UI, guest joined, both completed after ~304 s and ~303 s. Server: both `completed`, requested 300, active 300, XP 30, reward eligible, one `oak` tree stage `small` with `focus_minutes=5` and matching `session_id`. Guest submitted first: 200 `verified:true`, settled at 12:14:42.474Z, guest win +15 XP (1000 → 1012), host loss +5 XP (1000 → 988), both `ranked_matches` rows written. Host `/complete` later returned 200 `{alreadySettled:true, verified:true}`; host UI had no Submit button. Evidence: `.qa-run/verify-session-duel.json`, `.qa-run/verify-duel-final.json`, `.qa-run/verify-session-duel.log`. |
| PWA offline | Manifest 200 (name, short_name, standalone, start_url, theme/background, 48/128/192/512 icons 200); service worker active with scope and controller true; 21 shell cache entries incl. `/index.html`; offline reload `/dashboard` rendered app shell in 2,733 ms with correct title; offline `/forest` rendered shell; offline `/api/health` failed; back online worked. Evidence: `.qa-run/verify-pwa.json`. |
| Extension | Unpacked extension loaded in headless Chromium. Rule `blocked.test`, `onlyDuringSessions: true`: target `http://blocked.test:5176` loaded before the session; during the running session it redirected to `chrome-extension://gempihepchongkkhgcbcgkhblaakfnkp/blocked.html?site=blocked.test&mode=block&return=…` with text `blocked.test is on your blocked list for this focus session.` Allow-only mode with an empty allow list showed `…is not on your allowed list for this focus session.` Evidence: `.qa-run/verify-extension.json`. |

### Still not verified or limited

| Item | Why it is not verified or limited |
| --- | --- |
| Real human face on a physical webcam | Only generated still images played as fake video were used. |
| Real two people in front of one camera | Made from a composed two-face image, not a live scene. |
| Real browser camera permission prompt and a machine with no camera | Simulated by rejecting `getUserMedia` with `NotAllowedError` and `NotFoundError`. |
| Public SMTP provider delivery | Only a local STARTTLS SMTP catcher was used; no real inbox, SPF/DKIM, or spam behavior. |
| Remote AI providers | Only local Ollama `lfm3-vl:latest` was tested. |
| PWA install prompt and HTTPS hosting | Served on `127.0.0.1:5175` only. |
| Extension in a normal browser profile, real websites, and allow list with entries | Headless Chromium with a mapped test host and an empty allow list only. |
| Duel cooldown and daily payout cap | Not exercised; the first-submission settlement defect was seen. |
| 10- or 25-minute session completion and 300 XP daily cap live | Only 5-minute sessions were run. |
| Local data import and Clear all data | Not clicked. |
| Cosmetic purchase/equip in UI, roadmap dependencies and reorder | API-only or not clicked. |
| Offline queue live behavior and 404 route | Code and tests only. |
| Profile edit server persistence | Local only. |

## 14. How to reproduce the checks

- Frontend package root: `04-FRONTEND/app/config`. Pass 1 ran ESLint, Vitest (80 passed), and the production build from there.
- Server tests, SQLite default: `cd 04-FRONTEND/server && node node_modules/vitest/vitest.mjs run` (pass 1: 104 passed, 10 skipped).
- Server tests, PostgreSQL: start the `focus-forge-postgres` container (port `55432`) and run `cd 04-FRONTEND/server && DB_HOST=127.0.0.1 node node_modules/vitest/vitest.mjs run` (pass 2: 114 passed, 0 skipped). `.env` uses `DB_HOST=localhost`, which failed `28P01` here, so override to `127.0.0.1`.
- Second-pass scripts and raw results: `.qa-run/verify-*.mjs`, `.qa-run/verify-*.json`, `.qa-run/verify-*.log`, `.qa-run/verify-shots/`, `.qa-run/faces/`, `.qa-run/mail/`.
- Backend for pass 2 ran on port `3101` with `USE_POSTGRES=false`, `FF_DB_PATH=../../.qa-run/verify-timberloop.db`, `APP_BASE_URL=http://127.0.0.1:5174`, `FF_SMTP_HOST=127.0.0.1`, `FF_SMTP_PORT=2525`, `OLLAMA_BASE_URL=http://127.0.0.1:11434`, `OLLAMA_MODEL=lfm3-vl:latest`.
- AI roadmap retry used `FF_ROADMAP_AI_TIMEOUT_MS=120000`.

## 15. Bottom line

Most core product flows now work in the browser against the live server: full account lifecycle with email links, export, delete, and sign out; focus session start, pause, resume, abandon, 5-minute completion with XP and a planted tree, and gaze auto-stop on synthetic faces; goals CRUD; template and graph editing for roadmaps; shop species purchase; admin role change; leaderboard and a full duel run; settings and local exports; notifications and command palette; real AI chat and API roadmap generation with local Ollama; PWA offline app shell; extension blocking; PostgreSQL tests 114/114; and the Docker stack.

Important gaps remain:

- The browser roadmap path cannot use a slow local model because the client stops at 60 s while the server defaults to 30 s and the local model took about 80 s.
- Duels settle on the first submission and mark the other valid player as a loser.
- A denied or missing camera is silent, and the session keeps running.
- Profile edits, parts of the forest and profile stats, and extension rules are local-only, and site-rule server sync drops three fields.
- Pause limits, Zen mode, the mini timer, and the offline queue are not wired or not verified live.
- Not verified: real human webcam use, public SMTP delivery, remote AI providers, PWA install prompt, and real-world browser profiles.
