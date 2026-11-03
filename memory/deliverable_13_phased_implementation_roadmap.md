# Deliverable 13: Phased Implementation Roadmap

## Overview
This document outlines a realistic, incremental migration path from the current Focus Forge codebase to the TIMBERLOOP target architecture. Each phase delivers tangible value, maintains backward compatibility where possible, and reduces risk by isolating changes. The roadmap assumes a team of 2‑3 full‑time developers and is expressed in sprints (2‑week cycles) for clarity, but actual timing may vary.

## Guiding Principles
- **Preserve working functionality**: Do not rewrite working features unless replacement is intentional.
- **Incremental value**: Each phase should deliver user‑visible improvement or technical foundation.
- **Branch by abstraction**: Introduce new services alongside existing code, then migrate traffic.
- **Data migration**: Plan one‑time scripts to move data from SQLite to PostgreSQL (if needed) and to transform XP → Points, etc.
- **Feature flags**: Use toggles to enable new behavior gradually.
- **Testing first**: Write tests for new components before cutting over.

## Phase 0: Foundation & Preparation (Sprints 0‑1)
**Goal**: Stabilize the current codebase, set up tooling, and prepare for migration.

### Activities
- **Code audit completion**: Use deliverables 1‑8 as reference; fix obvious bugs (e.g., duplicate export in `forestStore.js`).
- **Tooling**:
  - Set up ESLint with security plugin, Prettier, Jest/Vitest for unit testing.
  - Add dependency scanning (`npm audit`, `Dependabot`).
  - Configure CI/CD pipeline (GitHub Actions) to run lint, tests, and build.
- **Documentation**: Create `ARCHITECTURE.md` and `DEVELOPMENT.md` guides.
- **Environment**: Standardize `.env.example`, add config validation.
- **Backend**:
  - Increase bcrypt work factor to 12.
  - Add basic input validation (trim, length checks) on auth endpoints.
  - Add CSRF protection (double‑submit cookie) as a stopgap.
  - Add security headers middleware (helmet.js or custom).
- **Frontend**:
  - Begin migrating Zustand stores to only hold UI/transient state (start with `uiStore` for modals, tooltips).
  - Remove any direct Points/XP calculations from stores (move to service stubs).
- **Data**: Design the target PostgreSQL schema (deliverable 4) and create migration scripts.

**Outcome**: Stable, linted, testable codebase with basic security improvements; ready to introduce new services.

## Phase 1: Core Backend Services & PostgreSQL (Sprints 2‑5)
**Goal**: Replace the ad‑hoc backend logic with domain services and migrate data to PostgreSQL.

### Activities
- **Database**:
  - Provision PostgreSQL instance (dev/staging/prod).
  - Run schema creation script (deliverable 4).
  - Write migration script to copy data from SQLite `focusforge.db` to PostgreSQL, transforming:
    - `XP` → `lifetime_points` and `current_points` (initial copy: both = XP).
    - `cosmetic_currency` → keep as is (or set to 0 if we decide to earn via sessions later).
    - Keep `wither`.
    - Map `sessions`, `focus_sessions`, `trees`, etc. (preserve IDs or map via UUID).
  - Validate migration with row counts and spot checks.
- **Service Layer**:
  - Create `services/` directory with:
    - `authService.js` (registration, login, logout, session management).
    - `sessionService.js` (authoritative session lifecycle, validation, outcome determination).
    - `pointsService.js` (awarding, capping, reversing Points).
    - `forestService.js` (tree planting, species unlocks, shop purchases).
    - `achievementService.js` (criteria checking, unlocking).
    - `rankedService.js` (period aggregates, leaderboard).
    - `goalService.js` (CRUD for goals).
    - `roadmapService.js` (CRUD for roadmaps/nodes, versioning, AI generation hook).
    - `shopService.js` (item catalog, purchases).
    - `aiCoachService.js` (context building, retrieval, LLM gateway).
    - `statsService.js` (historical aggregates).
    - `eventService.js` (publish/subscribe wrapper).
    - `integrityService.js` (violation logging).
    - `auditService.js` (audit logging).
  - Each service implements a clear interface (methods) and emits domain events via `eventService.emit()`.
- **Event System**:
  - Choose a lightweight in‑memory broker (e.g., `tiny-emitter` or Redis pub/sub if scaling needed).
  - Define event schemas (deliverable 5) and versioning.
  - Ensure services emit events after successful DB commit (use transactions or transactional outbox pattern).
- **API Controllers**:
  - Refactor `server/index.js` to thin controllers that validate input, call services, and format responses.
  - Keep existing endpoints initially; gradually replace logic.
  - Add validation middleware (e.g., `express-validator` or `zod`).
  - Add CSRF protection and security headers.
  - Add rate limiting per endpoint (using `express-rate-limit`).
- **Auth Upgrade**:
  - Implement server‑side sessions (Redis or PostgreSQL table) with random token.
  - Keep HttpOnly cookie; add `SameSite=Strict` and `Secure` in production.
  - Add optional MFA (TOTP) as a feature flag.
- **Tests**:
  - Write unit tests for each service (mocking DB).
  - Write contract tests for API endpoints (using SuperTest).
  - Add integration tests for key flows (session completion → points award → forest planting).

**Outcome**: Backend now runs on PostgreSQL with domain services emitting events. Existing frontend still works because we maintain the same API contracts (though internal logic changed). Some UI may show stale data until we update frontend to rely on new endpoints.

## Phase 2: Frontend Migration to Server‑Authoritative State (Sprints 6‑9)
**Goal**: Shift frontend from client‑authoritative state (Zustand stores for Points, Rank, forest) to server‑driven data with optimistic UI updates.

### Activities
- **Data Fetching**:
  - Replace direct store reads/writes with API calls via a centralized `apiClient.js`.
  - Use React Query (or SWR) or custom hooks for caching, background updates, and optimistic updates.
  - Example: `usePoints` hook subscribes to `/api/auth/me` and updates on Points Service events via websocket or polling fallback.
- **Real‑time Updates**:
  - Implement a lightweight websocket connection (or Server‑Sent Events) for event broadcast.
  - Frontend subscribes to relevant events (e.g., `POINTS_AWARDED`, `TREE_PLANTED`, `RANKED_ENTRY_UPDATED`) to update UI optimistically.
  - Fallback to periodic refetch (every 30s) if websocket not available.
- **Session Logic**:
  - Remove `sessionStore.js` client‑side tick and reward calculation.
  - Keep a local timer UI (secondsRemaining) that starts when user presses start and is synced with server via heartbeat.
  - On session start, call `/api/session/start`; on tick, send heartbeat with claimed active seconds; on completion, call `/api/session/complete`.
  - Server validates and returns authoritative outcome; UI updates accordingly.
- **Forest UI**:
  - Replace `forestStore.js` local grid with data from `/api/forest/trees`.
  - Keep local placement animation for newly planted trees (optimistic) until server confirmation.
  - Species unlock status fetched from `/api/forest/species` (uses `lifetime_points` from account).
- **Shop UI**:
  - Point balance from `/api/auth/me` (`current_points`).
  - Purchase via `/api/shop/buy`; optimistic deduct then rollback on failure.
- **Goals & Roadmap UI**:
  - Goals from `/api/goals`.
  - Roadmap generation via `/api/goals/:id/roadmap` (with `regenerate:true` flag).
  - Approval via `/api/goals/:id/roadmap/approve`.
  - Node completion via PATCH to `/api/roadmap/nodes/:id` (or auto via session linking).
- **Ranked UI**:
  - Leaderboard from `/api/ranked/leaderboard`.
  - Personal stats from `/api/ranked/me`.
- **AI Coach UI**:
  - Chat continues to use `/api/chat/message`; backend now uses the new AI Coach service.
- **State Cleanup**:
  - Remove or repurpose Zustand stores:
    - `accountsStore` → keep only for UI preferences (theme, accent) or delete.
    - `userStore` → keep for auth state (email, displayName) from `/api/auth/me`.
    - `sessionStore` → become a UI timer store (status, secondsRemaining).
    - `forestStore` → become a UI cache for forest data (optional).
    - `shopStore` → become UI cache for shop items.
    - `statsStore` → become UI cache for summary stats.
    - `chatStore` → keep for chat conversation (or move to API-driven).
- **Testing**:
  - Update unit tests to mock API calls.
  - Add end‑to‑end Cypress/Playwright tests for critical flows (login → start session → complete → check points and forest).
  - Visual regression testing for UI consistency.

**Outcome**: Frontend now relies on the backend for all progression‑critical data. The UI feels responsive due to optimistic updates and websocket events. The client can no longer spoof Points or Rank.

## Phase 3: Advanced Features & Polish (Sprints 10‑13)
**Goal**: Implement remaining TIMBERLOOP features, refine UX, and prepare for production.

### Activities
- **Monk Mode**:
  - Implement backend monk mode config storage (`/api/monk-mode/config`).
  - Add violation detection via page visibility heartbeat and optional companion extension.
  - Update session service to enforce monk mode pause rules (0 pauses allowed) and trigger failures on violations.
  - Frontend: UI to enable/disable monk mode, set blocked domains, view active status.
- **Achievements**:
  - Define achievement definitions (starter set: first session, 7‑day streak, 10 completed sessions, etc.).
  - Implement `achievementService` to listen to session/points/events and check criteria.
  - On unlock, emit `ACHIEVEMENT_UNLOCKED` → points service awards +5 Points → UI shows toast/badge.
  - UI: Achievements page shows unlocked/locked achievements with descriptions.
- **Streaks**:
  - Implement streak service that listens to `SESSION_COMPLETED` events and updates `currentStreak` (days with at least one completed session).
  - Expose via `/api/auth/me` or `/api/stats/summary`.
  - UI: Show streak counter on dashboard, fire celebration animation on milestones.
- **Learning Resources** (optional for V1):
  - If time permits, implement file upload with validation (type, size, virus scan) and basic metadata.
  - Link resources to goals/roadmap nodes.
  - UI: Resource library and attachment to goals/nodes.
- **Shop Enhancements**:
  - Add cosmetic categories (tree variants, forest cosmetics).
  - Show preview thumbnails.
  - Allow users to equip cosmetics (store preference in account).
- **Analytics & Stats**:
  - Expand `/api/stats/summary` with charts data (session heatmap, focus time trend).
  - UI: Statistics page with interactive charts (using Recharts or Victory).
- **Two‑Device Session** (optional):
  - Backend: store `participating_devices` array on session; enforce that all devices must send heartbeats.
  - Frontend: generate session code, display on screen, allow second device to join via code input.
  - If one device disconnects, session may continue (policy configurable) or fail after grace.
- **Performance Optimization**:
  - Bundle analysis: split code by route, lazy‑load heavy components (Forest3D, Shop).
  - Use React.lazy + Suspense.
  - Optimize images (WebP, srcset).
  - Implement service worker for caching static assets (PWA fallback).
- **Security Hardening**:
  - Conduct penetration test (internal or external) on staging.
  - Fix any findings (e.g., IDOR, CSRF if missed).
  - Add strict CSP nonce‑based if using inline scripts (move scripts to external files).
  - Ensure HTTP → HTTPS redirect in production.
  - Set up logging rotation and monitoring.
- **Internationalization** (optional):
  - Prepare UI strings for i18n (using react‑i18next).
  - Provide English default; framework ready for translations.
- **Documentation**:
  - Write user help docs, FAQ, and API reference (from deliverable 6).
  - Update contributor guide.

**Outcome**: Full TIMBERLOOP feature set per spec, polished, secure, and ready for production launch.

## Phase 4: Production Readiness & Launch (Sprint 14)
**Goal**: Final testing, performance validation, and release.

### Activities
- **Load Testing**:
  - Simulate 100 concurrent users (sessions, chats) using k6 or Artillery.
  - Verify response times < 2s for API endpoints, < 5s for forest load.
- **Security Audit**:
  - Run OWASP ZAP scan.
  - Review logs for leaks.
- **Backup & Disaster Recovery**:
  - Set up automated PostgreSQL backups (daily).
  - Test restore procedure.
- **Feature Flag Review**:
  - Enable all toggles for production; remove dead code.
- **Release**:
  - Tag version `v1.0.0`.
  - Deploy to production via CI/CD pipeline.
  - Announce launch, monitor metrics and error rates.
- **Post‑Launch Monitoring**:
  - Set up alerts for error rates > 1%, latency spikes, auth failures.
  - Conduct weekly retrospectives for first month.

## Risk Mitigation & Dependencies
- **Data Loss**: Migration scripts backed up; test on copy of production data.
- **Scope Creep**: Each phase has a defined outcome; new ideas go to backlog.
- **Technical Debt**: Allocate 20% of each sprint to refactor and pay down debt.
- **Team Knowledge**: Pair programming and knowledge sharing sessions.
- **Third‑Party Services**: If OmniRoute fails, fallback to retrieval‑only; note in UI.

## Success Criteria per Phase
- **Phase 0**: Green CI, no lint errors, basic security headers in place.
- **Phase 1**: All API endpoints backed by services; PostgreSQL passes migration validation; service unit tests >80% coverage.
- **Phase 2**: Frontend shows correct points, forest, ranked data from backend; websocket fallback works; no client‑side Points calculations.
- **Phase 3**: All TIMBERLOOP features (achievements, streaks, monk mode, shop) functional; UI polished; load test passes.
- **Phase 4**: Production stable for 1 week with <1% error rate; user feedback positive.

## Timeline Estimate (assuming 2‑week sprints)
| Phase | Duration | Calendar Time |
|-------|----------|---------------|
| 0     | 2 sprints | 1 month |
| 1     | 4 sprints | 2 months |
| 2     | 4 sprints | 2 months |
| 3     | 4 sprints | 2 months |
| 4     | 1 sprint  | 0.5 month |
| **Total** | **15 sprints** | **~7.5 months** |

*Parallel work* (e.g., UI design, content creation) can overlap with phases.

## Conclusion
This phased approach delivers a production‑ready TIMBERLOOP application that adheres to the specifications, resolves the current codebase’s shortcomings, and establishes a maintainable, secure, and extensible foundation for future growth.

---
*Follow this roadmap to evolve Focus Forge into the disciplined, effective TIMBERLOOP ecosystem.*