# Timberloop UI Review

**Audit date:** 3 November 2026  
**Branch:** `final-submission`  
**Browser:** Playwright 1.63.0 with Chromium 153.0.8010.12  
**Status:** Audit recorded before the remaining forest changes. Dashboard, account, and accessibility fixes listed as completed below were already made before this audit file was committed; the route screenshots and matrix are post-fix for those items.

## Scope and evidence

The browser route set contains 18 routes: login, home, about, privacy, FAQs, dashboard, session, forest, shop, statistics, account, settings, ranked, chat, goals, roadmap with an invalid ID, and not found. Playwright checked each route at 320, 360, 390, 440, 768, 1024, 1366, 1440, and 1920 CSS pixels. The final responsive run recorded 153/153 route-width checks passing, no horizontal overflow, and a passing 844-by-390 landscape check. The browser's Ctrl+Equal shortcut did not change device pixel ratio; the 200% zoom check is **NOT VERIFIED** in this audit snapshot.

The route screenshots and responsive results are in `docs/final-year-report/evidence/`. Genuine before images exist for the dashboard at 768 pixels (`dashboard-768-before.png`) and the account heatmap at 320 pixels (`account-320-overflow-before.png`). The complete before-image set requested for every route was not captured before the first visual changes; this is a process limitation, not a verified result.

## Findings

| ID | Severity | Route or component | Category | Finding and evidence | Result |
|---|---|---|---|---|---|
| UI-01 | P1 | Dashboard, 768px | Responsive layout | The fixed-width dashboard action row exceeded its parent and caused document width 808px at a 768px viewport. See `dashboard-768-before.png`. | Fixed: actions stack below desktop width; `dashboard-768.png` is the after image. |
| UI-02 | P1 | Dashboard | Rendering | Achievement icon path data was rendered as text instead of an SVG path. | Fixed: achievements render their path inside SVG. |
| UI-03 | P1 | Account, 320px | Responsive layout | The activity heatmap SVG was wider than the viewport. See `account-320-overflow-before.png`. | Fixed: the SVG scales to its container; `account-320.png` is the after image. |
| UI-04 | P1 | Shop status chip | Accessibility, contrast | Axe initially reported insufficient contrast for `.chip--success` (foreground `#2fa84f` on `#eaf6ed`, 2.76:1). | Fixed by darkening the semantic success token. Final axe scan has zero violations. |
| UI-05 | P1 | Settings focus-duration controls | Accessibility, semantics | Radio roles were paired with `aria-pressed`; required radio state attributes were absent. | Fixed by using a native fieldset and toggle buttons. Final axe scan has zero violations. |
| UI-06 | P1 | Settings and goal error text | Accessibility, contrast | Axe reported danger text below 4.5:1. | Fixed by theme-aware danger tokens; final axe scan has zero violations. |
| UI-07 | P1 | Focused PostgreSQL runtime | API and authentication | Source inspection and an isolated PostgreSQL run exposed registration failing on session constraints, focus session inserts missing `last_active_at`, completion SQL placeholder/state mismatches, and a missing logout route. | Fixed in `04-FRONTEND/server/index.js`; PostgreSQL API checks now pass for registration, completion, duplicate completion, forest, statistics, shop, chat, and logout. |
| UI-08 | P1 | Goals CRUD with PostgreSQL | Functional | The authenticated `POST /api/goals` request returns HTTP 500, `Failed to create goal`, in PostgreSQL mode. The goal service still uses the SQLite service while the authenticated user is stored in PostgreSQL. | Open defect. Goal create, edit, and delete are **NOT VERIFIED** in the PostgreSQL runtime. |
| UI-09 | P1 | Forest canvas lifecycle | Performance and interaction | Source inspection found the visibility listener attached to `window`, no off-screen pause, default continuous R3F rendering, and unbounded OrbitControls pan. | Fix in progress; final status will be recorded after runtime checks. |
| UI-10 | P2 | Mobile forest loading capture | Evidence quality | The 390px forest screenshot was taken before route data finished loading and shows the spinner. | Re-capture after loaded state for the frozen evidence package. |

No P0 issue was observed in the executed route and API checks. This does not establish that every control or error state is defect-free: a complete per-control inventory, keyboard-only end-to-end pass, all HTTP status classes, and live AI model behavior remain **NOT VERIFIED** at this audit point.

## Route snapshot

| Route group | Evidence at 390px and 1440px | Route-width result | Notes |
|---|---|---|---|
| Public pages and authentication | `home-*`, `about-*`, `privacy-*`, `faqs-*`, `login-*` | PASS | Sign-up was exercised in the browser. |
| Main application routes | `dashboard-*`, `session-*`, `forest-*`, `shop-*`, `statistics-*`, `account-*`, `settings-*` | PASS | The 18-by-9 matrix contains 153 PASS results. |
| Secondary routes | `ranked-*`, `chat-*`, `goals-*`, `roadmap-*`, `not-found-*` | PASS | Invalid goal and roadmap identifiers intentionally produce 404s; those console entries are expected for those routes. |
| Landscape | `responsive-matrix.json` | PASS | 844 by 390 pixels, no horizontal overflow. |
| 200% zoom | `responsive-matrix.json` | NOT VERIFIED | Ctrl+Equal did not change DPR in the headless browser. |

## Accessibility snapshot

The final axe-core 4.14.0 scan covered 12 primary routes at 390 by 844 pixels: login, home, about, dashboard, session, forest, shop, statistics, account, settings, chat, and goals. It recorded zero violations, including zero serious or critical violations. Axe marked some color-contrast nodes incomplete because automated analysis cannot resolve every composite background; this is not a complete manual contrast audit.

## Verification boundary

This audit distinguishes source inspection from live behavior. The browser route-width matrix and API smoke checks ran against a local frontend and a disposable PostgreSQL database. The AI message endpoint returned the configured fallback; a live model provider was not configured. Lighthouse, forest stress cases, reduced-motion behavior, canvas context-loss handling, keyboard-only flows, and control-by-control outcomes remain to be reported from their dedicated checks.
