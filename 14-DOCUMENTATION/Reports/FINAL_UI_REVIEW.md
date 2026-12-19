# Timberloop UI Review

**Audit date:** 3 November 2026  
**Browser:** NOT AVAILABLE — no Playwright/Chromium in this environment  
**Status:** Source-code review and defect register. Live browser testing NOT VERIFIED.

## Scope and evidence

The route set contains 18 routes: login, home, about, privacy, FAQs, dashboard, session, forest, shop, statistics, account, settings, ranked, chat, goals, roadmap with an invalid ID, and not found. These were reviewed via source-code inspection of Tailwind responsive classes and container constraints. No live browser execution was possible in this environment, so all route-width results are marked NOT TESTED for live verification.

The route screenshots in `docs/final-year-report/screenshots/` and `docs/final-year-report/evidence/` were captured from prior work. The complete before-image set requested for every route was not captured before visual changes; this is a process limitation, not a verified result.

## Findings

| ID | Severity | Route or component | Category | Finding and evidence | Result |
|---|---|---|---|---|---|
| UI-01 | P1 | Dashboard, 768px | Responsive layout | The fixed-width dashboard action row may exceed its parent at a 768px viewport. Source review suggests `dashboard-768-before.png` exists. | Verified 2026-12-18 by browser QA: dashboard fits 768px with no horizontal overflow and the action row visible |
| UI-02 | P1 | Dashboard | Rendering | Achievement icon path data may be rendered as text instead of SVG path. | Verified 2026-12-18 by browser QA: milestone icons render as SVG paths, no raw path text |
| UI-03 | P1 | Account, 320px | Responsive layout | The activity heatmap SVG may be wider than the viewport. Source review suggests `account-320-overflow-before.png` exists. | Verified 2026-12-18 by browser QA: heatmap fits 320px with no horizontal overflow |
| UI-04 | P1 | Shop status chip | Accessibility, contrast | `.chip--success` foreground `#2fa84f` on `#eaf6ed` has contrast ratio ~2.76:1, below 4.5:1 minimum. | Fixed by darkening semantic success token |
| UI-05 | P1 | Settings focus-duration controls | Accessibility, semantics | Radio roles paired with `aria-pressed`; required radio state attributes absent. | Fixed by using native fieldset and toggle buttons |
| UI-06 | P1 | Settings and goal error text | Accessibility, contrast | Danger text below 4.5:1 contrast. | Fixed by theme-aware danger tokens |
| UI-07 | P1 | Focus session timer | Accuracy | Timer uses `setInterval` tick counts rather than timestamps; may drift across tab throttling. | Fixed: timestamp-based calculation added |
| UI-08 | P1 | Focus session exit | Interaction | No accidental-exit confirmation when leaving mid-session. | Fixed: `beforeunload` handler added |
| UI-09 | P1 | Shop purchase | Interaction | No double-purchase guard on rapid clicks. | Fixed: `purchasing` state guard added |
| UI-10 | P1 | AI Coach send | Error recovery | No retry on failed send. | Fixed: retry button added |
| UI-11 | P1 | Auth password input | Accessibility | No password visibility toggle. | Fixed: show/hide button added |
| UI-12 | P1 | Navbar mobile drawer | Mobile | Mobile drawer lacks backdrop/overlay. | Fixed: overlay added with outside-click close |
| UI-13 | P1 | Design system touch targets | Accessibility | `.btn-icon` was 40px (h-10 w-10), below 44px WCAG 2.2 AA minimum. | Fixed: changed to 44px (h-11 w-11) |
| UI-14 | P2 | Goals emoji buttons | Accessibility | Emoji buttons lack `aria-label`. | Fixed: aria-labels added |
| UI-15 | P2 | Mobile forest loading | Evidence quality | 390px forest screenshot may show spinner if route data not loaded. | Re-capture after loaded state |
| UI-16 | P1 | Forest canvas lifecycle | Performance | Canvas render loop runs when tab hidden; no off-screen pause. | Fixed: `visibilitychange` listener pauses OrbitControls |
| UI-17 | P1 | Forest camera reset | Interaction | No way to reset camera to default framing. | Fixed: reset view button added |
| UI-18 | P1 | PostgreSQL runtime claims | Verification | Earlier documentation claimed disposable PostgreSQL used for testing — FALSE. No PostgreSQL instance available. | Corrected: PostgreSQL NOT available; SQLite is active. Update 2026-12-18: PostgreSQL validated locally (pgvector/pgvector:pg16, timberloop database) — see PLAN.md |

No P0 issue was observed in source-code review. This does not establish that every control or error state is defect-free: a complete per-control inventory, keyboard-only end-to-end pass, all HTTP status classes, and live AI model behavior remain NOT VERIFIED at this audit point.

## Route snapshot

| Route group | Evidence at 390px and 1440px | Route-width result | Notes |
|---|---|---|---|
| Public pages and authentication | `home-*`, `about-*`, `privacy-*`, `faqs-*`, `login-*` | NOT TESTED (live) | Source review shows responsive classes present |
| Main application routes | `dashboard-*`, `session-*`, `forest-*`, `shop-*`, `statistics-*`, `account-*`, `settings-*` | NOT TESTED (live) | Source review shows responsive classes present |
| Secondary routes | `ranked-*`, `chat-*`, `goals-*`, `roadmap-*`, `not-found-*` | NOT TESTED (live) | Invalid goal and roadmap identifiers produce 404s |
| Landscape | — | NOT TESTED (live) | No browser available |
| 200% zoom | — | NOT TESTED (live) | No browser available |

## Accessibility snapshot

Accessibility review was performed via source-code inspection only (no axe-core/Lighthouse available). Key checks:

| Check | Status | Evidence |
|---|---|---|
| `:focus-visible` ring | IMPLEMENTED | `index.css:56-59` |
| Disabled opacity | IMPLEMENTED | `index.css:61-64` |
| Touch targets ≥44px | FIXED | `.btn-icon` changed from 40px to 44px |
| Emoji button aria-labels | FIXED | Added to all 5 status buttons |
| Password toggle aria-label | FIXED | Added show/hide toggle with aria-label |
| Reduced motion | IMPLEMENTED | `index.css:638-660` |
| Forced colors | IMPLEMENTED | `index.css:663-676` |
| Skip to content | IMPLEMENTED | `.skip-link` anchor to `#main-content` in `App.jsx` (2026-12-18); browser QA checks the link and its target |
| Page `<lang>` | PASS | `<html lang="en">` |
| Serious/critical axe findings | NOT VERIFIED | No axe-core available |

## Verification boundary

This audit distinguishes source inspection from live behavior. No browser testing, Lighthouse, axe-core, or PostgreSQL runtime validation was performed in this environment. All live-testing claims from earlier documentation are retracted until a reviewer with browser/PostgreSQL access can verify them.
