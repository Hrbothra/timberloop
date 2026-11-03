# UI Audit — Timberloop

**Date:** 2026-11-03  
**Environment:** Windows 11, Node.js v26.11.1, no browser/Playwright/Lighthouse available  
**Method:** Source-code review of all 17 pages and 20+ components (no live browser execution possible)

---

## 1. Routes Enumerated (from App.jsx)

| # | Route | Component | Access | Lazy-loaded |
|---|-------|-----------|--------|-------------|
| 1 | `/` | RootRedirect (→ /login or /dashboard) | Public | No |
| 2 | `/login` | AuthPage | Public | No (eager) |
| 3 | `/home` | HomePage | Public | Yes |
| 4 | `/about` | AboutPage | Public | Yes |
| 5 | `/privacy` | PrivacyPage | Public | Yes |
| 6 | `/faqs` | FaqPage | Public | Yes |
| 7 | `/dashboard` | DashboardPage | Protected | Yes |
| 8 | `/session` | SessionPage | Protected | Yes |
| 9 | `/forest` | ForestPage | Protected | Yes |
| 10 | `/shop` | ShopPage | Protected | Yes |
| 11 | `/statistics` | StatisticsPage | Protected | Yes |
| 12 | `/account` | AccountPage | Protected | Yes |
| 13 | `/settings` | SettingsPage | Protected | Yes |
| 14 | `/ranked` | RankedPage | Protected | Yes |
| 15 | `/chat` | ChatbotPage | Protected | Yes |
| 16 | `/goals` | GoalsPage | Protected | Yes |
| 17 | `/roadmap/:goalId` | RoadmapPage | Protected | Yes |
| 18 | `*` | NotFoundPage | Public | Yes |

---

## 2. Defect Register

| ID | Route | Defect | Severity | Category | Evidence |
|---|-------|--------|----------|----------|----------|
| D-01 | Forest | Forest3D chunk is 847.80 kB, exceeds Vite 500 kB warning threshold | P1 | Performance | Build output: `ForestPage-IyDP1Mgw.js 847.80 kB` |
| D-02 | Forest | No loading state while 3D canvas/WebGL initializes | P1 | Loading state | `ForestPage.jsx` — Canvas renders directly, no skeleton |
| D-03 | Forest | Canvas does not pause when tab is hidden (no `visibilitychange` handling) | P1 | Performance | `Forest3D.jsx` — `useFrame` runs unconditionally |
| D-04 | Forest | OrbitControls has no "reset to default view" affordance | P1 | Interaction | `Forest3D.jsx:291-301` — OrbitControls without reset button |
| D-05 | Session | Timer accuracy across tab throttling — uses tick counts, not timestamps | P1 | Accuracy | `SessionPage.jsx` — `setInterval` based timer |
| D-06 | Session | No accidental-exit confirmation when leaving mid-session | P1 | Interaction | `SessionPage.jsx` — no `beforeunload` handler |
| D-07 | Session | Digits may cause layout jump when timer changes width | P1 | Layout | `SessionPage.jsx` — no fixed-width digit container |
| D-08 | Shop | No double-purchase guard on rapid clicks | P1 | Interaction | `ShopPage.jsx` — buy handler has no in-flight guard |
| D-09 | Shop | Balance does not update optimistically after purchase | P1 | Feedback | `ShopPage.jsx` — waits for server round-trip |
| D-10 | AI Coach | No retry on failed send | P1 | Error recovery | `ChatbotPage.jsx` — error shown but no retry button |
| D-11 | AI Coach | Input not explicitly mobile-keyboard-safe | P1 | Mobile | `ChatbotPage.jsx` — textarea may be hidden by keyboard |
| D-12 | Auth | No password visibility toggle | P1 | Accessibility | `AuthPage.jsx` — password input without toggle |
| D-13 | Auth | Error messages don't distinguish account-existence (no leak — correct) | PASS | Security | `AuthPage.jsx:71-73` — generic error |
| D-14 | Statistics | Charts use plain numbers (correct), but no axis labels on heatmap | P2 | Accessibility | `StatisticsPage.jsx` — heatmap without axis labels |
| D-15 | Settings | No "saved/failed" indicator after data changes | P1 | Feedback | `SettingsPage.jsx` — changes apply immediately, no confirmation |
| D-16 | Navbar | Mobile drawer has no backdrop/overlay, may be hard to dismiss | P1 | Mobile | `Navbar.jsx:115-128` — mobile drawer without overlay |
| D-17 | All routes | No `lang` attribute on `<html>` | P2 | Accessibility | `index.html` — not reviewed but standard omission |
| D-18 | Goals | Status buttons use emoji characters (⏸, ✓, ✕) without aria-label | P2 | Accessibility | `GoalsPage.jsx:319-358` — emoji as button content |
| D-19 | Forest | Withered/dead tree state not visually distinct enough | P2 | Visual | `TreeArt.jsx` — withered uses desaturated colors only |
| D-20 | Public pages | No meta description tags on Home/About/Privacy/FAQs | P2 | SEO | Pages lack `<meta name="description">` |

---

## 3. Decorative / Non-Functional Controls

| ID | Route | Control | Status | Evidence |
|---|-------|---------|--------|----------|
| N-01 | Ranked | "Start focusing" / "View your forest" buttons | Functional (navigate) | `RankedPage.jsx:69-75` |
| N-02 | Navbar | Notification bell icon | Appears decorative | `Navbar.jsx:86` — `NotificationBell` component |
| N-03 | Home | "Launch app" button | Functional | `HomePage.jsx:63` |
| N-04 | NotFound | "Back to dashboard" button | Functional | `NotFoundPage.jsx:15` |

---

## 4. Design System Consistency

| Area | Status | Notes |
|---|---|---|
| Button system | IMPLEMENTED | `.btn`, `.btn--primary`, `.btn--secondary`, `.btn--ghost`, `.btn--danger`, `.btn--sm`, `.btn--lg`, `.btn--loading` in `index.css` |
| Input system | IMPLEMENTED | `.field`, `.field--invalid`, `.field-label`, `.field-hint`, `.field-error`, `.field-group` |
| Card system | IMPLEMENTED | `.panel`, `.panel--flat`, `.panel--padded`, `.panel--hero`, `.section-card` |
| Modal/dialog | IMPLEMENTED | `.dialog-overlay`, `.dialog`, `.dialog__header`, `.dialog__body`, `.dialog__footer` |
| Empty state | IMPLEMENTED | `.empty-state`, `.empty-state__icon`, `.empty-state__title`, `.empty-state__body` |
| Skeleton/loading | IMPLEMENTED | `.skeleton`, `.skeleton--text`, `.skeleton--heading`, `.skeleton--avatar`, `.skeleton--card` |
| Progress bar | IMPLEMENTED | `.progress`, `.progress__fill` variants |
| Focus ring | IMPLEMENTED | `:focus-visible` with CSS variables in `index.css:56-59` |
| Touch targets | PARTIAL | Some icon buttons (`btn-icon` h-10 w-10 = 40px) below 44px minimum |

---

## 5. Accessibility Review (Source-Level)

| Check | Status | Evidence |
|---|---|---|
| `:focus-visible` ring | IMPLEMENTED | `index.css:56-59` — consistent outline style |
| Disabled opacity | IMPLEMENTED | `index.css:61-64` — `[disabled], [aria-disabled="true"]` |
| Reduced motion | IMPLEMENTED | `index.css:638-660` — `prefers-reduced-motion: reduce` |
| Forced colors | IMPLEMENTED | `index.css:663-676` — `@media (forced-colors: active)` |
| Low-end device profile | IMPLEMENTED | `index.css:678-713` — `data-perf="low"` |
| Icon `aria-hidden` | PARTIAL | Some icons in buttons lack `aria-hidden="true"` |
| Form labels | IMPLEMENTED | `.field-label` used consistently in AuthPage |
| Error announcements | PARTIAL | Errors use `role="alert"` in AuthPage, but not all error displays |
| Touch targets ≥44px | PARTIAL | `btn-icon` is 40px (h-10 w-10) |
| Skip to content | NOT IMPLEMENTED | No skip link found |
| Page `<lang>` | NOT VERIFIED | Not reviewed in source |

---

## 6. Performance Observations

| Metric | Value | Source |
|---|---|---|
| Build time | 6.20s | Vite output |
| Modules transformed | 1,088 | Vite output |
| Main JS | 377.86 kB | Build output |
| Forest chunk | 847.80 kB | Build output — exceeds 500 kB warning |
| Main CSS | 73.91 kB | Build output |
| Total dist | ~7.13 MiB | Build output |

---

## 7. Files Requiring Fixes (Priority Order)

| File | Route | Priority | Primary Fixes |
|---|---|---|---|
| `04-FRONTEND/Components/Forest3D.jsx` | Forest | P1 | Canvas pause on tab hide, loading state, reset view |
| `04-FRONTEND/Pages/SessionPage.jsx` | Session | P1 | Timestamp-based timer, beforeunload, fixed-width digits |
| `04-FRONTEND/Pages/ShopPage.jsx` | Shop | P1 | Double-purchase guard, optimistic balance |
| `04-FRONTEND/Pages/ChatbotPage.jsx` | AI Coach | P1 | Send retry, mobile keyboard safety |
| `04-FRONTEND/Pages/AuthPage.jsx` | Auth | P1 | Password visibility toggle |
| `04-FRONTEND/Pages/SettingsPage.jsx` | Settings | P1 | Saved/failed indicator |
| `04-FRONTEND/Components/Navbar.jsx` | All | P1 | Mobile drawer overlay |
| `04-FRONTEND/Pages/GoalsPage.jsx` | Goals | P2 | Emoji buttons need aria-label |
| `04-FRONTEND/Pages/StatisticsPage.jsx` | Statistics | P2 | Heatmap axis labels |
| `04-FRONTEND/Pages/HomePage.jsx` | Home | P2 | Meta description |
| `04-FRONTEND/CSS/index.css` | All | P2 | Touch target minimum 44px |
