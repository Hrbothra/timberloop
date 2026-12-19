# Timberloop — Software Engineering Practical Viva Notes

**Project:** Timberloop (Gamified Focus and Productivity Web Application)  
**Course:** Software Engineering Practical — SE_MANUAL_2025  
**Purpose:** Likely viva questions and concise answers based on the actual project  
**Deliverable:** `14-DOCUMENTATION/Software-Engineering/Timberloop_SE_Practical_Viva_Notes.md`

---

## Practical 1 — Requirement Analysis

### Q1. What is Timberloop and what problem does it solve?

**A:** Timberloop is a gamified focus and productivity web application. It solves the problem that simple timer tools lack sustained motivation and visible longitudinal progress. Users run timed focus sessions (5–120 minutes), and completed focus time is converted into a persistent, visual forest. Each completed session plants a tree whose maturity reflects session performance, and sustained focus earns XP that unlocks new tree species. This makes abstract focus time tangible, rewarding, and visible.

### Q2. Who are the intended users and actors of Timberloop?

**A:** The primary actor is the Student / Knowledge Worker who registers, authenticates, runs focus sessions, manages their forest, shop, statistics, and goals. Secondary actors include the System (Backend API server) that persists data and enforces business rules, and an optional AI Model Provider (OmniRoute/OpenAI-compatible) for live coaching generation.

### Q3. What are the key functional requirements (FR-01 to FR-10)?

**A:**
- FR-01: Register, authenticate, and maintain user sessions
- FR-02: Start, inspect, complete, and fail focus sessions
- FR-03: Award XP and cosmetic currency according to explicit reward policy
- FR-04: Plant and view trees associated with focus activity
- FR-05: Browse and buy species using idempotent purchase flow
- FR-06: Show statistics and ranked information
- FR-07: Provide focus-coach conversation persistence and retrieval support (PARTIAL)
- FR-08: Store goals, roadmaps, dependencies, and milestones
- FR-09: Support offline-session replay and Monk Mode configuration (PARTIAL)
- FR-10: Record audit and integrity events

### Q4. What are the key non-functional requirements?

**A:** bcrypt password hashing (cost 12), authenticated route protection with HttpOnly/SameSite cookies, hashed session tokens with expiry and revocation, CSRF double-submit protection, rate limiting, security-header middleware, input validation and request-size limits (30MB webcam, 100KB other), and audit/integrity event records.

---

## Practical 2 — Data Dictionary

### Q5. How many tables are in the Timberloop database?

**A:** 22 tables total — 21 application tables plus `schema_migrations`. The active runtime database is SQLite through `node:sqlite` `DatabaseSync`. PostgreSQL migration files exist (001–011) and a dual-database abstraction layer supports both, but `.env` sets `USE_POSTGRES=false`.

### Q6. What is the primary key type used across all tables?

**A:** All 22 tables use `TEXT` primary keys (UUIDs generated via `randomUUID()`).

### Q7. What are the key relationships and their delete behaviors?

**A:** Most child tables use `ON DELETE CASCADE` to parent tables (e.g., users → accounts, sessions, focus_sessions, trees, shop_purchases, etc.). Optional relationships use `ON DELETE SET NULL` (trees.session_id, roadmap_nodes.parent_id, milestones.node_id). Standalone tables without FKs: `auth_attempts`, `knowledge_embeddings`, `schema_migrations`.

### Q8. What check constraints exist on the accounts table?

**A:** `xp >= 0`, `cosmetic_currency >= 0`, `wither` between 0 and 100, `daily_xp >= 0`, and `user_id` is unique (1:1 with users).

---

## Practical 3 — ER Diagram

### Q9. What does the ER diagram represent?

**A:** The ER diagram represents all 22 tables in the Timberloop database with primary keys, foreign keys, cardinality, optional/mandatory relationships, and standalone entities. It models users, accounts, sessions, focus sessions, trees, shop purchases, ranked matches, ratings, chat conversations/messages, auth attempts, offline sync logs, monk mode configs, audit/integrity events, knowledge embeddings, goals, roadmaps, roadmap nodes/dependencies, milestones, and schema migrations.

### Q10. Which entities are standalone (no foreign key relationships)?

**A:** `auth_attempts` (brute-force tracking, references users by email only), `knowledge_embeddings` (AI knowledge base), and `schema_migrations` (migration history).

---

## Practical 4 — ER to Database Tables

### Q11. How are one-to-one relationships implemented?

**A:** Through foreign keys with UNIQUE constraints on the child table. Examples: users → accounts (1:1), users → ratings (1:1), goals → roadmaps (1:1), users → monk_mode_configs (1:1).

### Q12. How are one-to-many relationships implemented?

**A:** Through foreign key columns in the child table referencing the parent primary key, with `ON DELETE CASCADE` for most relationships. Examples: users → sessions, users → focus_sessions, roadmaps → roadmap_nodes, users → goals.

### Q13. Are there many-to-many relationships?

**A:** No explicit many-to-many junction tables exist. Node-to-node dependencies in roadmaps are modeled by `roadmap_dependencies` with a composite unique constraint on (node_id, depends_on_node_id) and a CHECK constraint preventing self-references.

### Q14. How is referential integrity maintained?

**A:** Through foreign key constraints with CASCADE/SET NULL delete behaviors, PRAGMA foreign_keys = ON at connection level, busy_timeout = 5000ms, WAL mode for concurrent access, check constraints on enum fields and business rules, and unique constraints on email, token_hash, idempotency_key.

---

## Practical 5 — Use-Case Diagram

### Q15. What are the main actors and what can they do?

**A:** The Student/Knowledge Worker can register, login, logout, start/pause/complete/fail sessions, view forest, browse/buy shop items, view statistics, manage goals/roadmaps, interact with AI Coach, and configure settings. The System processes rewards, plants trees, and handles offline sync. The AI Model Provider optionally generates coaching responses.

### Q16. Which use cases are partial or prototype?

**A:** Ranked functionality (backend exists, frontend placeholder), AI Coach (retrieval + persisted conversations; live generation provider-dependent), Monk Mode (server config exists; no browser-level blocking), Offline Sync (API/schema exists; client flow unverified).

---

## Practical 6 — DFD up to Level 3

### Q17. What are the external entities in the DFD?

**A:** User (Student/Worker), Browser (React SPA), Database (SQLite active / PostgreSQL planned), and AI Model Provider (optional external service).

### Q18. What are the major processes (Level 1)?

**A:** P1 Authentication, P2 Focus-Session Management, P3 Reward Processing, P4 Forest Persistence, P5 Shop Purchases, P6 AI Coach Interactions, P7 Statistics & Goals, P8 Security & Audit.

### Q19. How is DFD balancing maintained?

**A:** All parent-child diagrams maintain balancing: inputs and outputs of decomposed processes match the corresponding process in the parent diagram. Process and data-store names are unique across all levels. No data flows or persistence are invented beyond what the source code implements.

### Q20. Why was Focus-Session Management chosen for Level 3?

**A:** Focus-session management is the core value proposition of Timberloop — converting focus time into a persistent forest. It involves multiple subsystems (session lifecycle, reward calculation, tree planting, statistics aggregation), making it the most suitable process for detailed Level 3 decomposition.

---

## Practical 7 — Software Test Cases

### Q21. What test cases cover the focus-session lifecycle?

**A:** TC-05 (start session), TC-06 (pause/resume), TC-07 (complete session), TC-08 (fail/abandon session). These cover the full state transition: Idle → Running → Paused → Running → Completed/Failed.

### Q22. What test cases cover reward calculation?

**A:** TC-09 (full reward at >= 0.98 ratio: 30 XP + 10 cosmetics), TC-10 (partial reward at >= 480s: 15 XP), TC-11 (no reward at < 480s), TC-12 (daily XP cap at 300).

### Q23. What test cases cover shop purchases?

**A:** TC-14 (successful purchase), TC-15 (duplicate purchase prevention via idempotency key), TC-16 (insufficient funds rejection).

### Q24. What is the test execution status?

**A:** 24 test cases designed; 15 actually executed; 15 passed; 0 failed; 9 blocked/skipped (require browser, PostgreSQL instance, or accessibility audit tool not available in environment).

### Q25. What testing methods were applied?

**A:** Boundary-value analysis (daily cap 300, ranked cooldown 30s, session duration 5–120 min), equivalence partitioning (full/partial/no reward tiers), and state-transition testing (session lifecycle, auth state transitions).

---

## Practical 8 — Jira Board

### Q26. What is a Jira Board?

**A:** A Jira Board is a visual project-management tool that organizes work into columns (To Do, In Progress, Review, Done). Each card represents a task, bug, or user story with attributes like assignee, priority, due date, and labels. It supports Scrum (sprint-based) or Kanban (continuous flow) methodologies.

### Q27. What is its purpose in the Timberloop project?

**A:** It would track implementation progress across frontend, backend, database, and AI workstreams; visualize bottlenecks; assign task ownership; plan sprints; and provide transparency into feature status and quality gates.

### Q28. Did Timberloop actually use Jira?

**A:** No. No evidence exists that Jira was used. This board is presented as a proposed/illustrative project-management board. The actual project used Git commit history, documentation files (`memory/deliverable_*.md`), and test/lint/build gates for tracking.

### Q29. What would the Timberloop Jira board columns contain?

**A:** To Do (push notifications, level/streak systems, production TLS), In Progress (PostgreSQL migration, forest bundle optimization, UI refinements), Review (frontend tests, documentation), Done (frontend tests 23/23, smoke tests 26/26, lint gates, production build).

---

## Cross-Cutting Questions

### Q30. What is the active database engine and why?

**A:** SQLite is the active runtime database through `node:sqlite` `DatabaseSync` with WAL mode, foreign keys enabled, and busy_timeout of 5000ms. PostgreSQL migration files exist and a dual-database abstraction layer supports both, but `USE_POSTGRES=false` in `.env`, so PostgreSQL is planned/scaffold only. No live PostgreSQL instance is available in the current environment for validation.

### Q31. How does the reward policy work?

**A:** Full reward (30 XP + 10 cosmetics) at active-time ratio >= 0.98 of requested duration; partial reward (15 XP + 0 cosmetics) at >= 480 active seconds; no reward below 480 seconds. Daily XP cap is 300 per UTC day. Claimed active seconds are capped at wall-clock + 5s grace to prevent cheating.

### Q32. How does the AI Coach work?

**A:** The AI Coach persists conversations in `chat_conversations` and `chat_messages`. It uses a Python lexical retriever (`semantic_retriever.py`) reading `knowledge.json` as fallback when no model provider is configured. When an OmniRoute/OpenAI-compatible provider is configured, it generates live responses with retrieved knowledge context. Live generation is provider-dependent and not verified in the current environment.

### Q33. What security controls are implemented?

**A:** bcrypt password hashing (cost 12), authenticated route protection via `requireAuth` middleware, hashed session tokens (SHA-256) with expiry and revocation, HttpOnly/SameSite=Lax cookies, CSRF double-submit protection, rate limiting per route, security-header middleware (CSP, X-Frame-Options), input validation, request-size limits, and audit/integrity event logging.

### Q34. What is the technology stack?

**A:** Frontend: React 18, React Router, Zustand, Tailwind CSS, Vite 5, Three.js / React Three Fiber / Drei, lucide-react. Backend: Node.js, Express 4, bcryptjs, cors, body-parser, cookie. Database: `node:sqlite` (active), `pg` (available but inactive). Testing: Vitest, ESLint, custom smoke runner.

---
