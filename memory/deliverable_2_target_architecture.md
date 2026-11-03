# Deliverable 2: Target Architecture

## Overview
The target architecture for TIMBERLOOP implements a disciplined, server‑authoritative system that aligns with the product philosophy: "Fewer features, higher effectiveness." It replaces the current hybrid/client‑authoritative model with a clear separation of concerns, domain‑driven services, and an event‑based backend while preserving the working frontend UI and 3D forest visualization.

## High‑Level Structure
```
Browser (React SPA, port 5173)
       │  /api (same-origin via Vite proxy)
       ▼
Express Server (port 3000) ── PostgreSQL (connection pool)
       │
       ├─ Auth Service (registration, login, session management)
       ├─ Domain Services (Session, Points, Forest, Achievements, Ranked, Goals, Roadmap, AI Coach)
       ├─ Event Publisher (emits domain events to message broker)
       └─ API Controller Layer (REST endpoints, validation, auth middleware)
```
- **Frontend**: React/Vite/Tailwind/Zustand (unchanged for UI/logic, but Zustand now only holds UI/transient state; no longer source of truth for Points, Rank, achievements, forest).
- **Backend**: Node.js/Express/PostgreSQL with layered architecture:
  - **API Controllers**: Validate input, enforce auth, delegate to domain services.
  - **Domain Services**: Encapsulate business logic (session completion → Points calculation → event emission).
  - **Event System**: Publishes structured events (e.g., `SESSION_COMPLETED`) to a lightweight in‑memory broker (or Redis for horizontal scaling); services subscribe to update their projections.
  - **Data Access**: Repository pattern with parameterized queries; all mutations flow through services.
  - **Security Middleware**: Auth validation, CSRF protection, rate limiting, input validation, security headers.
- **Eventual Consistency**: Read models (leaderboard, forest view, achievement progress) are projections updated asynchronously from the event log; UI reflects latest known state with optimistic updates where appropriate.
- **AI Coach**: Isolated service that receives structured context (goals, roadmap, recent sessions) and returns suggestions; never mutates authoritative data directly.

## Core Architectural Decisions
1. **Server Authority**: All progression‑critical data (Points, Rank, achievements, forest unlocks, session outcomes) is calculated and stored exclusively by the backend. The frontend submits intents (e.g., "attempt to complete session with X active seconds") and receives authoritative results.
2. **Event‑Driven Core**: Domain services emit events upon state changes; other services and read‑model projectors react to these events. This prevents duplicated business logic across components.
3. **Clear Boundaries**:
   - **Session Service**: Owns session lifecycle, validates constraints, computes Points, emits `SESSION_COMPLETED`/`SESSION_FAILED`.
   - **Points Service**: Listens to session events, applies daily caps, updates account balance, emits `POINTS_AWARDED`/`POINTS_REVERSED`.
   - **Achievement Service**: Listens to session/points/forest events, checks criteria, unlocks achievements, emits `ACHIEVEMENT_UNLOCKED` (+5 Points via Points Service).
   - **Forest Service**: Listens to session events, determines tree species/stage based on unlocked cosmetics and effort, persists tree record, emits `FOREST_UPDATED`.
   - **Ranked Service**: Listens to session outcomes, updates win/loss/draw totals, recomputes leaderboard (or uses materialized view), emits `RANKED_RESULT_RECORDED`.
   - **Goals/Roadmap Service**: Manages goal creation, roadmap generation (AI‑assisted but user‑approved), milestone tracking.
   - **AI Coach Service**: Receives requests with contextual data, calls LLM with retrieval‑augmented generation, returns non‑binding suggestions.
4. **Data Model**: PostgreSQL replaces SQLite; uses proper types (UUID, TIMESTAMPTZ, ENUM where beneficial), indexing, and constraints. All tables include `created_at`/`updated_at` and soft‑delete flags where appropriate.
5. **Security by Design**:
   - Auth via `express-session` + `connect-pg-simple` or JWT with short‑lived access tokens + refresh token rotation.
   - CSRF tokens on mutating endpoints (SameSite cookies + double‑submit cookie or header).
   - Security headers: CSP (nonce‑based), HSTS, X‑Frame‑Options: DENY, X‑Content‑Type‑Options, Referrer‑Policy.
   - Input validation via schema library (e.g., `zod` or `joi`) on all routes.
   - Rate limiting per‑endpoint and per‑IP (using `express-rate-limit` or Redis‑backed for cluster).
   - Password hashing: Argon2id (or bcrypt) with configurable work factor.
   - Dependency scanning (`npm audit`, `snyk`) integrated in CI.
   - Secrets management: `.env` for development; production uses Vault/AWS Secrets Manager.
6. **Responsiveness**: Frontend continues to use Tailwind with intentional breakpoints (mobile, tablet, laptop, desktop). Components avoid fixed widths; touch targets ≥48px; critical actions confirm on mobile.
7. **Observability**: Structured logging (request ID, user ID, event type), error tracking (Sentry/SIMILAR), health endpoints, Prometheus metrics for latency/error rates.

## Migration Path from Current State
- **Phase 0 (Audit)**: Complete (this document).
- **Phase 1 (Backend Foundation)**:
  - Replace SQLite with PostgreSQL; run migrations.
  - Implement Auth Service (registration, login, session) with server‑side validation.
  - Create Session Service with authoritative completion logic (replacing `sessionStore.js` client‑side tick).
  - Migrate existing tables to PostgreSQL schema; preserve user data via one‑time migration script.
- **Phase 2 (Domain Services)**:
  - Extract Points, Forest, Achievement, Ranked services from current backend logic.
  - Introduce event publisher/subscriber (e.g., `events.js` with `emit`/`on`).
  - Rewrite API controllers to delegate to services.
  - Frontend begins calling backend for session start/complete/fail; retains local UI state for timers/optimistic updates.
- **Phase 3 (UI/Feature Alignment)**:
  - Remove XP system; replace with Points (focus minutes / 10).
  - Implement achievement unlocks (+5 Points) via Achievement Service.
  - Adjust Shop to use cosmetic currency (separate from Points) for tree variants.
  - Implement Goals/Roadmap CRUD and AI‑assisted generation (user‑approved).
  - Refine Forest to use data‑driven species unlock curve and visual growth stages.
  - Add Monk Mode enforcement via backend‑stored config and frontend visibility/page‑visibility API.
- **Phase 4 (Observability & Polish)**:
  - Add comprehensive test suite (unit, integration, contract).
  - Implement audit trails for sensitive actions (already partially present).
  - Add security headers, CSP, rate limiting to all routes.
  - Performance test and optimize critical paths (session completion, leaderboard query).
  - Document API contracts and event schemas.

## Constraints & Non‑Goals
- **No XP**: Points are strictly focus minutes / 10 (floor or round? Spec says "valid completed focus minutes / 10" with examples: 10→1, 30→3, 60→6, 120→12 → floor division).
- **No Virtual Economy**: Shop sells only cosmetic variants; no resource generation, trading, or simulated jobs.
- **No Surveillance**: Monk Mode uses page visibility and optional device pairing; no webcam/AI monitoring for "genuine study" detection.
- **No AI Authority**: AI Coach suggests; user must approve roadmap changes; AI never silently alters goals, Points, or Rank.
- **No Microservices Prematurely**: Single deployable Express/PostgreSQL app; scaling via read replicas or event broker if needed.
- **No Over‑Engineering**: Avoid Kubernetes, service mesh, or event streaming platforms unless horizontally scaled deployment proves necessary.

## Acceptance Criteria for Target Architecture
1. All progression‑critical actions (session completion, achievement unlock, Points award) require a round‑trip to the backend and cannot be spoofed by modifying frontend state.
2. Frontend Zustand stores contain only UI/transient state (e.g., open dialogs, form inputs, timer display); no Points, Rank, achievement flags, or forest trees.
3. Backend returns consistent, auditable results for identical inputs (e.g., completing a 10‑minute session always awards 1 Point unless daily cap applies).
4. Event log can be replayed to rebuild read‑models (leaderboard, forest, achievement progress).
5. Security headers and CSRF tokens present on all mutating endpoints; password hashing meets modern standards.
6. Responsive layout passes manual checks on mobile/tablet/desktop viewports; touch targets are accessible.
7. AI Coach responses are grounded in provided context and do not include fabricated claims about efficacy or mental state.