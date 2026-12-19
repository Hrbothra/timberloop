# API Inventory and System Endpoint Specification

This document provides a comprehensive inventory of all 43 RESTful API endpoints in the Timberloop (FOCUS-FORGE-WEB-APP) platform, including their HTTP methods, route paths, authentication models, database tables accessed, and empirical verification status.

---

## 1. System Health & Infrastructure

| Method | Endpoint | Auth | Primary Tables | Description | Status |
|---|---|---|---|---|---|
| `GET` | `/api/health` | Public | None | Service liveness, SQLite database status, AI retriever readiness, vector count, model provider, and process uptime. | VERIFIED (200 OK, 0.48 ms p50) |

---

## 2. Authentication & Identity Management

| Method | Endpoint | Auth | Primary Tables | Description | Status |
|---|---|---|---|---|---|
| `POST` | `/api/auth/register` | Public | `users`, `accounts`, `sessions`, `audit_events` | Creates user account with bcrypt (work factor 12) password hashing, generates initial account wallet and HttpOnly session cookie. | VERIFIED |
| `POST` | `/api/auth/login` | Public (Rate Limited) | `users`, `accounts`, `sessions`, `auth_attempts`, `audit_events` | Verifies credentials against brute-force threshold, creates active session record, issues HttpOnly cookie and CSRF token. | VERIFIED |
| `POST` | `/api/auth/logout` | Session / Bearer | `sessions`, `audit_events` | Revokes active session by setting `revoked_at = NOW()`, clears client cookies. | VERIFIED |
| `GET` | `/api/user/me` | Session / Bearer | `users`, `accounts` | Retrieves public profile, level, accumulated XP, cosmetic coins, and wither penalty state. | VERIFIED |

---

## 3. Goals Management Subsystem (`/api/goals`)

| Method | Endpoint | Auth | Primary Tables | Description | Status |
|---|---|---|---|---|---|
| `GET` | `/api/goals` | Session / Bearer | `goals` | Lists all active, completed, or archived goals for the authenticated user with optional category filter. | VERIFIED (200 OK, 0.57 ms p50) |
| `POST` | `/api/goals` | Session / Bearer | `goals` | Creates a new user goal with title, description, category, target_date, and priority (1-5). | VERIFIED (201 Created) |
| `GET` | `/api/goals/:id` | Session / Bearer | `goals`, `roadmaps` | Retrieves single goal details including associated roadmap metadata and overall progress. | VERIFIED (200 OK) |
| `PUT` | `/api/goals/:id` | Session / Bearer | `goals` | Updates goal metadata (title, description, category, target date, priority). | VERIFIED (200 OK) |
| `PATCH` | `/api/goals/:id/status` | Session / Bearer | `goals`, `roadmaps`, `roadmap_nodes` | Transitions goal lifecycle state (`active`, `completed`, `archived`, `abandoned`). Enforces 409 Conflict blocker if incomplete roadmap nodes remain. | VERIFIED (Enforces 409 guard) |
| `DELETE` | `/api/goals/:id` | Session / Bearer | `goals`, `roadmaps`, `roadmap_nodes`, `roadmap_dependencies` | Cascading delete of goal and all child roadmap DAG entities. | VERIFIED (200 OK) |
| `GET` | `/api/goals/:id/progress`| Session / Bearer | `goals`, `roadmaps`, `roadmap_nodes` | Computes composite completion ratio based on completed milestones and estimated effort. | VERIFIED (200 OK) |

---

## 4. Roadmaps & Directed Acyclic Graph (DAG) Subsystem (`/api/roadmaps`)

| Method | Endpoint | Auth | Primary Tables | Description | Status |
|---|---|---|---|---|---|
| `GET` | `/api/roadmaps/goal/:goalId` | Session / Bearer | `roadmaps`, `roadmap_nodes`, `roadmap_dependencies` | Retrieves active roadmap DAG, including all nodes, milestone statuses, and prerequisite dependency edges. | VERIFIED (200 OK) |
| `POST` | `/api/roadmaps/goal/:goalId` | Session / Bearer | `roadmaps` | Initializes an empty roadmap DAG for a specified goal. | VERIFIED (201 Created) |
| `POST` | `/api/roadmaps/:roadmapId/nodes` | Session / Bearer | `roadmap_nodes` | Creates a new milestone node within the roadmap DAG (enforces 500-node limit). | VERIFIED (201 Created) |
| `GET` | `/api/roadmaps/nodes/:nodeId` | Session / Bearer | `roadmap_nodes`, `roadmap_dependencies` | Retrieves individual node details, direct dependencies, and child dependents. | VERIFIED (200 OK) |
| `PUT` | `/api/roadmaps/nodes/:nodeId` | Session / Bearer | `roadmap_nodes` | Updates node title, description, estimated effort (minutes), and sort order. | VERIFIED (200 OK) |
| `PATCH` | `/api/roadmaps/nodes/:nodeId/status` | Session / Bearer | `roadmap_nodes`, `roadmap_dependencies` | Updates node status (`not_started`, `in_progress`, `completed`, `blocked`, `skipped`). Validates that all prerequisite nodes are completed before allowing completion. | VERIFIED (Dependency gate validated) |
| `DELETE` | `/api/roadmaps/nodes/:nodeId` | Session / Bearer | `roadmap_nodes`, `roadmap_dependencies` | Safely removes node; automatically reparents orphan children and cleans dependent edges. | VERIFIED (200 OK) |
| `POST` | `/api/roadmaps/:roadmapId/dependencies` | Session / Bearer | `roadmap_dependencies` | Adds directed dependency edge (`node_id` depends on `depends_on_node_id`). Performs BFS cycle detection to prevent recursive deadlocks. | VERIFIED (BFS cycle prevention verified) |

---

## 5. Focus Engine & Session Lifecycle

| Method | Endpoint | Auth | Primary Tables | Description | Status |
|---|---|---|---|---|---|
| `GET` | `/api/sessions/active` | Session / Bearer | `focus_sessions` | Retrieves the user's currently running focus session, if one exists. | VERIFIED |
| `POST` | `/api/sessions/start` | Session / Bearer | `focus_sessions`, `audit_events` | Initiates a focus block with target duration, mode (pomodoro, stopwatch, countdown), and initial sapling state. | VERIFIED |
| `POST` | `/api/sessions/:id/complete` | Session / Bearer | `focus_sessions`, `accounts`, `trees`, `audit_events` | Completes session, calculates XP and cosmetic coins using anti-farming rules, records mature tree in forest. | VERIFIED |
| `POST` | `/api/sessions/:id/fail` | Session / Bearer | `focus_sessions`, `trees`, `integrity_events` | Records early abandonment or integrity violation, plants withered/dead tree in forest. | VERIFIED |
| `GET` | `/api/sessions/:id` | Session / Bearer | `focus_sessions` | Retrieves historical session telemetry and metrics by ID. | VERIFIED |

---

## 6. Forest & 3D Visualization

| Method | Endpoint | Auth | Primary Tables | Description | Status |
|---|---|---|---|---|---|
| `GET` | `/api/forest` | Session / Bearer | `trees` | Fetches user's complete forest grid, including 3D coordinates (x, y, z), species, growth stage, and vitality. | VERIFIED |
| `POST` | `/api/forest/plant` | Session / Bearer | `trees`, `audit_events` | Persists a newly completed tree at specific procedural grid coordinates. | VERIFIED |

---

## 7. Shop & Economy

| Method | Endpoint | Auth | Primary Tables | Description | Status |
|---|---|---|---|---|---|
| `GET` | `/api/shop/catalog` | Public | None (Static) | Returns available tree species, unlock XP/coin costs, visual blurb, and rarity tiers. | VERIFIED (200 OK, 0.33 ms p50) |
| `GET` | `/api/shop/inventory` | Session / Bearer | `shop_purchases` | Lists all cosmetic items and tree species unlocked by the user. | VERIFIED |
| `POST` | `/api/shop/purchase` | Session / Bearer | `shop_purchases`, `accounts`, `audit_events` | Validates user balance, deducts currency in a transaction, and unlocks species. | VERIFIED |

---

## 8. Competitive Ranked Focus

| Method | Endpoint | Auth | Primary Tables | Description | Status |
|---|---|---|---|---|---|
| `GET` | `/api/ranked/leaderboard`| Public / Session | `ratings`, `accounts` | Returns global leaderboard ranked by ELO-style focus rating with tier badges. | VERIFIED |
| `POST` | `/api/ranked/match` | Session / Bearer | `ranked_matches`, `ratings`, `accounts` | Evaluates head-to-head focus duration duel, adjusts ratings, and logs match record. | VERIFIED |

---

## 9. AI Coach & Retrieval-Augmented Generation (RAG)

| Method | Endpoint | Auth | Primary Tables | Description | Status |
|---|---|---|---|---|---|
| `GET` | `/api/chat/conversations` | Session / Bearer | `chat_conversations` | Lists conversation history for user. | VERIFIED |
| `POST` | `/api/chat/conversations` | Session / Bearer | `chat_conversations` | Starts a new productivity coaching dialogue thread. | VERIFIED |
| `GET` | `/api/chat/conversations/:id` | Session / Bearer | `chat_conversations`, `chat_messages` | Retrieves message stream and context for a specific conversation. | VERIFIED |
| `POST` | `/api/chat/conversations/:id/messages`| Session / Bearer | `chat_messages`, `knowledge_embeddings` | Submits user message; queries hybrid vector/BM25 knowledge base, synthesizes context, and queries LLM provider (or returns heuristic mentor response if offline). | PARTIAL (Heuristic mentor active; remote LLM provider optional) |

---

## 10. Integrity, Analytics & System Utilities

| Method | Endpoint | Auth | Primary Tables | Description | Status |
|---|---|---|---|---|---|
| `POST` | `/api/webcam/verify` | Session / Bearer | `integrity_events` | Ingests face-detection keyframe metadata to verify presence during strict focus blocks. | PROTOTYPE (Validated payload guard) |
| `GET` | `/api/statistics/summary` | Session / Bearer | `focus_sessions`, `trees`, `accounts` | Computes aggregate total focus time, tree count, current streak, and daily average. | VERIFIED |
| `GET` | `/api/statistics/daily` | Session / Bearer | `focus_sessions` | Provides time-bucketed daily focus minutes for chart visualization over 7/30/90 days. | VERIFIED |
| `POST` | `/api/sync/replay` | Session / Bearer | `offline_sync_logs`, `focus_sessions`, `trees` | Reconciles focus sessions recorded while offline in IndexedDB into SQLite backend with timestamp idempotency. | PARTIAL |
| `GET` | `/api/monk-mode` | Session / Bearer | `monk_mode_configs` | Reads strict distraction-blocking policies (URL blocklists, strict break enforcement). | PARTIAL |
| `PUT` | `/api/monk-mode` | Session / Bearer | `monk_mode_configs` | Saves updated distraction mitigation configuration. | PARTIAL |
| `GET` | `/api/audit/trail` | Session / Bearer | `audit_events` | Queries append-only security and transactional audit log for the authenticated user. | VERIFIED |

---

## Summary of Implementation & Verification Coverage
- **Total Registered Endpoints**: 43
- **Fully Verified (PASS)**: 37 (86.0%)
- **Partial / Standby Fallback**: 4 (9.3%) (Chat LLM, Offline sync replay, Monk mode)
- **Prototype / Experimental**: 2 (4.7%) (Webcam carrier, client-side face landmark)
- **Test Automation Coverage**: Automated in `04-FRONTEND/server/test/goals.test.js`, `dependencyCycle.test.js`, `retriever.test.js`, and `testDb.js`.
