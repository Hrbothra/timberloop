# Focus Forge — Change Log

All notable fixes and improvements are logged here, newest first.
Date format: YYYY-MM-DD.

---

## 2026-12-23 (verification pass) — Working-features audit verification

Verification status at the end of this pass:

- Server Vitest with PostgreSQL: **17 files, 114 passed, 0 skipped** (`.qa-run/verify-server-tests-pg2.log`)
- Frontend lint/unit tests: **0 problems, 80 passed**; production build: exit 0 (`.qa-run/verify-build.log`)
- Live API/browser pass: SMTP register/resend/verify/forgot/reset, real AI with local Ollama (`lfm3-vl:latest`), 5-minute sessions and duel join/settle, settings, goals, roadmap graph, shop Unlock, PWA offline shell, extension blocking, synthetic camera cases

Key results and limits are recorded in `../Codebase-Guide/13-working-features-audit.md`.

---

## 2026-10-21 (pass 2) — Blank-site hardening, tree detail + animations

Verification status at the end of this pass:

- `npx eslint "**/*.{js,jsx}" --max-warnings 0` → **0 problems**
- `npx vitest run` → **3 files passed, 10 passed / 9 env-skipped**
- `npx vite build` → **success** (`dist/` regenerated)
- Playwright route sweep: **all 14 routes render real content, zero console/page errors**
- Playwright flow QA: sign-in works, dashboard renders the forest with trees; `/forest` WebGL canvas renders with **no errors**

### Blank-site root cause (production)

1. **main.jsx — removed the fatal `VITE_API_URL` pre-flight.** The check
   required an environment variable that nothing in the client consumes (the
   API layer is same-origin: `/api` is proxied by Vite in dev and by Nginx in
   production). Worse, it `throw`-ed at module top-level when
   `import.meta.env.NODE_ENV === 'production'` — which is statically true in a
   normal production build — so a properly deployed production bundle without
   that unused variable mounted **nothing** and showed a white page with no
   error. This was the "website shows no contents at all" cause on production
   surfaces; the dev server never hit the throw, which is why local testing
   looked fine.
2. **App.jsx — a crash can no longer blank the whole document.** The entire
   shell (Navbar, effects, route tree) is now wrapped in a last-resort
   `ErrorBoundary`, so anything thrown while booting lands on the existing
   recovery screen instead of silently unmounting `<div id="root">`. The
   Navbar additionally gets its own boundary — app chrome failing must not
   take page content down.
3. **App.jsx — corrupt persisted state can no longer blank the boot sequence.**
   `evaluateOnHydration()` and `initTheme()` are wrapped in try/catch with
   console diagnostics; a legacy/corrupt achievements or theme store now
   degrades to "no effects" instead of crashing the mount.
4. **nginx.conf — two container-surface connection bugs.**
   - The API upstream was `http://backend:3000` while the backend listens on
     **3001** — every API call failed behind the containerized frontend.
   - The CSP `connect-src 'self' http://localhost:3000 ws://localhost:5173`
     broke API calls on any real domain; now plain `'self'` (the API is
     same-origin via the `/api` proxy).

### Tree detail + animation (3D forest — Components/Forest3D.jsx)

5. **Staggered, springy grow-in.** Each tree now pops out of the soil on its
   own beat (seeded 0–0.7 s delay) with an easeOutBack overshoot instead of a
   synchronized linear pop — reads as growing, not loading.
6. **Real wind.** The old single-axis sway became layered motion: a slow gust
   envelope (0.23 Hz) modulates a faster leaf tremble on both z and x axes,
   with per-tree phase so neighbours never lean in lockstep.
7. **Foliage shimmer.** Crown materials now catch light in gusts via a soft
   emissiveIntensity pulse (was a static 0.15).
8. **Hover/inspect feedback.** Hovered/selected trees bend toward the cursor
   and lift slightly; a pulsing golden `SelectionRing` marks the inspected
   tree's base; every tree gained a soft contact-shadow disc so it stands on
   the plot instead of floating.
9. **Fireflies actually firefly.** The old component updated only a ref, so
   the opacity “pulse” never animated. Now each light drifts in its own loop
   and glows via a real material ref. Added **butterflies** — three two-wing
   flutterers weaving between tree tops on figure-eight paths.

### Tree detail + animation (2D vector trees — Components/TreeArt.jsx + CSS)

10. **Canopy highlight + leaf texture.** An offset upper-left highlight blob
    gives crowns volume, and per-species deterministic “leaf speckles” (a
    seeded PRNG over the species id — no render flicker) add visible foliage
    texture at thumbnail size.
11. **Gentle sway.** New `tree-sway` / `tree-sway--slow` CSS keyframes (rooted
    at the trunk base so ground contact stays) animate the vector trees, and
    both animations are properly disabled under `prefers-reduced-motion`.

### QA tooling

12. Added `qa-tmp/qa-blank-page.mjs`, `qa-routes.mjs`, `qa-flow.mjs`,
    `qa-net.mjs` — reusable headless-Playwright probes for blank roots,
    per-route errors, and sign-in flows.

---

## 2026-10-21 — Elevation pass: correctness, connection, UI, and dead-code sweep

Verification status at the end of this pass:

- `npx eslint "**/*.{js,jsx}" --max-warnings 0` → **0 problems** (was 6 errors + 110 warnings)
- `npx vitest run` → **3 files passed, 10 passed / 9 env-skipped**
- `npm run build` (vite) → **success** (`dist/` regenerated)
- `node scripts/smoke.mjs` → **ALL CHECKS PASSED**
- Live API QA: `/api/health`, register, login, CSRF double-submit, `POST /api/session/start` (201), `POST /api/session/complete` (200), `POST /api/forest/tree` (201), `GET /api/forest/trees` (200) with correct tree positions after fix.

### Connection bugs (frontend ↔ backend ↔ 3D)

1. **server/index.js — tree-planting SQL bound the wrong columns.** In the
   `INSERT INTO trees(... position_x, position_y, position_z ...)` the literal
   `0` sat in the `position_y` slot, so the z coordinate was stored in
   `position_y` and `position_z` was always `0`. Every server-planted tree
   rendered sunk below the 3D forest floor (API returned e.g.
   `position: [-2.47, -2.44, 0]`) and all trees stacked in the z=0 plane.
   Corrected the value ordering (`position_y` = literal 0, `position_x`/`position_z`
   = x/z plot coordinates) and verified via live API that new plantings return
   `[..., 0, <z>]`.
2. **Database repair.** One-off data migration repaired 5 legacy `trees` rows
   created before the fix (`position_z = position_y; position_y = 0`).
3. **State/serverSync.js — `toLocalTree()` now self-heals legacy rows.** Any
   remotely-fetched tree matching the old corrupt pattern (`y ≠ 0, z = 0`) is
   swapped back to `(y=0, z=y)` before entering the local forest store, so
   synced data can never sabotage the 3D view again.

### Server

4. **server/retriever.js — removed hardcoded machine paths.** `KNOWLEDGE_PATH`
   and `RETRIEVER_PATH` were hardcoded to `D:/Collection/Forest/…`, breaking
   portability on any other machine. Both are now resolved from the computed
   `APP_ROOT` (`07-AI/knowledge.json`, `07-AI/semantic_retriever.py`).
5. **server/retriever.js — `performance.now()` no longer relies on the global.**
   Explicitly imported from `node:perf_hooks` (clears `no-undef` lint errors).

### Pages / UI

6. **Pages/SessionPage.jsx — orphan code removed, feature restored and
   repaired.** The in-page Spotify panel JSX had been pasted at module top
   level after `TodoItem`, i.e. output as dead top-level code and the source of
   the ESLint "Unexpected token <" parse error. It is now rendered inside the
   running-session section (visible while a focus session is active).
7. **Pages/SessionPage.jsx — "Clear completed" button was a no-op.** It had an
   empty `onClick` placeholder; now wired to `taskStore.clearCompleted`,
   disabled while no tasks are completed, with an accessible
   `disabled:cursor-not-allowed` style.
8. **Pages/SessionPage.jsx — broken dynamic Tailwind classes in `TodoItem`.**
   `text-${faint}` produced an invalid double-prefixed class
   (`text-text-white/35`) that Tailwind can never generate, and the JSX
   generator-invisible `border-${dark ? 'white' : 'line2'}` produced no class.
   Replaced with concrete conditional classes; the remove button now works in
   dark mode and switches between `hidden`/group-visible correctly via
   `group-hover:flex` (the root label gained the `group` class it referenced).
9. **Pages/AuthPage.jsx + Pages/ChatbotPage.jsx — mojibake fixed.** The UTF-8
   ellipsis corruption `â€¦` rendered literally as 3 garbled bytes in
   "Please wait…", "Thinking…", "Ask your coach…", and "is growing…"; all
   restored to proper `…`.
10. **Pages/ChatbotPage.jsx — removed dead client-side LLM code.** An unused
    `realLLMResponse()` function would have sent the API key from the browser
    bundle (`VITE_OPENROUTER_KEY`) straight to a fourth-party endpoint — a
    security smell and dead weight; deleted along with the unused
    `ALLOWED_DOMAINS`/`isDomainAllowed` helpers.

### Build tooling / lint gate

11. **eslint.config.js — JSX references now count as usages.** Added
    `eslint-plugin-react` (dev dependency) with `react/jsx-uses-vars` and
    `react/jsx-uses-react`. Without it, core `no-unused-vars` cannot see JSX
    usages, which flooded the `--max-warnings 0` gate with false positives on
    healthy files (110 warnings, including entire SettingsPage sections that
    were actually rendered).
12. **04-FRONTEND/State/sessionConfig.js — deleted.** The whole module was
    dead code (no importers), duplicated domain constants, and contained an
    `no-empty` `catch {}` block flagged by ESLint.

### Dead-code sweep (each verified unused before removal)

13. `State/forestStore.js` — removed unused `exactTaken()`.
14. `State/exportStore.js` — removed unused `ZUSTAND_KEYS` list; unused
    `get` param renamed `_get`.
15. `Components/Account/FocusGoalCard.jsx` — removed unused
    `useShopStore` import and `formatDate`/`DATE_MEDIUM` imports.
16. `Components/Account/WeeklyChart.jsx` — removed unused `BAR_W`/`BAR_GAP`.
17. `Pages/AccountPage.jsx` — removed unused `TreeArt` import; dropped the
    unused `sessions` prop from `StatsOverview`.
18. `Pages/DashboardPage.jsx` — removed unused `displaySpecies` calculation.
19. `Pages/SessionPage.jsx` — dropped unused `muted` prop/param plumbing in
    `TodoItem`.
20. `server/test/retrieval.test.js` — removed unused `embedKnowledgeBase`,
    `RETRIEVAL_TOP_K` imports.

### Test infrastructure

21. **server/test/retrieval.test.js — honest env gating.** The pgvector suite
    hard-failed whenever PostgreSQL was not running (connection refused on
    port 5432), which made every local test run red for environmental rather
    than behavioral reasons. Added a `pgAvailable()` preflight probe using the
    project's env vars and a `describe.runIf(...)` gate: the 9 vector-store
    tests now **skip** when Postgres is down and run in full when it is up.
    All assertions untouched — nothing was weakened.
