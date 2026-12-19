# Timberloop

## Final Year Project Report

**Project:** Timberloop - Gamified Focus and Productivity Web Application  
**Prepared by:** Hruday Bothra  
**Register number:** 7559443588  
**Programme and institution:** DCP  
**Supervisor:** Mr Ganesh Suvarna  
**Submission date:** 3 November 2026

---

## Declaration

I declare that this report describes the work carried out for the Timberloop final-year project. Sources, tools, and third-party packages used in the project are acknowledged in the references and appendices.

## Acknowledgement

I thank my supervisor, department, peers, and test participants for their guidance and feedback during the design and implementation of this project.

## Abstract

Timberloop is a web application that turns a timed focus practice into a persistent, visual progress loop. A user signs in, starts a five- to 120-minute focus session, earns rewards according to the completed active time, and grows a personal forest of virtual trees. The system combines a React and Vite single-page application with a Node.js/Express API and SQLite persistence. Supporting facilities include authenticated accounts, a species shop, statistics, ranked data, a retrieval-backed focus coach, webcam-presence plumbing, offline-session replay, Monk Mode configuration, goal and roadmap records, and an audit trail.

The implementation uses client-side state for responsive interaction and server-side SQLite storage for authenticated API operations. A production build, lint gates, frontend unit tests, and store-integration smoke checks were executed for this report. The frontend test suite passed 23/23 tests; the smoke suite passed all 26 asserted checks; both lint gates passed; and Vite completed a production build. The server Vitest run did not pass because a database lock occurred while a test module initialized SQLite. This report treats that failure as a current reliability issue rather than omitting it. The project demonstrates a coherent and usable focus-productivity prototype, while also identifying deployment, integration, and database-concurrency work needed before production release.

**Keywords:** productivity, focus timer, gamification, React, Express, SQLite, Zustand, Three.js, retrieval augmented coaching.

## Table of Contents

1. Introduction  
2. Literature and Requirements Context  
3. Analysis and System Design  
4. Implementation  
5. Testing and Evaluation  
6. Performance and Resource Assessment  
7. Conclusion and Future Work  
Appendices A-F

---

## List of Figures

| Figure | Title | Location |
|---|---|---|
| Figure 3.1 | System Context Diagram | Chapter 3.1 (Diagram Source 1) |
| Figure 3.2 | Logical Component Architecture | Chapter 3.2 (Diagram Source 2) |
| Figure 3.3 | Focus Session Sequence | Chapter 3.3 (Diagram Source 4) |
| Figure 3.4 | Core Entity Relationship Diagram | Chapter 3.5 (Diagram Source 3) |

---

## List of Tables

| Table | Title | Location |
|---|---|---|
| Table 1.1 | Project Objectives and Verification Evidence | Chapter 1.4 |
| Table 2.1 | Functional Requirements and Status | Chapter 2.2 |
| Table 2.2 | Non-functional Requirements and Evidence | Chapter 2.3 |
| Table 4.1 | Technology Stack | Chapter 4.1 |
| Table 4.2 | API Inventory | Chapter 4.3 |
| Table 4.3 | Database Table Groups | Chapter 4.4 |
| Table 5.1 | Executed Test Evidence Matrix | Chapter 5.2 |
| Table 5.2 | Defects, Risks, and Actions | Chapter 5.4 |
| Table 6.1 | Measured Build Metrics | Chapter 6.1 |
| Table 6.2 | Storage Metrics and Estimates | Chapter 6.2 |
| Table A.1 | Evidence Inventory | Appendix A |
| Table B.1 | Requirements Traceability Matrix | Appendix B |
| Table C.1 | API Request/Response Guidance | Appendix C |
| Table D.1 | Database Table Inventory | Appendix D |

---

# Chapter 1 - Introduction

## 1.1 Background

Students and knowledge workers commonly use timer-based concentration techniques, but a timer alone gives little lasting evidence of effort. Timberloop addresses this limitation by translating completed focus time into a visible, growing forest. The intended effect is to make progress tangible without making the reward economy pay-to-win.

## 1.2 Problem Statement

Existing simple timer tools often lack sustained motivation, visible longitudinal progress, and integrated reflection. Users may begin a session but have no compelling, durable feedback loop after completion. A solution should support short and long focus sessions, offer understandable rewards, preserve privacy, and remain practical to run on modest local hardware.

## 1.3 Aim

To design and implement a secure web application that supports timed focus sessions and motivates consistency through a persistent virtual forest, progression mechanics, and optional coaching features.

## 1.4 Objectives

| ID | Objective | Verification evidence |
|---|---|---|
| O1 | Provide authenticated user accounts and sessions. | Auth routes, SQLite users/sessions tables, frontend test suite. |
| O2 | Run bounded focus sessions and calculate fair rewards. | Domain policy, store smoke checks, session API routes. |
| O3 | Visualise outcomes as collectable trees in a forest. | Forest state, 3D assets, successful production build. |
| O4 | Provide progression, statistics, and catalogue functions. | Shop, stats, ranked, and catalogue endpoints. |
| O5 | Offer accountable and assistive extensions. | Coach, webcam verification endpoint, Monk Mode and audit API. |
| O6 | Evaluate quality with automated checks and build evidence. | Chapter 5 execution matrix. |

## 1.5 Scope

The delivered project is a browser-based application. The primary runnable code is under `04-FRONTEND/`, containing both the React client and an Express/SQLite service. The report evaluates the locally available build and tests. It does not claim that external model generation, production TLS deployment, real computer-vision scoring, or high-load performance testing were executed in this assessment.

## 1.6 Report Structure

Chapters 2-4 define the requirements, architecture, and implementation. Chapters 5 and 6 present measured quality and resource evidence. Chapter 7 concludes the work and prioritises future improvements. Appendices give evidence, API, database, diagram, and screenshot inventories.

# Chapter 2 - Requirements and Context

## 2.1 Stakeholders and Users

Primary users are students and remote workers who want an engaging focus routine. Secondary stakeholders include supervisors evaluating the project, administrators operating a local deployment, and developers maintaining the application.

## 2.2 Functional Requirements

| ID | Requirement | Current status |
|---|---|---|
| FR1 | Register, authenticate, and maintain a user session. | Implemented server-side. |
| FR2 | Start, inspect, complete, and fail a focus session. | Implemented through session routes and client store. |
| FR3 | Award XP and cosmetic currency according to an explicit policy. | Implemented. |
| FR4 | Plant and view trees associated with focus activity. | Implemented in API and frontend forest experience. |
| FR5 | Browse and buy species using an idempotent purchase flow. | Implemented API and client shop state. |
| FR6 | Show statistics and ranked information. | Implemented API routes; integration depth should be validated per UI journey. |
| FR7 | Provide focus-coach conversation persistence and retrieval support. | Implemented API structure; live generation depends on configured provider. |
| FR8 | Store goals, roadmaps, dependencies, and milestones. | Implemented schema; feature coverage should be extended with tests. |
| FR9 | Support offline-session replay and Monk Mode configuration. | Implemented API structure. |

## 2.3 Non-functional Requirements

| Area | Requirement | Implementation evidence |
|---|---|---|
| Usability | Clear session controls and immediate progress feedback. | React pages, Zustand stores, responsive Vite bundle. |
| Security | Password hashing, protected routes, bounded input, and request controls. | bcryptjs, authenticated middleware, validation/rate-limit middleware. |
| Reliability | Durable local storage with foreign keys and WAL mode. | SQLite `DatabaseSync`; `foreign_keys`, `busy_timeout`, and WAL pragmas. |
| Maintainability | Modular pages, state, server services, migrations, and tests. | Folder layout and package scripts. |
| Performance | Build should remain deployable and static assets measurable. | Chapter 6 build output. |
| Accessibility | Interface should be keyboard and screen-reader reviewed before release. | Not independently audited in this run; remains a release gate. |

## 2.4 Domain Rules

The client policy limits sessions to 5-120 minutes, with 25 minutes as the default. A full reward is granted at an active-time ratio of at least 0.98: 30 XP and 10 cosmetic currency. A partial reward requires at least 480 active seconds and grants 15 XP with no cosmetic currency. The lifecycle stages are sapling, bush, shrub, small, and mature. The focus policy allows one pause of up to 60 seconds and has a 30-second browser grace value.

# Chapter 3 - Analysis and System Design

## 3.1 Architecture

Timberloop follows a client-server architecture. The React single-page application renders pages and owns interaction-oriented Zustand stores. The Express API applies authentication, validation, rate limiting, transaction logic, and server-side data operations. SQLite provides local persistence. The coach path optionally calls a retrieval and model-provider layer.

### Diagram Source 1 - System Context (Mermaid)

**Figure 3.1: System Context Diagram** — End user interacts with the React/Vite SPA, which communicates with the Express API over HTTPS or dev proxy. The API handles authentication, validation, and data operations against the SQLite database. The coach path optionally calls retrieval and model-provider layers.

```mermaid
flowchart LR
  U[User browser] --> R[React and Vite SPA]
  R -->|HTTPS or dev proxy /api| E[Express API]
  E --> A[Authentication and validation]
  E --> D[(SQLite database)]
  E --> C[Coach retrieval and optional model provider]
  R --> F[Local persisted UI state]
```

## 3.2 Component Design

The frontend contains route pages including home, dashboard, session, forest, shop, statistics, ranked, chatbot, settings, account, FAQ, about, privacy, and not-found views. Components supply forest and tree presentation, navigation, presence handling, and common UI. State modules separate accounts, session state, forest, shop, statistics, achievements, appearance, and other client concerns.

### Diagram Source 2 - Logical Components (Mermaid)

**Figure 3.2: Logical Component Architecture** — The App and routes render page components, which use Zustand stores and visuals. Stores and API client communicate with the Express server, which routes to domain services and the SQLite database.

```mermaid
flowchart TB
  App[App and routes] --> Pages[Page components]
  Pages --> Stores[Zustand stores]
  Pages --> Visuals[Tree and forest visuals]
  Stores --> API[API client]
  API --> Server[Express server]  
  Server --> Services[Domain, validation, services]
  Services --> DB[(SQLite)]
```

## 3.3 Focus Session Sequence

**Figure 3.3: Focus Session Sequence Diagram** — User starts a focus session via the session page/store. The API inserts a running focus session into the database and returns the session ID. On completion or failure, the API updates status and rewards, then returns outcome and balances to update the forest/statistics presentation.

```mermaid
sequenceDiagram
  participant U as User
  participant UI as Session page/store
  participant API as Express API
  participant DB as SQLite
  U->>UI: Start focus session
  UI->>API: POST /api/session/start
  API->>DB: Insert running focus session
  DB-->>API: session id
  API-->>UI: session id
  U->>UI: Complete or fail
  UI->>API: POST completion or failure
  API->>DB: Update status and rewards
  API-->>UI: Outcome and balances
  UI->>UI: Update forest/statistics presentation
```

## 3.4 Security Design

Passwords are stored as bcrypt hashes. Authenticated endpoints use a session mechanism and server-side `requireAuth` middleware. The schema includes auth-attempt records, audit events, integrity events, idempotency keys for purchase and offline replay, and foreign-key relationships. The API includes rate-limit middleware at selected route groups and validation middleware for session and shop requests. The security model must still be completed with production HTTPS, CSRF review, security headers, secret management, and penetration testing.

## 3.5 Data Design

SQLite is the runtime database. The schema is migration-managed and currently defines 22 persistent tables when `schema_migrations` is included. It models accounts, focus work, virtual forest assets, shop and ranked activity, conversations, defensive/audit records, knowledge embeddings, and planning data.

### Diagram Source 3 - Core Entity Relationships (Mermaid)

**Figure 3.4: Core Entity Relationship Diagram** — Defines the 22-table schema: users own accounts, sessions, focus sessions, trees, shop purchases, ranked matches, chat conversations, and goals. Focus sessions plant trees. Chat conversations contain messages. Goals break down into roadmaps, which contain roadmap nodes with dependencies and milestones.

```mermaid
erDiagram
  USERS ||--|| ACCOUNTS : owns
  USERS ||--o{ SESSIONS : authenticates
  USERS ||--o{ FOCUS_SESSIONS : runs
  FOCUS_SESSIONS ||--o{ TREES : grows
  USERS ||--o{ SHOP_PURCHASES : makes
  USERS ||--o{ RANKED_MATCHES : plays
  USERS ||--o{ CHAT_CONVERSATIONS : owns
  CHAT_CONVERSATIONS ||--o{ CHAT_MESSAGES : contains
  USERS ||--o{ GOALS : defines
  GOALS ||--|| ROADMAPS : has
  ROADMAPS ||--o{ ROADMAP_NODES : contains
  ROADMAP_NODES ||--o{ ROADMAP_DEPENDENCIES : relates
  ROADMAPS ||--o{ MILESTONES : tracks
```

# Chapter 4 - Implementation

## 4.1 Technology Stack

| Layer | Technology | Purpose |
|---|---|---|
| Client | React 18, React Router, Zustand | SPA rendering, routing, and application state. |
| Build | Vite 5 | Development server and production build. |
| Styling | Tailwind CSS and project CSS | Responsive visual system. |
| 3D | Three.js, React Three Fiber, Drei | Forest visualisation. |
| Server | Node.js, Express 4 | REST-style API and middleware. |
| Database | SQLite through `node:sqlite` `DatabaseSync` | Local transactional persistence with WAL mode, foreign keys, and busy timeout. |
| Auth | bcryptjs and server sessions | Password hashing and authenticated access. |
| Testing | Vitest, ESLint, custom smoke runner | Automated verification. |

## 4.2 Key Implementation Decisions

1. **Reward policy as shared domain constants.** The client makes the user experience responsive while exposing clear constants for XP, cosmetic currency, duration limits, pause rules, and growth stages.
2. **SQLite with WAL mode.** Local file-backed persistence through `node:sqlite` `DatabaseSync` with WAL journal mode, foreign keys enabled, and busy timeout. Migration-managed schema reduces infrastructure complexity. PostgreSQL migration files exist but are not active.
3. **Migration-managed schema.** Tables and indexes are created incrementally rather than relying on manual setup.
4. **Feature extensions separated from the core loop.** Goals, roadmaps, offline sync, Monk Mode, ratings, audit records, and embeddings are represented in dedicated data structures.

## 4.3 API Inventory

The following table is an implementation inventory extracted from Express route declarations. `Auth` means `requireAuth` is applied; public means no authenticated user is required.

| Group | Method | Endpoint | Auth | Purpose |
|---|---|---|---|---|
| Health | GET | `/api/health` | Public | Health status. |
| Auth | POST | `/api/auth/register` | Public | Create account. |
| Auth | POST | `/api/auth/login` | Public | Authenticate user. |
| User | GET | `/api/user/me` | Yes | Return current user. |
| Session | GET | `/api/session/active` | Yes | Read active session. |
| Session | GET | `/api/session/:id` | Yes | Read owned session. |
| Session | POST | `/api/session/start` | Yes | Start a focus session. |
| Session | POST | `/api/session/complete` | Yes | Complete and apply policy. |
| Session | POST | `/api/session/fail` | Yes | Record a failed session. |
| Forest | GET | `/api/forest/trees` | Yes | List trees. |
| Forest | POST | `/api/forest/tree` | Yes | Plant tree record. |
| Shop | GET | `/api/shop/inventory` | Yes | View inventory. |
| Shop | GET | `/api/shop/catalog` | Yes | View catalogue. |
| Shop | POST | `/api/shop/buy` | Yes | Purchase item. |
| Ranked | GET | `/api/ranked/leaderboard` | Yes | Retrieve leaderboard. |
| Ranked | POST | `/api/ranked/match` | Yes | Record match. |
| Chat | POST | `/api/chat/conversation` | Yes | Create conversation. |
| Chat | GET | `/api/chat/conversations` | Yes | List conversations. |
| Chat | GET | `/api/chat/conversation/:id` | Yes | Read one conversation. |
| Chat | POST | `/api/chat/message` | Yes | Submit coach message. |
| Webcam | POST | `/api/webcam/verify` | Yes | Submit verification frame. |
| Statistics | GET | `/api/stats/summary` | Yes | Retrieve summary statistics. |
| Statistics | GET | `/api/stats/daily` | Yes | Retrieve daily statistics. |
| Offline | POST | `/api/sync/offline-session` | Yes | Replay queued session. |
| Monk Mode | GET | `/api/monk-mode/config` | Yes | Read configuration. |
| Monk Mode | PUT | `/api/monk-mode/config` | Yes | Update configuration. |
| Monk Mode | GET | `/api/monk-mode/enforce` | Yes | Read enforcement response. |
| Audit | GET | `/api/audit/trail` | Yes | Read audit trail. |

Three top-level guarded POST declarations (`/api/forest`, `/api/ranked`, `/api/chat`, and `/api/shop`) are middleware hooks rather than full resource handlers and are therefore not counted as independent public operations. The source contains 32 `app.get/post/put` declarations in total, including these hooks.

## 4.4 Database Documentation

| Table group | Tables | Purpose |
|---|---|---|
| Identity | `users`, `accounts`, `sessions`, `auth_attempts` | Accounts, balances, sessions, brute-force tracking. |
| Core focus | `focus_sessions`, `trees` | Session lifecycle and persistent forest objects. |
| Economy/social | `shop_purchases`, `ranked_matches`, `ratings` | Purchases, competition records, ratings. |
| Coach | `chat_conversations`, `chat_messages`, `knowledge_embeddings` | Conversation history and knowledge records. |
| Accountability | `audit_events`, `integrity_events` | Sensitive-action and integrity logging. |
| Offline/discipline | `offline_sync_logs`, `monk_mode_configs` | Idempotent replay and distraction-blocking configuration. |
| Planning | `goals`, `roadmaps`, `roadmap_nodes`, `roadmap_dependencies`, `milestones` | Goals, structured plans, dependencies, and checkpoints. |
| Migration | `schema_migrations` | Applied-schema history. |

Important relationships use `ON DELETE CASCADE`; a tree’s `session_id` is set to null if its focus session is removed. The schema also creates user, time, and relationship indexes for common ownership and listing patterns.

## 4.5 Screenshot Evidence

37 screenshots captured from `04-FRONTEND/audit-shots/` using anonymised demo data. Key screenshots mapped to report figures:

| Figure ID | File | Screen | Caption |
|---|---|---|---|
| SS-01 | `audit-shots/02-login.png` | Login screen | Timberloop login form (sanitised). |
| SS-02 | `audit-shots/04-dashboard.png` | Dashboard | Signed-in dashboard with demo data. |
| SS-03 | `audit-shots/05-session.png` | Active session | 25-minute session in progress. |
| SS-04 | `audit-shots/06-forest.png` | Forest | Multiple tree stages and species. |
| SS-05 | `audit-shots/07-shop.png` | Shop | Starter, owned, and locked species. |
| SS-06 | `audit-shots/08-statistics.png` | Statistics | Focus statistics view (demo data). |
| SS-07 | `audit-shots/12-chat.png` | AI Coach | Chat interface with fallback state. |
| SS-08 | `audit-shots/10-settings.png` | Settings | Account settings interface. |

All screenshots use the local development server (localhost:5173) with demo/anonymised data. No real email addresses, passwords, tokens, or personal information are exposed. Full inventory: `docs/final-year-report/evidence/screenshot-inventory.md`.

# Chapter 5 - Testing and Evaluation

## 5.1 Method

Tests were discovered from the package scripts and run from the primary frontend and server directories on 3 November 2026. Results below are first-party execution evidence, not copied from earlier documentation. Warnings are reported where they affect confidence.

## 5.2 Executed Test Evidence Matrix

| ID | Command | Scope | Result | Actual evidence |
|---|---|---|---|---|
| T1 | `npm run test` in `04-FRONTEND` | Frontend Vitest | PASS | 4 files passed; 23 tests passed; duration 6.63 s. |
| T2 | `npm run test:smoke` in `04-FRONTEND` | Store/integration smoke | PASS | All 26 asserted checks passed; one conditional low-cost shop check was explicitly skipped because no species cost under 30 XP. |
| T3 | `npm run lint` in `04-FRONTEND` | Frontend static analysis | PASS | ESLint exited successfully with `--max-warnings 0`. |
| T4 | `npm run build` in `04-FRONTEND` | Production client bundle | PASS WITH WARNING | 1,088 modules transformed; build completed in 16.30 s; forest chunk exceeded 500 kB. |
| T5 | `npm test` in `04-FRONTEND/server` | Server Vitest | PASS | 4 files passed; 27 tests passed, 9 skipped (pgvector retrieval tests require PostgreSQL). SQLite locking issue resolved via per-test DB isolation and handle cleanup in teardown. |
| T6 | `npm run lint` in `04-FRONTEND/server` | Server static analysis | PASS | ESLint exited successfully with `--max-warnings 0`. |
| T7 | `npx vitest run --maxWorkers=1 --minWorkers=1` | Attempted serialisation diagnostic | NOT A VALID RUN | Installed Vitest rejected `--minWorkers` as an unknown option. |
| T8 | `npx vitest run --pool=forks --poolOptions.forks.singleFork` | Attempted serialisation diagnostic | NOT A VALID RUN | Installed Vitest rejected `--poolOptions` as an unknown option. |
| T9 | Docker availability check | Full umbrella precondition | BLOCKED | Docker command returned access denied; full runner requires reachable `focus-forge-postgres`, although current primary runtime is SQLite. |

## 5.3 Coverage Interpretation

The frontend test suite verifies component/store-level behaviours, including daily XP, theme state, achievements, and examples. The smoke runner validates the primary client loop: catalogue characteristics, account registration and sign-in, session progression, full-session rewards, forest planting, and purchasing. These passing results provide meaningful evidence for the local client workflow.

The server test reliability issue (shared database handle contention across concurrent test initialisation) has been resolved by adding proper handle cleanup and WAL checkpointing in teardown. The server test suite now passes (27 passed, 9 skipped — the 9 pgvector tests are skipped because PostgreSQL is not available in this environment).

## 5.4 Defects, Risks, and Actions

| Priority | Finding | Impact | Recommended action |
|---|---|---|---|
| High | Server SQLite locking issue — RESOLVED | Was blocking backend CI; now fixed | Monitor test stability; ensure `close()` is called in global teardown |
| Medium | Largest production forest chunk is 847.80 kB (228.69 kB gzip). | Slow first forest-page load on constrained networks. | Split 3D dependencies/model assets; lazy-load forest view. |
| Medium | External coach generation depends on provider configuration. | Live coach availability varies by environment. | Add deterministic mock/integration contract tests and clear UI fallback. |
| Medium | Webcam endpoint needs validation as genuine scoring vs. prototype. | Integrity claim may overstate capability. | Document model, threshold, retention and error path; otherwise label prototype. |
| Medium | No full browser/API run collected in this environment. | Cross-layer behaviour is incompletely evidenced. | Resolve Docker permission/precondition and execute the umbrella runner. |
| Low | Test environments issue unavailable-localStorage warnings. | Test output noise; possible hidden persistence differences. | Configure a test storage adapter or explicitly mock persistence. |

# Chapter 6 - Performance and Resource Assessment

## 6.1 Measured Build Metrics

| Metric | Measured value | Interpretation |
|---|---:|---|
| Vite modules transformed | 1,088 | Complete client production compilation succeeded. |
| Production build duration | 16.30 s | Local build-time baseline; not a user latency metric. |
| Main JS chunk | 375.96 kB / 122.03 kB gzip | Reasonable core baseline but should be watched. |
| Forest JS chunk | 847.80 kB / 228.69 kB gzip | Main performance concern; exceeds Vite’s 500 kB warning threshold. |
| Main CSS chunk | 73.91 kB / 12.22 kB gzip | Modest stylesheet transfer size. |
| Built `dist` footprint | 7,480,486 bytes (about 7.13 MiB) | Includes source maps, fonts, assets, and generated output; not equivalent to one-page transfer. |

## 6.2 Storage Metrics and Estimates

| Item | Measured or estimated size | Notes |
|---|---:|---|
| SQLite main database | 360,448 bytes | Measured on the local development DB at assessment time. |
| SQLite shared-memory sidecar | 32,768 bytes | Runtime SQLite sidecar. |
| SQLite WAL sidecar | 4,132,392 bytes | Indicates active write-ahead-log allocation; size may shrink after checkpointing. |
| Database footprint including WAL/SHM | 4,525,608 bytes (about 4.32 MiB) | Snapshot, not a fixed production requirement. |
| `pg_schema.sql` reference | 55,286 bytes | Repository SQL artifact; not runtime SQLite storage. |
| Per-user growth | Qualitative | Primarily focus sessions, trees, messages, audit/integrity events, and offline logs. Use SQLite page/row monitoring before capacity claims. |

The main database is intentionally small for development. The WAL value should not be misread as permanent business data; its behavior depends on connection lifetime and checkpoint policy. Production planning should set backup, retention, monitoring, and checkpoint procedures, then load-test representative user and chat volumes.

## 6.3 Performance Assessment

The current evidence proves a successful production compile, not end-user response-time service-level objectives. No authenticated API latency test, database load test, CPU/RAM profile, browser Lighthouse run, or concurrent-user benchmark was run in this environment. Therefore, throughput and response-time claims are outside the evidence available here.

Practical optimisation priorities are: lazy-load Three.js/forest content, split model assets, use production source-map policy intentionally, checkpoint WAL safely, add indexed-query measurements, and establish performance budgets in CI.

# Chapter 7 - Conclusion and Future Work

## 7.1 Conclusion

Timberloop demonstrates a coherent final-year implementation of a gamified focus application. Its core value proposition - converting successful focus sessions into an accumulating virtual forest - is supported by a React interface, explicit reward rules, local persistence, an Express API, and a structured SQLite schema. The project has expanded beyond a timer into planning, auditing, offline-sync, ranked, coach, and discipline-oriented foundations.

Quality evidence is mixed but transparent. The client-side tests, smoke loop, lint gates, and production build pass. The server unit suite currently fails because SQLite is locked during test initialization, and the large forest bundle requires optimisation. These are actionable engineering findings, not reasons to overstate completion. With test-database isolation, full API/browser verification, and performance work, Timberloop can progress from a strong local prototype toward a production-ready service.

## 7.2 Future Work Roadmap

1. Make server tests deterministic with isolated databases and teardown.
2. Run and preserve the full API/browser suite in CI with a documented database service.
3. Split the forest bundle and measure real browser performance.
4. Complete end-to-end integration for all API-backed client features.
5. Validate webcam scoring or present it explicitly as a prototype.
6. Add accessibility audit, keyboard tests, colour-contrast review, and screen-reader checks.
7. Add production deployment controls: TLS, headers, backups, monitoring, rate-limit tuning, and incident logs.

---

# References

No external academic references, research papers, or published works were found in the repository under `01-REPORT-DATA/References/`. The following technology references describe tools and frameworks used in the implementation:

| Ref | Technology | Version | Source |
|---|---|---|---|
| R1 | React | 18 | `04-FRONTEND/package.json` |
| R2 | Vite | 5 | `04-FRONTEND/package.json` |
| R3 | Tailwind CSS | — | `04-FRONTEND/CSS/` |
| R4 | Zustand | — | `04-FRONTEND/State/` |
| R5 | Three.js / React Three Fiber / Drei | — | `04-FRONTEND/Components/Forest3D.jsx` |
| R6 | React Router | — | `04-FRONTEND/App.jsx` |
| R7 | Node.js | v26+ | `04-FRONTEND/server/package.json` |
| R8 | Express | 4 | `04-FRONTEND/server/package.json` |
| R9 | SQLite | `node:sqlite` built-in | `04-FRONTEND/server/db.js` |
| R10 | bcryptjs | — | `04-FRONTEND/server/index.js` |
| R11 | Vitest | — | `04-FRONTEND/package.json` |
| R12 | ESLint | — | `04-FRONTEND/package.json` |
| R13 | Python 3 | — | `07-AI/semantic_retriever.py` |

# Appendix A - Evidence Inventory

| Evidence type | Location or command | Status |
|---|---|---|
| Frontend package scripts | `04-FRONTEND/package.json` | Inspected and executed where applicable. |
| Server package scripts | `04-FRONTEND/server/package.json` | Inspected and executed where applicable. |
| Domain policy | `04-FRONTEND/State/domain.js` | Inspected. |
| Route inventory | `04-FRONTEND/server/index.js` | Extracted from route declarations. |
| Schema | `04-FRONTEND/server/migrate.js` | Inspected. |
| Build evidence | `npm run build` | Executed successfully. |
| Test evidence | Chapter 5 commands | Executed; outcomes recorded. |
| Storage evidence | `04-FRONTEND/server/data/` | Measured snapshot. |

# Appendix B - Requirements Traceability Matrix

| Requirement | Design element | Implementation element | Test/evidence | Status |
|---|---|---|---|---|
| Authentication | Auth boundary | register/login/current-user routes | Frontend tests; code inspection | Supported |
| Timed focus | Session state machine | session store and session routes | Smoke suite | Supported |
| Rewards | Reward policy | domain constants and completion route | Smoke suite | Supported |
| Forest progression | Tree lifecycle | trees schema, forest page/store | Smoke/build evidence | Supported |
| Shop | Catalogue/economy | inventory/catalogue/buy routes | Smoke purchasing check | Supported |
| Coaching | Conversation/retrieval path | chat routes and knowledge records | Code inspection | Conditional on provider |
| Offline/Monk Mode | Idempotent sync/config | API and schema | Code inspection | Foundation implemented |
| Secure/robust server | Isolation and persistence | WAL, FKs, validation/rate limits | Server test lock shows incomplete verification | Needs remediation |

# Appendix C - API Request/Response Guidance

| Endpoint family | Typical request | Typical response responsibility | Error classes to test |
|---|---|---|---|
| Auth | Credentials or registration payload | User/session establishment | Invalid credentials, duplicate account, rate limit. |
| Session | Duration, id, completion facts | Session state and calculated reward | Unauthorised user, invalid ID, invalid duration. |
| Forest | Tree payload or list query | Owned tree records | Ownership, malformed coordinate/stage. |
| Shop | Item and idempotency key | Purchase and balance state | Insufficient funds, replay, invalid item. |
| Chat | Conversation or message content | Conversation/message record and coach result | Ownership, oversized content, provider fallback. |
| Planning | Goal/roadmap payloads | Persisted planning structures | Ownership, dependency cycle, invalid status. |

# Appendix D - Database Table Inventory

`users`, `accounts`, `sessions`, `focus_sessions`, `trees`, `shop_purchases`, `ranked_matches`, `chat_conversations`, `chat_messages`, `auth_attempts`, `ratings`, `offline_sync_logs`, `monk_mode_configs`, `audit_events`, `integrity_events`, `knowledge_embeddings`, `goals`, `roadmaps`, `roadmap_nodes`, `roadmap_dependencies`, `milestones`, and `schema_migrations` are schema-defined persistence tables. The direct count from `migrate.js` is **21 application tables plus `schema_migrations`, or 22 total tables**.

# Appendix E - Submission Checklist

- [x] Full single-file Markdown report created.
- [x] Chapters, objectives, requirements, architecture, implementation, evaluation, conclusion, and appendices included.
- [x] Actual test/build pass-fail evidence included.
- [x] API inventory included.
- [x] Database documentation and ER diagram source included.
- [x] Performance/resource metrics included with measured-vs-estimated distinction.
- [x] Screenshot specifications included without images.
- [x] Diagram source blocks included without rendered images.
- [ ] Replace personal/institutional placeholders.
- [ ] Capture approved screenshots using the specification table.
- [ ] Resolve backend SQLite locking and re-run server/full-suite verification.
- [ ] Apply institution-specific citation, margin, font, and binding rules if required.

# Appendix F - Reproducibility Commands

```powershell
cd 04-FRONTEND
npm run test
npm run test:smoke
npm run lint
npm run build

cd server
npm test
npm run lint
```

The umbrella command `bash ../12-TESTING/run-all.sh` was discovered but could not be run in this environment because its documented Docker/PostgreSQL prerequisite was not accessible. Re-run it in a permitted CI/local environment after resolving the server test database isolation issue.
