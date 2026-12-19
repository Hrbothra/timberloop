# Application Screenshot Inventory & Visual Evidence

This document catalogues the official visual evidence captured for the Timberloop (FOCUS-FORGE-WEB-APP) Final-Year Engineering Report.

All screenshots were generated using automated Playwright Chromium browser sessions running against the production build on `http://localhost:5173` and backend on `http://localhost:3001`. All screenshots utilize an anonymized academic demo profile (`Alex Morgan`, `alex.morgan@demo.timberloop.app`), with zero PII, real passwords, or production credentials.

---

## 1. Primary Report Visual Inventory (`docs/final-year-report/screenshots/`)

| Figure ID | File Path | Viewport / DPI | Screen Name & Route | System State & Demonstrated Features | Academic Report Chapter |
|---|---|---|---|---|---|
| **FIG-01** | `screenshots/00-login-authentication.png` | 1440x900 @ 2x | Authentication Gateway (`/login`) | Unauthenticated state; dual-mode email/password auth, CSRF-hardened session entry. | Chapter 5 (Security) & Chapter 10 (UI/UX) |
| **FIG-02** | `screenshots/01-dashboard-overview.png` | 1440x900 @ 2x | Executive Dashboard (`/dashboard`) | Authenticated overview; active tree count, focus statistics, today's summary, quick-launch timer. | Chapter 4 (Architecture) & Chapter 10 (UI/UX) |
| **FIG-03** | `screenshots/02-focus-session-timer.png` | 1440x900 @ 2x | Focus Session Timer (`/session`) | Configurable Pomodoro workspace; duration selector, sound toggle, distraction mitigation controls. | Chapter 6 (Core Focus Engine) |
| **FIG-04** | `screenshots/03-forest-3d-visualization.png` | 1440x900 @ 2x | 3D Interactive Forest (`/forest`) | Procedural Three.js / React Three Fiber forest; 4 planted trees across multiple growth stages. | Chapter 7 (3D Visualization & Graphics) |
| **FIG-05** | `screenshots/04-tree-species-shop.png` | 1440x900 @ 2x | Tree Species Shop (`/shop`) | Gamification unlock store; cosmetic currency, Oak/Pine/Birch unlocked, Cherry Blossom purchased. | Chapter 8 (Gamification & Economy) |
| **FIG-06** | `screenshots/05-goals-dashboard.png` | 1440x900 @ 2x | Goals Management Dashboard (`/goals`) | 3 active multi-tier goals (Academic Thesis, Distributed Systems, Deep Work); milestone progress bars. | Chapter 9 (Goals & Roadmaps) |
| **FIG-07** | `screenshots/06-roadmap-dag-view.png` | 1440x900 @ 2x | Interactive Roadmap DAG (`/roadmap/:id`) | Multi-node DAG showing sequential & concurrent milestones, dependency gating, status progression. | Chapter 9 (Goals & Roadmaps) |
| **FIG-08** | `screenshots/07-productivity-analytics.png` | 1440x900 @ 2x | Productivity Analytics (`/statistics`) | Historical analytics, daily streak counter, cumulative focus graphs, session completion breakdown. | Chapter 10 (UI/UX & Analytics) |
| **FIG-09** | `screenshots/08-ai-coach-interface.png` | 1440x900 @ 2x | AI Productivity Coach (`/chat`) | Natural language conversational interface; hybrid RAG retrieval fallback state, prompt suggestions. | Chapter 11 (AI Architecture & RAG Pipeline) |
| **FIG-10** | `screenshots/09-settings-configuration.png` | 1440x900 @ 2x | Preferences & Config (`/settings`) | Client theme customization, notification toggles, sound controls, accessibility options. | Chapter 10 (UI/UX) |
| **FIG-11** | `screenshots/10-account-profile.png` | 1440x900 @ 2x | Account & Level Status (`/account`) | Total accumulated XP (520 XP), rank tier badge, cosmetic coin wallet, session history log. | Chapter 8 (Gamification) |
| **FIG-12** | `screenshots/11-mobile-dashboard.png` | 390x844 (iPhone 14) @ 2x | Mobile Responsive Dashboard | Responsive hamburger navigation, stacked statistic widgets, touch-optimized session button. | Chapter 10 (Responsive Design & Mobile) |
| **FIG-13** | `screenshots/12-mobile-goals.png` | 390x844 (iPhone 14) @ 2x | Mobile Responsive Goals View | Vertical-scrolling responsive goal cards, compact progress meters, touch action dialogs. | Chapter 10 (Responsive Design & Mobile) |
| **FIG-14** | `screenshots/12-mobile-roadmap.png` | 390x844 (iPhone 14) @ 2x | Mobile Responsive Roadmap DAG | Touch-friendly dependency graph, collapsible node inspector, sequential status indicators. | Chapter 10 (Responsive Design & Mobile) |

---

## 2. Visual Evidence Methodology & Verification

1. **Clean Baseline Seed**: Demo data is seeded into `04-FRONTEND/server/data/focusforge.db` before screenshot capture using `scripts/capture_screenshots.cjs`.
2. **Session Context**: Authentication credentials are injected via high-security HttpOnly session cookies (`ff_session`) alongside Zustand persisted client states (`ff-user-v2` and `ff-accounts-v1`).
3. **High-DPI Capture**: Browser viewports are configured with `deviceScaleFactor: 2` (Retina equivalent), producing 2880x1800 rendered rasters suitable for 300+ DPI academic print publication.
4. **Zero Artifact Flaws**: All views demonstrate verified loaded states, populated data tables, and dynamic SVG progress indicators without missing icons, broken layout grids, or unhandled ErrorBoundary banners.
