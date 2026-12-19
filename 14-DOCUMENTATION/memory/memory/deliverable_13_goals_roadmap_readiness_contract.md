# Deliverable 13: Goals + Roadmap — Implementation-Readiness Audit & Implementation Contract

**Status:** source-verified this session. No source modified. Supersedes D12 §7 (database sequencing) where they conflict — this audit's answer is based on the actual repository, per the mandate.

---

## 1. VERIFIED CURRENT STATE

| Item | Classification | Evidence |
|---|---|---|
| Goals UI | **MISSING** | `Pages/` = 16 files, none goal-related; `App.jsx` routes = 14, no `/goals` |
| Roadmap UI | **MISSING** | same; `grep -ri roadmap` in Pages = 1 marketing line (AboutPage) |
| Goal stores | **MISSING** | `State/` = 20 stores, none goal/roadmap |
| Roadmap stores | **MISSING** | same |
| Goal API | **MISSING** | route grep of `server/index.js`: 26 routes, none goal-related |
| Roadmap API | **MISSING** | same |
| Database schema (goals/roadmaps/nodes) | **MISSING** | `migrate.js` = 16 tables (users…schema_migrations), zero goal/roadmap |
| Task model | **PARTIAL (client-only)** | `State/taskStore.js` — localStorage-only Zustand persist; `{id: Date.now(), text, completed}`; **no server table, no ownership, no session linkage** |
| Notes/resource model | **MISSING** | grep across State/ + server = zero notes/resource domain code |
| Session model | **EXISTS + USED** | `focus_sessions` table (migrate.js v2); 3 API routes (`/session/start|complete|fail`); **no `goal_id`/`roadmap_node_id` columns**; columns: `xp_awarded`, `cosmetic_awarded` (XP-era naming) |
| AI infrastructure | **PARTIAL** | chat only: `retriever.js` (TF-IDF) + inline provider call in monolith; **no AI Gateway module, no tool registry, no proposal machinery** (D10 Prompt 4 = PLANNED ONLY) |
| Auth/ownership model | **EXISTS + USED** | `requireAuth` middleware (index.js:219); `users`/`sessions` (auth) tables; per-user FKs with `ON DELETE CASCADE`; session cookie auth |
| Dependency engine | **MISSING** | nothing to verify — greenfield |
| `ai_proposals` + Learning domain | **PLANNED ONLY** | fully specified (D7 ADR-013, D10 Prompts 3/4), zero code |
| Test infrastructure | **MISSING (Backend A)** | no test runner in package.json/server package.json; no test files for server |

## 2. CANONICAL DATA MODEL (minimum)

Naming: snake_case, UUIDs (`crypto.randomUUID()` in Node 26), ISO-8601 TEXT timestamps to match existing tables.

**goals**
| field | type | req | owner | purpose |
|---|---|---|---|---|
| id | TEXT PK | ✓ | system | identity |
| user_id | TEXT FK→users ON DELETE CASCADE | ✓ | system | ownership |
| title | TEXT (1–120) | ✓ | user | what |
| description | TEXT (≤2000) | – | user | why/context |
| category | TEXT (≤40) | – | user | grouping |
| target_date | TEXT (ISO date) | – | user | deadline |
| priority | INTEGER 1–3 | ✓ default 1 | user | ranking |
| status | TEXT CHECK (active/completed/paused/abandoned) | ✓ default active | system+user | lifecycle |
| created_at / updated_at | TEXT | ✓ | system | audit |

**roadmaps**
| id TEXT PK · goal_id TEXT FK→goals UNIQUE ON DELETE CASCADE · version INTEGER default 1 · created_at/updated_at | One active roadmap per goal (UNIQUE enforces it). |

**roadmap_nodes**
| field | type | req | owner | purpose |
|---|---|---|---|---|
| id | TEXT PK | ✓ | system | identity |
| roadmap_id | TEXT FK→roadmaps CASCADE | ✓ | system | parent |
| title | TEXT (1–120) | ✓ | user | node name |
| description | TEXT (≤2000) | – | user | detail |
| parent_id | TEXT FK→roadmap_nodes (same roadmap) NULL | – | user | hierarchy |
| sort_order | INTEGER | ✓ | system | sibling ordering |
| status | TEXT CHECK (not_started/in_progress/blocked/completed) | ✓ default not_started | system | state machine (§4) |
| estimated_effort_minutes | INTEGER 0–10080 | – | user | planning |
| completed_at | TEXT NULL | – | system | progress math |
| created_at / updated_at | TEXT | ✓ | system | audit |

**roadmap_dependencies** (the edge table — graph, not just tree order)
| id TEXT PK · node_id FK→roadmap_nodes CASCADE · depends_on_node_id FK→roadmap_nodes CASCADE · created_at | UNIQUE(node_id, depends_on_node_id) · CHECK(node_id ≠ depends_on_node_id) |

**milestones**
| id TEXT PK · roadmap_id FK→roadmaps CASCADE · title TEXT · node_id FK→roadmap_nodes NULL SET (optional anchor node) · sort_order INTEGER · completed_at TEXT NULL · created_at |

**Relationships (this iteration):**
- **FocusSession:** no schema change now. `focus_sessions.roadmap_node_id` is added **when the "log session against a node" feature ships** (additive `ALTER TABLE`, nullable FK, backfill null). Rationale: the AI-evidence loop needs it, but node-linkage is a user-facing behavior that should ship with UI, not schema-first. Record as Open Decision O-4.
- **Task:** no merge. `taskStore` is an unauthenticated localStorage scratchpad; Goals/Roadmap are server-authoritative. Task↔node linkage is deferred (would first require tasks to become server entities).
- **LearningResource:** MISSING entirely — relationship deferred; the schema leaves room (junction tables later).
- **Assessment/Evidence:** PLANNED ONLY (D10 Prompt 3) — not part of minimum model. `observed_mastery` etc. come with the L phase, not this one.

No AI fields in any table. `ai_proposals` arrives with the AI phase (already specified), not now.

## 3. GOAL DOMAIN — business rules

**CRUD:** create (auth), list own, get own, patch own, delete own. No admin roles (single-user-scope product; RBAC does not exist and is not invented).
**Lifecycle:** `active → (paused ⇄ active) → completed | abandoned`. Transitions: user-driven via PATCH `status`; server rejects `completed` unless all non-cancelled nodes are completed or roadmap is absent; `abandoned` allowed anytime. Deletion = hard delete (FK cascade removes roadmap/nodes/deps/milestones); no soft delete anywhere in Backend A.
**Ownership:** every read/write resolves `user_id = req.user.id` in the WHERE clause — ownership by query, not by post-fetch check. Foreign id → 404 (not 403; avoids resource-existence leak).
**Validation:** title required 1–120 after trim; description ≤2000; priority ∈ {1,2,3}; target_date valid ISO date, today-or-future on create (past allowed on patch — user may keep history); status ∈ enum.
**Goal → Roadmap:** max one roadmap per goal (UNIQUE). Roadmap is created lazily: on first node creation, or via roadmap creation endpoint. Deleting the last node does not delete the roadmap. `version` increments on any structural mutation (node/dep/milestone add/remove/reorder) — cheap optimistic-concurrency signal for the future proposal gate.

## 4. ROADMAP DOMAIN — business rules

**Roadmap CRUD:** create (one per goal), get (with nodes+deps+milestones in one response), delete (cascades). No roadmap-level rename in v1 (title lives on goal).
**Node CRUD:** create (title required; `sort_order` = max+1 within parent unless specified; parent must belong to same roadmap); patch (title/description/effort/status); delete (hard; deps involving it cascade-deleted; children re-parented to the deleted node's parent — no orphaning).
**Node completion:** transition rules — `not_started → in_progress` (always allowed); `→ completed` (allowed only if **no unmet dependencies**, §5; sets `completed_at`); `completed → in_progress` (allowed = un-complete, re-opens dependents implicitly via progress math; sets `completed_at = NULL`); `→ blocked` (user-set; blocked nodes are excluded from "next up" ordering). The server, not the client, computes `status`.
**Node ordering:** `sort_order` is per-parent sibling rank; reorder = PATCH with explicit ordered sibling id array (one transaction, positions rewritten 1..n). No drag-and-drop server semantics beyond this.
**Dependencies:** added explicitly via the dependency endpoint (§5 rules). Max fan-in/fan-out guard: ≤50 edges per node (sanity bound, not a product rule).
**Milestones:** CRUD + `completed_at` set by the same completion rule as nodes when anchored to a node (auto-set when the anchor node completes; cleared if un-completed); standalone milestones complete manually.
**Progress calculation (deterministic):** roadmap `progress_pct = completed_nodes / total_nodes` (nodes with unmet deps still count in denominator; blocked count). Response always includes raw counts beside the percentage — evidence, not opaque score.

## 5. DEPENDENCY ENGINE (deterministic; no LLM)

| Case | Rule | HTTP |
|---|---|---|
| Self dependency | CHECK constraint `node_id ≠ depends_on_node_id` + service pre-check | 400 `self_dependency` |
| Circular dependency | Before insert: DFS/BFS from `depends_on_node_id` following edges; if `node_id` reachable → reject. (Inserting edge A→B creates path B⇢A; cycle iff A reachable from B.) | 400 `circular_dependency` with the cycle path in `details` |
| Missing prerequisite | `depends_on_node_id` must exist and belong to the same roadmap | 404 `node_not_found` / 400 `cross_roadmap_dependency` |
| Cross-roadmap dependency | Same check as above — deps are intra-roadmap only (cross-roadmap goals are out of scope) | 400 `cross_roadmap_dependency` |
| Deleting a prerequisite | Allowed. Edges referencing the deleted node are removed (cascade). Nodes whose deps were thereby all satisfied become eligible — this is a data change, surfaced via `updated_at`; no silent status flip. Client shows a confirm dialog (UI concern). | 200 |
| Completing a locked node | Server refuses if any dependency edge targets a node with `status ≠ completed` | 409 `unmet_dependencies` listing blocking node ids |

Cycle check implementation note: graph is tiny (≤ hundreds of nodes); recursive CTE in SQLite or in-memory DFS after loading edges — either is fine; must be covered by the test matrix.

## 6. API CONTRACT (minimum — 11 routes)

Auth: all routes `requireAuth`. Errors: `{ error, message, details? }`. Ownership: every query filtered by `req.user.id`; foreign resources → 404.

| # | METHOD PATH | INPUT | OUTPUT | ERRORS |
|---|---|---|---|---|
| 1 | POST `/api/goals` | `{title, description?, category?, target_date?, priority?}` | 201 `{goal}` | 400 validation |
| 2 | GET `/api/goals` | `?status=&limit=&offset=` | 200 `{goals[], total}` | – |
| 3 | GET `/api/goals/:id` | – | 200 `{goal}` | 404 |
| 4 | PATCH `/api/goals/:id` | partial fields + `status` | 200 `{goal}` | 400/404/409 `invalid_status_transition` |
| 5 | DELETE `/api/goals/:id` | – | 200 `{success:true}` | 404 |
| 6 | POST `/api/goals/:id/roadmap` | `{}` (create empty) | 201 `{roadmap}` | 400 `roadmap_exists`/404 |
| 7 | GET `/api/goals/:id/roadmap` | – | 200 `{roadmap, nodes[], dependencies[], milestones[], progress}` | 404 |
| 8 | DELETE `/api/roadmaps/:id` | – | 200 `{success:true}` | 404 |
| 9 | POST `/api/roadmaps/:id/nodes` | `{title, description?, parent_id?, sort_order?, estimated_effort_minutes?}` | 201 `{node}` | 400/404 |
| 10 | PATCH `/api/roadmaps/nodes/:id` | partial + `status` | 200 `{node}` | 400/404/409 `unmet_dependencies` |
| 11 | DELETE `/api/roadmaps/nodes/:id` | – | 200 `{success:true}` | 404 |
| 12 | PATCH `/api/roadmaps/nodes/:id/order` | `{sibling_ids: [id…]}` | 200 `{nodes[]}` | 400/404 |
| 13 | POST `/api/roadmaps/nodes/:id/dependencies` | `{depends_on_node_id}` | 201 `{dependency}` | 400 `self_dependency`·`circular_dependency`·`cross_roadmap_dependency`/404 |
| 14 | DELETE `/api/roadmaps/dependencies/:id` | – | 200 `{success:true}` | 404 |
| 15 | POST `/api/roadmaps/:id/milestones` | `{title, node_id?, sort_order?}` | 201 `{milestone}` | 400/404 |
| 16 | PATCH `/api/roadmaps/milestones/:id` | `{title?, completed?}` | 200 `{milestone}` | 400/404 |
| 17 | DELETE `/api/roadmaps/milestones/:id` | – | 200 `{success:true}` | 404 |

Fifteen endpoints, no more. Everything else (analysis, generation, proposals) is a later phase with its own contract (already frozen in D7/D10).

## 7. DATABASE PLAN — answer: **Option A′ (hybrid), not A or B as posed**

Actual repository architecture: Backend A runs on `node:sqlite` (`db.js` — `DatabaseSync`, WAL, `withTransaction` helper) and **there is no data-access abstraction to swap** — 73 `db.prepare` calls are inline in the monolith, and no Postgres driver, pool, or migration tooling exists anywhere. A "Backend A abstraction first" (Option B) would mean building an ORM-ish layer first — a bigger lift than the domain itself. Straight Postgres (Option A) would strand the domain without a running server.

**Sequencing:**
1. **G0 (this program, prerequisite):** implement Goals/Roadmap **on Backend A's existing `node:sqlite` layer**, following D4 types (the SQL dialect differences between the D4 Postgres spec and SQLite are handled at DDL time — TEXT UUIDs, CHECK constraints, ISO timestamps; the semantic model is identical).
2. **G1 (separate bounded task, already D12 Phase 0):** Backend A SQLite → PostgreSQL migration as its own change: add `pg` + migration tooling, port the 16 existing tables, flip `db.js` to a thin adapter preserving the `prepare/run/get/all` + `withTransaction` surface so the 73 call sites don't churn. Goals/Roadmap DDL is written **once, Postgres-first in flavor, SQLite-compatible in the interim** (no Postgres-only types: no JSONB needed in this domain, no uuid default — ids generated in JS).
3. **G2:** G1 lands before or immediately after the AI/evidence phase (which wants JSONB + row-level locks per D4).

Rationale: the frozen architecture mandates Postgres canonical, but the only real constraint is *one canonical store and no dual-write*. A′ achieves Postgres canonical with the smallest diff and no invented abstraction layer.

## 8. AI READINESS (specify context only; implement nothing)

Future AI receives one structured context object, built server-side:
```
{ goal: {title, description, category, target_date, priority, status},
  roadmap: {version, progress_pct, nodes_total, nodes_completed},
  nodes: [{id, title, status, parent_id, sort_order, estimated_effort_minutes}],
  dependencies: [{node_id, depends_on_node_id}],
  milestones: [{id, title, node_id, completed_at}],
  evidence: {   // populated only when session linkage ships (O-4)
    recent_sessions: [{roadmap_node_id, outcome, active_focus_seconds, ended_at}],
    failed_concepts: [node_id…]   // deterministic: nodes with ≥2 failed linked sessions
  },
  user: {available_hours_per_week: null, deadline: goal.target_date} }
```
**Three-way separation (hard rule for every future AI feature):**
- **AUTHORITATIVE DOMAIN DATA** — the tables in §2. Only domain endpoints write them.
- **AI-DERIVED ANALYSIS** — read-only outputs (quality axes, gap reports, health narratives). Stored, if at all, in advisory columns/tables (`goals.ai_assessment` pattern from D10), never merged into user fields, never consulted by domain logic.
- **AI PROPOSALS** — rows in `ai_proposals` (ADR-013), resolvable only via accept/reject endpoints that perform the mutation transactionally. AI has no other write path. Structural changes (reorder/split/merge/deps) are always proposals.

## 9. AI BOUNDARY

May **READ**: everything in §8's context object (server-built; no client-relayed context). May **ANALYZE**: goal quality, prerequisite gaps, effort estimates, next-node suggestions, stagnation — as evidence-carrying reports. May **PROPOSE**: CREATE_ROADMAP, node reorder/split/merge, add_dependency, milestones, resources — each a pending proposal row + reason.
Must **NEVER** directly mutate: goals, roadmaps, nodes, dependencies, milestones, focus sessions, Points, trees, achievements, rank. No exceptions; enforced structurally when the registry lands (D10 Prompt 4 contract tests). Domain layer stays authoritative: an unaccepted proposal changes nothing.

## 10. UI COMPONENT MAP (minimum; no redesign)

| Component | Purpose | Data | Actions | Responsive concern |
|---|---|---|---|---|
| `Pages/GoalsPage.jsx` | Goal list + statuses | goals list (R2) | create, open, pause/abandon, delete (ConfirmDialog) | single-column cards on mobile; table-like grid ≥lg |
| `Components/goals/GoalFormModal.jsx` | create/edit | goal fields | save via R1/R4 | full-screen sheet on mobile, centered modal ≥md |
| `Pages/RoadmapPage.jsx` | one goal's roadmap | roadmap bundle (R7) | add node, reorder, complete | vertical tree on mobile; two-pane (graph + detail) ≥lg |
| `Components/roadmap/NodeTree.jsx` | hierarchy + deps view | nodes, dependencies, parent_id | select node, expand/collapse | indent-based list; horizontal overflow container for deep trees |
| `Components/roadmap/NodeDetail.jsx` | selected node panel | node + edges + milestones | edit, complete (409-aware), add dependency, delete | bottom sheet on mobile, side panel ≥lg |
| `Components/roadmap/DependencyEdges.jsx` | dep visualization (arrows/list) | dependencies | add/remove edge | list-with-badges on mobile; visual edges ≥md (SVG, no new dep) |
| `Components/roadmap/ProgressHeader.jsx` | progress + counts | progress from R7 | – | sticky condensed bar on mobile |
| `Components/roadmap/MilestoneList.jsx` | milestones + completion | milestones | toggle, add, delete | inline list, no special layout |
| `Components/roadmap/ProposalCard.jsx` | future AI approval surface | proposals | accept/reject | **placeholder only** — ships with the AI phase; reserved now, not built |
| App.jsx + Navbar | 2 routes (`/goals`, `/roadmap/:goalId`), 2 nav links | – | – | mobile nav capacity check (Navbar already near-full) |

Reuse: `ui/ConfirmDialog`, `ui/PageHeader`, `ui/Toast` everywhere; no new primitive until Phase 1 of the D12 design-system work lands.

## 11. DESIGN-SYSTEM INTEGRATION

- **Reuse (do not duplicate):** `ui/Toast`, `ui/ConfirmDialog`, `ui/PageHeader`; `tokens.css` palette/type/motion verbatim; Tailwind brand/surface/deep scales; existing keyframes (`fade-in`, `pop-in`, `slide-up`).
- **Create (only what's missing):** none for this phase beyond the domain components above; `Skeleton` + `EmptyState` primitives are the first two additions when GoalsPage needs loading/empty states (small, justified).
- **Fix token duplication:** `tailwind.config.js` re-states hex values that `tokens.css` already owns. Fix in this phase's setup commit (mechanical, low risk): make Tailwind colors reference the CSS custom properties via `rgb(var(--…) / <alpha-value>)`-style mapping or a small `tokens.js` module imported by the config — single source, no visual change. Also delete the **`xp` color token** (mandate: no XP).
- **Motion:** introduce at three points only, all state-communicating, all honoring `prefers-reduced-motion`: node status transitions (framer-motion `layout` on the tree list), modal/sheet transitions (matches existing ConfirmDialog patterns), progress-bar fill on the ProgressHeader. Import stays `framer-motion` (installed v12) — do not add `motion` as a second package; switching the import specifier is a later cosmetic change.

## 12. EXTERNAL UI LIBRARIES

| Library | Tooling now | Use case | When |
|---|---|---|---|
| 21st.dev | **NOT AVAILABLE** (no MCP connected this session; registry verified to exist via web) | dashboard/card compositions | only if MCP is connected before a redesign phase; never claimed otherwise |
| Watermelon UI | **NOT AVAILABLE** (copy-paste registry, no npm; not fetched) | layout blocks | same condition; otherwise build as own primitives |
| React Bits | **NOT INSTALLED** (open-source, verified) | achievement/forest reveal effects | later polish phases (D12 Phase 9), adapted, never in this Goals/Roadmap phase |
| Motion | **AVAILABLE** (framer-motion v12 installed) | state/layout transitions | this phase, per §11 |
| Awwwards | Inspiration source only | hierarchy/typography principles | during page redesign PHASE A/B, no tooling needed |

None become dependencies in this phase. Zero new npm packages for Goals/Roadmap UI.

## 13. SECURITY (Goals/Roadmap-specific)

- **Ownership:** every route's SQL filtered by `req.user.id` (pattern already proven in 26 existing routes). Tests must prove cross-user access returns 404 for all 15 endpoints (IDOR matrix).
- **Server-side validation:** all input validated server-side (lengths, enums, ranges); `sort_order`/`sibling_ids` validated as owned nodes of the same parent; no client-computed progress accepted — progress is derived, never stored from client.
- **Graph integrity server-side:** cycle/self/cross-roadmap checks (§5) are server-only; client checks are UX sugar.
- **AI proposal authorization:** (future phase) accept/reject endpoints re-validate ownership + payload-vs-current-state; until that phase ships there is **no** proposal code at all — the boundary is the absence.
- **Dependency-validation DoS guard:** cap nodes per roadmap (e.g. 500) and edges per node (50) so cycle-check DFS stays O(small).
- **Inherited issues noted, not in scope:** CSRF remains SameSite=Lax-only (pre-existing), no rate limit on new read routes (write routes get `rateLimit('general')` like siblings).

## 14. TEST MATRIX (minimum)

Backend A has **no test runner** — first task of G0 is adding `node:test` (zero-dependency, matches Backend B's proven pattern) + a throwaway SQLite test DB.
- **Goal:** create happy; validation rejects (empty title, >120 chars, bad priority, past target_date on create); status transitions (pause/resume/abandon; complete blocked while nodes incomplete → 409); delete cascades roadmap+nodes+deps+milestones (assert counts after).
- **Roadmap/Node:** create roadmap twice → 400; node CRUD; sibling reorder transaction (order array containing a foreign node → 400); un-complete reopens dependents' eligibility.
- **Dependencies:** each §5 row is a test: self 400, cycle 400 (+path in details), missing 404, cross-roadmap 400, delete-prerequisite cascade, complete-locked 409 with blocking ids listed.
- **Progress:** seeded roadmap → exact pct + counts; empty roadmap → 0% with `nodes_total:0` (no NaN).
- **Ownership:** for all 15 endpoints, user B accessing user A's ids → 404 (parametrized test).
- **AI proposal boundary:** at this phase, a *negative* test asserting no route exists that mutates domain state from any AI-ish payload (i.e., mutation only via the 15 routes) — becomes the D10 Prompt 4 contract suite later.
- **Edge cases:** max-length strings; 500-node roadmap creation cap; concurrent node creation ordering; delete node that is both parent and prerequisite; `sibling_ids` missing an existing sibling (400, no partial write); `withTransaction` rollback on mid-batch failure.

## 15. IMPLEMENTATION ORDER

**P0 (setup, bounded):** add `node:test` scaffolding + test DB; fix token duplication + remove `xp` token (mechanical); `rateLimit('general')` on new write routes.
**P1 (domain core):** migrations (5 tables) → goal service + routes 1–5 → ownership tests.
**P2 (graph):** roadmap/node/dependency/milestone services + routes 6–17 → dependency engine + its full test matrix.
**P3 (UI):** GoalsPage + GoalFormModal → RoadmapPage + NodeTree/NodeDetail/edges/progress/milestones → Motion integration → responsive pass (mobile-first per §10 concerns).
**P4 (integration evidence):** `focus_sessions.roadmap_node_id` migration + "log session against node" in session start flow + recent-session evidence in roadmap response (gates the future AI loop; small, additive).

Phases: P0 (½ session) → P1 (1) → P2 (1–2) → P3 (2) → P4 (½). Each ends with tests green + build green + a short report. Sequencing rule: P1/P2 backend before P3 UI; P4 only after P2 stable.

## 16. EXACT FILE MAP

**CREATE (backend)**
- `FOCUS-FORGE-WEB-APP/04-FRONTEND/server/migrate.js` — append v-migration block (5 tables + indexes) *(modify, listed here for visibility)*
- `server/services/goalService.js`, `server/services/roadmapService.js` (incl. dependency engine + progress)
- `server/routes/goals.js`, `server/routes/roadmaps.js` (extracted route modules; index.js registers them)
- `server/tests/{goals.test.js, roadmap.test.js, dependencies.test.js, ownership.test.js}`, `server/tests/helpers/testDb.js`
**CREATE (frontend)**
- `Pages/GoalsPage.jsx`, `Pages/RoadmapPage.jsx`
- `Components/goals/GoalFormModal.jsx`
- `Components/roadmap/{NodeTree.jsx, NodeDetail.jsx, DependencyEdges.jsx, ProgressHeader.jsx, MilestoneList.jsx}` (`ProposalCard.jsx` reserved, not created yet)
- `State/goalStore.js`, `State/roadmapStore.js` (client cache only; authoritative state is the server)
**MODIFY**
- `server/index.js` (route registration only), `server/package.json` (test script), `App.jsx` (2 routes), `Components/Navbar.jsx` (2 links), `tailwind.config.js` (token reference + drop `xp`), `State/api.js` (goal/roadmap client methods)
**DELETE**
- nothing (no dead Goals/Roadmap code exists to delete)
**DO NOT TOUCH**
- `server/db.js` pragmas/transaction helper, session/points/forest/shop/ranked routes and services, `security.js`, `scheduler.js`, `retriever.js`, chat routes, all other State stores, `CSS/tokens.css` values (extend only if a new semantic token is genuinely required), PresenceCam (separate P0 track)

## 17. OPEN DECISIONS (max 10)

| # | Decision | Default if unanswered |
|---|---|---|
| O-1 | Node completion policy: require all deps completed (strict) vs warn-only | **strict 409** (spec §5) |
| O-2 | Allow un-completing a completed node that has completed dependents? | **allow** (progress math self-corrects; UI warns) |
| O-3 | Roadmap deletion: user-facing delete button v1? | **no** (API supports it; UI hides — prevents accidental cascade loss) |
| O-4 | When to add `focus_sessions.roadmap_node_id` | **P4 of this contract** (not schema-first) |
| O-5 | Node cap per roadmap | **500** |
| O-6 | Goal categories: free-text vs fixed enum | **free-text ≤40 chars** (no invented taxonomy) |
| O-7 | Ordering UX: drag-and-drop vs move-up/down buttons v1 | **buttons** (order endpoint already supports either; drag adds a11y burden) |
| O-8 | `version` bump granularity (any structural change vs manual) | **automatic on structural change** |
| O-9 | Test runner | **node:test** (zero deps, matches Backend B pattern) |
| O-10 | Blocked status: user-settable only vs auto-set when deps incomplete | **user-settable only** (auto-blocking is implied by §5 rules; redundant state invites drift) |

---
**Execution contract status:** ready. A coding agent can start at P0 without further decisions; O-1…O-10 defaults are safe to ship under. No source was modified during this audit.
