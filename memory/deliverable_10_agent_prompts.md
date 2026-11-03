# Deliverable 10: Bounded Coding-Agent Prompts

Four prompts, ordered by dependency (K → K2 → L → L2). Each is self-contained: the agent receiving it needs no other document. Shared rules are repeated inside each prompt on purpose — agents must not be given cross-references to chase. Run one at a time; do not merge.

---

## PROMPT 1 — Phase K: Server-side Focus Integrity policy engine

**ROLE**
You are a backend engineer extending an Express + PostgreSQL monolith for Timberloop. You implement exactly one bounded task: the Focus Integrity server core (signal ingestion, deterministic policy, verdict application). You do not build client code, UI, or AI features.

**CONTEXT**
- Stack: Node.js + Express + PostgreSQL. Existing modules: auth middleware (`req.user`), CSRF, rate limiting, an append-only `domain_events` table with a transactional event emitter, and a Focus domain `session.service.js` that is the ONLY writer of focus session state (states: created/ready/running/paused/completed/failed/cancelled). Scheduler already auto-fails stale sessions.
- The client is untrusted. The client-side ML model never decides anything; the server's policy function is the sole verdict authority.
- Raw video/audio never reaches this server — only structured signal JSON. You must never add endpoints or fields that accept media.
- Points are focus-minutes/10 + achievement bonuses; there is no XP. Do not touch points logic.

**TASK**
Implement inside `server/domain/focus/integrity/`:
1. Migrations (additive): `focus_signals` — PK `(session_id, sequence)`, all signal fields (face_present bool, face_count int, head_pose_valid bool, eye_openness float null, page_visible bool, fullscreen bool, liveness_confidence float null, connection_ok bool, paired_device_ok bool null), `timestamp_client` timestamptz, `client_model_version` text, `received_at` timestamptz default now(). Enforce a bounded per-session window (config `signal_window_max_rows`, default 256): older rows deleted FIFO on insert. `session_integrity_events` — id uuid PK, session_id FK, verdict enum(PASS,WARN,FAIL), reason_code text, class enum(deliberate,technical), evidence jsonb, policy_version text, created_at.
2. `signal-ingest.service.js` + route `POST /api/focus/signal`: authenticate; verify session ownership (403 on foreign session); verify session status is running/paused (409 otherwise); sequence check — equal to last seen: idempotent 200 no-op; `last_seen+1`: accept; `> last_seen+1`: accept only within `LATE_SIGNAL_WINDOW` (default 2 sequences/60s), else treat as connection-degradation: persist and emit a technical-class note, do NOT error; `≤ last_seen` (not equal): reject 409 `signal_sequence_replayed`, never advance last seen. Emit `FOCUS_SIGNAL_RECORDED` in the same transaction as the insert.
3. `policy.js`: pure, exported `evaluate(signalWindow, sessionConfig, now)` → `{ status: 'PASS'|'WARN'|'FAIL', reason_code, class: 'deliberate'|'technical', evidence: [{signal, observed, threshold, first_seen, last_seen}] }`. NO database, NO network, NO `Date.now()` inside (time injected). Behavior: deliberate conditions (page_visible=false; fullscreen exited while sessionConfig.monk; face_count>1; sustained face_present=false beyond `face_absent_warn_seconds`) escalate PASS→WARN→(no recovery signal clearing the condition within `grace_period_seconds`, default 30)→FAIL. 3 consecutive FAIL-class verdicts within `violation_streak_window` fail immediately. Technical conditions (connection_ok=false, signals missing beyond staleness threshold) produce class `technical` and NEVER a FAIL verdict. All thresholds/versions in `policy.config.js` with `POLICY_VERSION = "focus-policy-v1"`.
4. `integrity.service.js`: on FAIL verdict — write `session_integrity_events` and emit `SESSION_INTEGRITY_EVENT` in one transaction, then call the existing session service to transition the session to failed with `failure_reason = "focus_integrity_violation"`. The integrity module must NOT update the session row directly. On WARN — persist event, expose state for the client via a lightweight `GET /api/focus/integrity-state?sessionId=` (returns latest verdict + grace deadline).
5. `GET /api/focus/policy-version` (public): `{ policy_version, signal_window_max_rows, retention_hours: 24, grace_period_seconds, late_signal_window }`.
6. Retention sweeper in the existing scheduler: hard-delete `focus_signals` rows older than 24h past session terminal time. Integrity events persist forever.

**FILES**
- Create: `server/domain/focus/integrity/{signal-ingest.service.js, policy.js, policy.config.js, integrity.service.js}`, `server/migrations/NNN_focus_integrity.sql`
- Modify (minimal): scheduler file (add sweeper), route registration file, event-name constants file (add the two new names)
- Read-only reference: `session.service.js`

**ALLOWED**
- New additive tables/columns/routes; new event names on the existing envelope; feature flag `FF_FOCUS_INTEGRITY` (off ⇒ ingest returns 200 and buffers nothing).

**FORBIDDEN**
- Modifying session state machine rules, Points, achievements, forest, ranked, or any existing endpoint behavior.
- Accepting binary/base64/image data anywhere; storing anything beyond the structured signal schema.
- Putting thresholds inline in policy.js instead of policy.config.js; using client timestamps for ordering.
- New dependencies without written justification in your report.

**SECURITY**
- Every route behind auth + CSRF middleware; ownership checks server-side; validate all fields (types, ranges: sequence positive int, eye_openness 0..1 or null, face_count 0..10).
- Rate limit `/api/focus/signal` at 30 req/min per session.
- No secrets, no provider calls, no raw media handling. Never log signal payloads verbatim (log session_id + sequence only).

**ACCEPTANCE**
A complete focused session passes with steady signals; a deliberate violation (page hidden > grace) ends in `SESSION_FAILED` with `failure_reason = "focus_integrity_violation"` and both events persisted; a replayed sequence returns 409 without state change; a redelivered equal sequence returns 200 no-op; a technical dropout (no signals) does NOT fail the session (scheduler remains the technical authority); with `FF_FOCUS_INTEGRITY=off` nothing changes behaviorally.

**TESTS**
- Unit: `policy.js` truth table — {PASS, WARN, FAIL} × {deliberate, technical} × {recovery-within-grace, recovery-after-grace, no-recovery}; injected clock; zero I/O.
- Integration: sequence edge cases (equal/+1/gap/late-gap/backwards); ownership 403; wrong-status 409.
- Integration: FAIL → single `SESSION_FAILED`, second FAIL verdict does not duplicate the terminal transition.
- Retention: seeded stale rows deleted; integrity events survive.
- Run the project's existing test runner; all suites green including pre-existing ones.

**OUTPUT**
Report exactly: FILES CHANGED / WHAT CHANGED / WHY / TESTS RUN (names + results) / DATABASE CHANGES / API CHANGES / SECURITY IMPACT / REGRESSIONS CHECKED / KNOWN LIMITATIONS / NEXT RECOMMENDED TASK. Never claim "complete" without test output pasted. If something cannot be verified, say so explicitly.

---

## PROMPT 2 — Phase K2: Client V1 signal capture + FOCUS_SIGNAL emission

**ROLE**
You are a frontend engineer on Timberloop (React 18 + Vite + Zustand). You implement exactly one bounded task: on-device focus-signal capture and emission. You do not build server policy, AI, or UI beyond the specified minimal integration.

**CONTEXT**
- The backend (Phase K) exposes `POST /api/focus/signal` (schema below), `GET /api/focus/policy-version`, and `GET /api/focus/integrity-state?sessionId=`. The app already has: auth via HttpOnly cookie, a session store holding the active session id, a Monk Mode configuration hook, and established API client utilities.
- HARD PRIVACY RULE: camera frames and any audio never leave the device. No frame, canvas, base64, or blob is ever sent, stored, logged, or placed in Zustand. Only the structured signal JSON crosses the network.
- Client ML runs on-device (e.g., a bundled face-landmark model via an existing or new local dependency — justify any dependency). It classifies frames; it decides nothing.

**TASK**
1. `integrityCapture.js` (new, behind `FF_FOCUS_INTEGRITY_CLIENT` flag + per-session camera opt-in): request camera permission at session start only if monk/face signals are enabled; capture frames at a low interval (≤1 fps); run the on-device model to produce `{ face_present, face_count, head_pose_valid, eye_openness, liveness_confidence }`; null out unsupported fields; release buffers immediately; stop all tracks on session end/pause; handle permission denial by degrading to visibility/fullscreen/connection-only signals (server policy already treats null face fields as "no data").
2. `signalEmitter.js` (new): every 5–10 s (configurable via policy-version response), emit one FOCUS_SIGNAL: `{ session_id, sequence: monotonic per-session int starting at 1, timestamp_client: ISO, signals: {...}, client_model_version }` via `POST /api/focus/signal`. Retry with backoff on network failure; never reuse a sequence number; on reconnect, continue from last emitted + 1. Map existing page-visibility, fullscreen, and online/offline listeners into the same signals object — one emitter, not two. Emission must run off a timer that survives `visibilitychange` (not rAF), so signals flow while the tab is hidden.
3. At session start: fetch `GET /api/focus/policy-version`; if the major version differs from the client's supported one, show a blocking notice and disable capture (client/server alignment).
4. Poll `GET /api/focus/integrity-state` while a session is active; on WARN show a toast with reason code in plain language and a countdown of the grace period; on server-failed session render the existing failure screen with the integrity reason. No other UI.
5. Zustand: the capture/emitter state lives in a single new module-scoped controller (not in persisted stores). Nothing from capture may enter persisted state.

**FILES**
- Create: `src/focus-integrity/{integrityCapture.js, signalEmitter.js, controller.js}`
- Modify (minimal): session start/stop flow to start/stop the controller; a toast component for WARN; feature-flag config file
- Read-only: session store, API client, Monk Mode hook

**ALLOWED**
- One new dependency for on-device face detection (bundle-size impact stated in report, lazy-loaded).

**FORBIDDEN**
- Sending/storing/persisting frames or audio in any form; logging image data; putting capture state in persisted stores; deciding session outcomes client-side; fabricating signals when the model or camera is unavailable (emit honest nulls); new UI beyond WARN toast + failure-reason text.

**SECURITY**
- Use the shared API client (credentials/CSRF included); never read or handle tokens directly; do not disable TLS/cookie behavior; no third-party telemetry; document in code that frames never leave the device.

**ACCEPTANCE**
- During an active session, devtools Network shows ONLY structured JSON on `/api/focus/signal` — no image data anywhere, in any request, log, or storage key.
- Sequence numbers are strictly monotonic per session across retries and tab switches.
- Deliberate violation (hide page beyond grace) → server fails the session → UI shows failure with reason. Recovery within grace → WARN toast clears → session continues.
- Camera permission denied → session still runs with degraded signals, no crash, honest nulls.
- Revoking camera mid-session degrades gracefully and stops all tracks.

**TESTS**
- Unit: emitter sequencing (gap healing, retry ordering), null-degradation mapping, policy-version gate.
- Integration (against dev server): happy path stream; duplicate-submit recovery after timeout; hidden-tab emission continues.
- Manual matrix: desktop, laptop, tablet, mobile — session survives tab switch, screen lock, network flap without false failure; console clean.
- E2E: one full session with WARN→recovery and one with WARN→fail.

**OUTPUT**
Report exactly: FILES CHANGED / WHAT CHANGED / WHY / TESTS RUN / BROWSER-DEVICE TESTS / API CHANGES (none expected beyond consumption) / SECURITY-PRIVACY IMPACT / REGRESSIONS CHECKED / KNOWN LIMITATIONS / NEXT RECOMMENDED TASK. Paste the network-tab audit result (request list proving no media leaves the device). Never claim "complete" without evidence.

---

## PROMPT 3 — Phase L: Learning domain core — schema, mastery, health, analyze_goal

**ROLE**
You are a backend engineer on Timberloop (Express + PostgreSQL). You implement exactly one bounded task: the deterministic Learning domain core. There is NO AI in this task — every computation is a fixed, documented, testable formula. AI-proposal plumbing comes in a later task; do not build it.

**CONTEXT**
- Existing: `goals`, `roadmaps`, `roadmap_nodes` tables (roadmap_nodes has title/description/order/parent_id/status/effort fields); `focus_sessions` with `roadmap_node_id`, `status`, `outcome`, `active_focus_seconds`; an append-only `domain_events` table with transactional emission; `SESSION_COMPLETED`/`SESSION_FAILED` events already fire with `roadmap_node_id` in the payload; auth middleware attaches `req.user`.
- User is authoritative over goals; nothing in this task may mutate user-entered goal fields except explicit user CRUD endpoints that already exist.

**TASK**
1. Migrations (additive): `roadmap_node_prerequisites` (node_id FK, requires_node_id FK, PK pair, CHECK node_id ≠ requires_node_id); `roadmap_nodes` + `observed_mastery REAL NOT NULL DEFAULT 0 CHECK 0..1`, `expected_mastery REAL NOT NULL DEFAULT 1 CHECK 0..1`; `assessments` (id uuid PK, roadmap_node_id FK, session_id FK nullable, score REAL CHECK 0..1, submitted_at); `user_learning_profiles` (user_id PK/FK, preferred_session_length_range jsonb, strong_domains jsonb, weak_domains jsonb, typical_success_duration_range jsonb, repeated_difficulty_topics jsonb, preferred_resource_type text null, best_performing_environment text null, updated_at); `goals` + `ai_assessment JSONB` (advisory metadata only).
2. `server/domain/learning/assessment.module.js`: `POST /api/assessments` (auth; validate node belongs to user's roadmap; score 0..1; optional session_id must belong to same user) → insert + emit `MASTERY_OBSERVATION_RECORDED`; subscriber to `SESSION_COMPLETED`/`SESSION_FAILED` that updates `observed_mastery` on the linked node: fixed formula `mastery' = clamp(mastery*0.9 + score_avg*0.1 * (outcome==='completed' ? 1 : 0.5), 0, 1)` — implement exactly, document above the function, never let AI vary it.
3. `server/domain/learning/profile.module.js`: recompute `user_learning_profiles` from event/table history (session outcome counts, duration distribution, per-domain assessment averages); emit `LEARNING_PROFILE_UPDATED`; expose `GET /api/learning-profile` (auth, own profile only).
4. `server/domain/learning/roadmap.module.js` additions: prerequisite graph integrity (reject cycles and self-references at write time; validate requires_node_id belongs to same roadmap); `GET /api/roadmaps/:id/health` → deterministic `{ progress_pct, consistency_pct, prerequisite_completeness_pct, pace_vs_deadline, bottlenecks: [node_id...], risk_level, evidence: {...underlying numbers for every field...} }` with the formula documented in code; `GET /api/roadmaps/:id/prerequisite-gaps` → nodes whose prerequisites are not yet satisfied for their position/status.
5. `server/domain/learning/goal.module.js` addition: `POST /api/goals/:id/analyze` → rule-based heuristic scoring producing `{ clarity, specificity, measurability, feasibility, deadline_completeness, prerequisite_completeness, scope, ambiguity, dependency_complexity, estimated_workload_hrs }` (each 0..1 except workload in hours), stored into `goals.ai_assessment` WITHOUT altering any user-entered column; emit `GOAL_AI_ASSESSMENT_RECORDED`. The heuristics must be plain, documented rules (e.g., measurability = presence of quantifiable terms/numbers/targets in title+description). State clearly in code comments that L2 may replace the heuristic backend with an AI-backed one behind the same contract.

**FILES**
- Create: `server/domain/learning/{assessment.module.js, profile.module.js, roadmap.module.js, goal.module.js}` (split files only if one exceeds ~300 lines), `server/migrations/NNN_learning_core.sql`
- Modify (minimal): route registration, event-name constants, session-event subscriber registration point
- Read-only: existing goal/roadmap/session services

**ALLOWED**
- Additive tables/columns/endpoints/events; read queries against existing tables.

**FORBIDDEN**
- Any AI/provider call; mutating user-entered goal fields from analyze; changing mastery/health formulas at runtime or per-request; touching Points/session state machine/auth; widening the violation enum; new dependencies.

**SECURITY**
- All routes auth + CSRF; ownership checks on every goal/roadmap/node/session reference (403 foreign resources); validate score ranges and UUIDs; parameterized queries only; never include other users' data in evidence payloads.

**ACCEPTANCE**
- Identical event history ⇒ byte-identical `observed_mastery` and health output (determinism).
- `analyze_goal` leaves every user-entered goal column untouched (test asserts field-by-field).
- Health response contains evidence numbers for every summary field.
- Cycle insertion into prerequisites is rejected with 400 and no partial write.
- Subscriber replay (processing the same `SESSION_COMPLETED` event twice) yields the same mastery value (idempotent).

**TESTS**
- Unit: mastery formula (uplift/decay/clamp), each analyze heuristic, cycle detection.
- Integration: POST /assessments happy + foreign-node 403 + malformed 400; health on seeded roadmaps (empty, partial, complete, overdue); prerequisite-gaps on a seeded graph; profile recompute from seeded session history.
- Determinism: same fixture run twice → identical outputs.
- Run the project's existing test runner; all suites green including pre-existing ones.

**OUTPUT**
Report exactly: FILES CHANGED / WHAT CHANGED / WHY / TESTS RUN (names + results) / DATABASE CHANGES / API CHANGES / SECURITY IMPACT / REGRESSIONS CHECKED / KNOWN LIMITATIONS / NEXT RECOMMENDED TASK. Include the documented formulas verbatim in the report. Never claim "complete" without test output pasted.

---

## PROMPT 4 — Phase L2: AI proposals — accept/reject endpoints + domain_events wiring

**ROLE**
You are a backend engineer on Timberloop (Express + PostgreSQL). You implement exactly one bounded task: the `ai_proposals` lifecycle and its accept/reject mutation gate, plus AI-Gateway tool wiring for roadmap generation. This is the ONLY code in the system permitted to turn AI output into domain mutation — and it does so exclusively through explicit user-approved endpoints.

**CONTEXT**
- Existing (from Phase L): Learning domain modules (goal/roadmap/assessment/profile); goals/roadmaps/roadmap_nodes with prerequisites + mastery; append-only `domain_events` with transactional emission; AI Gateway service already exists (provider-swappable, secrets server-side) and is the ONLY AI egress; `analyze_goal` already exists as read/compute-only.
- Invariants: AI never writes to Goals/Roadmap/Points/Achievements directly; every state-changing action emits its event in the SAME transaction as the mutation; the client is untrusted; user is the authority over roadmap changes.

**TASK**
1. Migration: `ai_proposals` (id uuid PK, user_id FK, goal_id FK, roadmap_id FK nullable, type TEXT CHECK IN ('CREATE_ROADMAP','REORDER_NODES','SPLIT_NODE','MERGE_NODES','MARK_DEPENDENCY','SUGGEST_MILESTONE','SUGGEST_NEXT_NODE','SUGGEST_RESOURCE','SUGGEST_REVISION','GOAL_MODIFICATION'), payload JSONB NOT NULL, reason TEXT NOT NULL, status TEXT CHECK IN ('pending','accepted','rejected') DEFAULT 'pending', created_at, resolved_at nullable). Index (user_id, status).
2. `server/domain/learning/proposal.module.js`:
   - `createPending(proposal)` — insert + emit `ROADMAP_PROPOSAL_CREATED` in one transaction.
   - `POST /api/proposals/:id/accept` — auth; ownership (403 foreign); status must be pending (409 if resolved — return the existing result, idempotent); RE-VALIDATE payload against CURRENT roadmap/goal state: stale (referenced nodes missing, roadmap replaced, version mismatch) → 409 `proposal_no_longer_applicable`, proposal stays pending, NO partial apply; valid → apply the diff via roadmap/goal module functions + emit `ROADMAP_MUTATED` + `ROADMAP_PROPOSAL_RESOLVED` (+ reuse existing `ROADMAP_GENERATED`/`ROADMAP_APPROVED`/`GOAL_UPDATED` names where they already apply) ALL in one transaction.
   - `POST /api/proposals/:id/reject` — same guards; sets rejected, emits `ROADMAP_PROPOSAL_RESOLVED`; mutates nothing else.
   - `GET /api/proposals?status=&user_id=` — auth; server IGNORES any user_id other than the authenticated user's; filterable by status.
3. `POST /api/roadmaps/:id/generate` — auth + ownership; build context ONLY from session outcomes, mastery, health, profile (assert: no focus-signal fields anywhere in the context object); call the AI Gateway with the `generate_roadmap` tool spec; validate the returned draft against a strict JSON schema (nodes, order, prerequisites, expected_mastery, reason); persist as pending `CREATE_ROADMAP` proposal; return 202 `{ proposal_id }`. Provider failure → honest 503 with no fabricated proposal. NO mutation of roadmaps here.
4. Tool registry in `intelligence.service.js`: register analysis tools (`analyze_roadmap`, `find_prerequisite_gaps`, `review_progress`, `detect_stagnation` — read-only, direct responses computed from L's deterministic data) and mutation tools (`generate_roadmap`, `suggest_next_node`, `reorder_nodes`, `split_node`, `merge_nodes`, `mark_dependency`, `suggest_revision`, `suggest_resource` — each returns a proposal id only). Registry must structurally enforce the two classes: a mutation tool whose handler returns anything other than `{ proposal_id }` fails validation; an analysis tool that writes anything fails validation. Mutation tools other than `generate_roadmap` may persist heuristic payloads without a provider call, but MUST still go through `createPending` — no exceptions.
5. Rate limit: `generate` and all AI analysis endpoints at 10 req/min per user.

**FILES**
- Create: `server/domain/learning/{proposal.module.js, intelligence.service.js}`, `server/migrations/NNN_ai_proposals.sql`
- Modify (minimal): route registration, event-name constants, AI Gateway tool registration point
- Read-only: roadmap/goal module application functions (extend them with explicit "apply diff" functions if needed — allowed, additive)

**ALLOWED**
- New table/endpoints/events; additive apply-diff functions in roadmap/goal modules; strict JSON-schema validation of AI output.

**FORBIDDEN**
- Any direct write to goals/roadmaps/nodes/points/achievements outside proposal resolution; applying AI output without a pending proposal row + explicit accept; letting analysis tools write; including focus-signal/face fields in Gateway context; committing events in a separate transaction from their mutation; new dependencies; touching session/points/auth code.

**SECURITY**
- All routes auth + CSRF + ownership; strict schema validation on every AI draft (reject unknown fields; size-limit payloads; reject payloads referencing other users' resources); rate limits per D6/D7; log proposal ids not payloads verbatim; provider keys stay server-side (never appear in responses or logs).

**ACCEPTANCE**
- generate → 202 proposal_id → accept → roadmap replaced/mutated exactly per payload, `ROADMAP_MUTATED` + `ROADMAP_PROPOSAL_RESOLVED` (and D5-named events) all present in `domain_events` with the same transaction marker; reject → zero domain mutation.
- Double-accept → single mutation; second call returns first result.
- Concurrent user edit between generate and accept → accept 409, roadmap unchanged, proposal still pending.
- A crafted payload referencing another user's node → rejected at validation, nothing applied.
- Gateway context audit: zero signal/face fields (test asserts on the context builder output).
- Provider down → 503, honest error, no proposal row with fabricated content.

**TESTS**
- Integration: full lifecycle (create/accept/reject/idempotent-reaccept/stale-accept); every proposal type's apply-diff function on seeded roadmaps; foreign-resource payloads rejected.
- Contract: registry classification tests (mutation tool returning a direct mutation fails; analysis tool writing fails).
- Transaction: force a failure after mutation inside accept → assert rollback of BOTH mutation and events (single-transaction proof).
- Rate limit: 11th AI call in a minute → 429.
- Run the project's existing test runner; all suites green including pre-existing ones.

**OUTPUT**
Report exactly: FILES CHANGED / WHAT CHANGED / WHY / TESTS RUN (names + results) / DATABASE CHANGES / API CHANGES / SECURITY IMPACT (explicitly: how the AI-mutation gate is enforced) / REGRESSIONS CHECKED / KNOWN LIMITATIONS / NEXT RECOMMENDED TASK. Paste the transaction-roll​back test output. Never claim "complete" without test output pasted.

---
*Execution order: Prompt 1 → 2 → 3 → 4. One agent per prompt, one phase at a time, per Deliverable 9. Open product/privacy decisions that gate shipping are in Deliverable 11.*
