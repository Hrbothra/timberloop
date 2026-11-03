# Deliverable 9: Migration Plan — Focus Integrity & Goal/Roadmap Intelligence

**Scope:** purely additive phases appended after the existing sequence (Phases 1–8). No restart, no migration of frozen behavior. Each phase names entry criteria, deliverables, exit criteria, rollback, and QA gates.

---

## 0. Hard prerequisites (must already be true from earlier phases)

These are *not* re-verified here — they are gate checks; if any is false, the phase does not start:

| # | Prerequisite | Source |
|---|---|---|
| P-1 | `domain_events` append-only store + transactional emission live | Phase 3 |
| P-2 | Idempotent session completion (`/session/complete` replay-safe) | Phase 3 |
| P-3 | Session state machine owns all terminal transitions (single writer per session) | Phase 3/4 |
| P-4 | Goals + roadmaps + roadmap_nodes tables live (D4 §3–5), sessions carry `roadmap_node_id` | Phase 6/7 |
| P-5 | AI Gateway exists as the only AI egress, provider-swappable, secrets server-side | Phase 7/8 |
| P-6 | Two-device pairing exists in the Focus domain (only needed for `paired_device_ok` signal; not a V1 launch blocker) | earlier phase |
| P-7 | Auth/CSRF/rate-limit middleware reusable on new routes | Phase 1/4 |

**Sequencing rationale:** Focus Integrity (K) does not depend on Learning (L) — but L's mastery model consumes `SESSION_COMPLETED/FAILED` events, so K/L can run in parallel *after* P-1..P-4, and L2 (AI proposals) additionally requires P-5. The two subsystems merge only at the session-outcome abstraction (ADR-019), which is why they share no phase.

---

## Phase K — Focus Integrity server core (signal ingest + policy + verdicts)

**Slot:** after Phase 8 (or parallel with L once P-1..P-3 hold). **No client changes in this phase** — signals can be exercised via test harness.

**Entry criteria:** P-1, P-2, P-3 verified.

**Deliverables:**
1. Migration: `focus_signals` (PK `(session_id, sequence)`, bounded per-session window per ADR-014), `session_integrity_events` (verdict, reason_code, class, evidence, policy_version).
2. `POST /focus/signal` — auth, ownership check, sequence monotonicity (ADR-015), idempotent redelivery, window enforcement, `FOCUS_SIGNAL_RECORDED` emission.
3. `policy.js` — pure `evaluate(signalWindow, sessionConfig) → { PASS | WARN | FAIL, reason_code, class, evidence }`, `POLICY_VERSION = "focus-policy-v1"`, all thresholds in `policy.config.js` (ADR-016).
4. `integrity.service.js` — FAIL → `SESSION_INTEGRITY_EVENT` in the same transaction; session state machine (existing, untouched) performs the actual `SESSION_FAILED` transition with `failure_reason = "focus_integrity_violation"`. Technical-class verdicts never fail sessions (ADR-016).
5. `GET /focus/policy-version` (public) — returns policy version + window/retention/grace constants.
6. Retention sweeper hooked into the existing scheduler: hard-delete `focus_signals` 24h post-terminal (ADR-014).
7. Rate limit: 30 req/min per session on `/focus/signal` (D7 addendum).

**Exit criteria:**
- Unit tests for `policy.js` as a truth table (PASS/WARN/FAIL × deliberate/technical × recovery-within-grace), zero DB, zero clock dependence (time injected).
- Integration test: replayed/out-of-order sequence → 409 + no `last_seen` advance; redelivery → 200 no-op.
- Integration test: deliberate FAIL verdict → `SESSION_FAILED` row + both events in one transaction; no duplicate fail on second FAIL.
- Retention test: synthetic old signals deleted by sweeper; integrity events survive.

**Rollback:** policy module is feature-flagged (`FF_FOCUS_INTEGRITY=off` → ingest returns 200 and buffers nothing, no verdicts emitted); migrations are additive tables, dropped only after a soak period.

**QA gates:** BUILD → START → harness-interact (scripted signal streams) → happy path (steady PASS stream, session completes normally) → failure path (deliberate violation stream → session fails with evidence) → refresh/retry path (duplicate + reordered signals) → CHECK DB (rows, events, retention) → VERIFY result. Console/network clean.

---

## Phase K2 — Client V1 capture + emission

**Slot:** immediately after K. **Entry criteria:** K exit criteria met.

**Deliverables:**
1. `integrityCapture.js` (client, behind feature flag + permission gate): camera → frame → on-device model (face present/count, head pose validity, eye openness, coarse liveness flag) → local buffer; **frames never leave the device, never enter Zustand, never hit storage** (Invariant 1).
2. `signalEmitter.js`: batches into `FOCUS_SIGNAL` every 5–10s, monotonically increasing per-session sequence, retry-with-backoff on network failure, sequence gaps self-heal on reconnect (ADR-015's late window); reads `GET /focus/policy-version` at session start and refuses to run if the major version mismatches (client/server alignment).
3. Visibility/fullscreen/connection listeners (existing Monk Mode hook reuse) mapped into the same signal schema — one emitter, not two.
4. Session UI: WARN toast + grace countdown on `SESSION_INTEGRITY_EVENT` WARN; failure screen shows reason_code in plain language. No other UI.
5. Camera permission is **opt-in per session**, with a documented no-camera mode (signals degrade to visibility/fullscreen/connection only — policy V1 already handles null face fields; ADR-016 config).

**Exit criteria:**
- Browser audit (devtools): zero frame data in network tab — only structured JSON on `/focus/signal`; zero `userMedia` streams persisted anywhere; memory profile shows frame buffers released.
- Grace-period UX verified end-to-end: violation → WARN toast → recovery within 30s → session continues; no recovery → server-initiated failure rendered correctly.
- Desktop + laptop + tablet + mobile: emitter survives tab switch, screen lock, network flap (gap ≤ late window) without false failure.
- Client emits signals even when tab is hidden (visibilitychange-timed, not rAF-dependent) — otherwise policy can't distinguish hidden-tab violation from emitter death.

**Rollback:** client flag off → capture + emitter inert; server tolerates sessions with zero signals (staleness policy unchanged).

**QA gates:** full D9 matrix per device class, plus privacy checklist (network inspection, storage inspection, permission revoke mid-session → graceful degradation, not crash).

---

## Phase L — Learning domain core (deterministic, no AI)

**Slot:** parallel with K after P-1..P-4. **No AI in this phase.**

**Deliverables:**
1. Migrations: `assessments` (score, `roadmap_node_id`, `session_id` nullable, submitted_at), `user_learning_profiles`, `roadmap_nodes` additions — `prerequisites` via `roadmap_node_prerequisites` join table (explicit graph, not just tree order) and `observed_mastery`/`expected_mastery` columns (ADR-018). `goal.ai_assessment` JSONB column (advisory metadata only).
2. `assessment.module.js`: `POST /assessments` (ownership-checked, score validated), `MASTERY_OBSERVATION_RECORDED` emission; subscriber to `SESSION_COMPLETED`/`SESSION_FAILED` (already carries `roadmap_node_id` — P-4) feeding mastery updates. Formula fixed + documented (ADR-018).
3. `profile.module.js`: `user_learning_profiles` computed from event history (session outcomes, durations, assessment scores) — server-computed, never AI-authored; `LEARNING_PROFILE_UPDATED` emission; `GET /learning-profile`.
4. `roadmap.module.js` additions: prerequisite graph integrity (no cycles, no self-refs), `GET /roadmaps/:id/health` — deterministic formula returning progress %, consistency %, prerequisite-completeness %, pace vs deadline, bottleneck nodes, risk level **each with the underlying numbers inline** (ADR-018); `GET /roadmaps/:id/prerequisite-gaps`.
5. `goal.module.js`: `POST /goals/:id/analyze` — computes `ai_assessment` advisory JSON (rule-based heuristics in this phase; AI-backed in L2) and stores it **without** touching user-entered fields; `GOAL_AI_ASSESSMENT_RECORDED`.

**Exit criteria:**
- Mastery determinism test: identical event history → identical `observed_mastery` byte-for-byte, no AI in the loop.
- Health formula test: synthetic roadmaps covering each axis; evidence fields present in every response.
- Graph integrity test: cycle insertion rejected; prerequisite gap report correct on seeded graph.
- Analyze-goal test: user fields untouched after analysis (field-by-field diff in test).

**Rollback:** additive tables/columns; new GET endpoints flag-disabled; subscriber unregisters cleanly.

**QA gates:** BUILD → START → interact via seeded fixtures → happy path (assessments + sessions → mastery + health + profile update) → failure path (foreign node id → 403; malformed score → 400) → refresh (idempotent subscriber replays) → CHECK DB → VERIFY.

---

## Phase L2 — AI proposals + Gateway tools (the mutation gate)

**Slot:** after L **and** P-5. **Entry criteria:** L exit criteria + Gateway operational + provider config in server env only.

**Deliverables:**
1. Migration: `ai_proposals` (ADR-013 schema — type enum, payload JSONB, reason, status, resolved_at).
2. `proposal.module.js`: insert-pending + `ROADMAP_PROPOSAL_CREATED` in one transaction; `POST /proposals/:id/accept|reject` — ownership, re-validation against *current* roadmap state (stale → 409, no partial apply), the actual domain mutation via `roadmap.module` + `ROADMAP_MUTATED` + `ROADMAP_PROPOSAL_RESOLVED` in one transaction, idempotent resolution (ADR-013 rules 1–5); `GET /proposals?status=&user_id=` (foreign `user_id` ignored server-side).
3. `POST /roadmaps/:id/generate` → AI draft via Gateway → proposal row → `{ proposal_id }` 202. No mutation.
4. `intelligence.service.js` tool registry (ADR-019): analysis tools direct-respond; mutation tools return proposal ids only; registry structurally forbids a tool being both. Gateway context built from outcomes/mastery/health/profile only — **never** from focus signals (ADR-019).
5. Rate limits: AI endpoints 10 req/min per user (D7 addendum).
6. Optional L2.1 (only if capacity remains): swap analyze_goal heuristic backend for AI-backed assessment output, same advisory contract.

**Exit criteria:**
- End-to-end test: generate → pending proposal → accept → roadmap mutated + both events + `ROADMAP_GENERATED`/`ROADMAP_APPROVED` (D5 names) observable; reject → nothing mutated.
- Concurrency test: user edits roadmap between generate and accept → accept returns 409, no partial mutation, proposal still pending.
- Idempotency test: double-accept → single mutation, second call returns first result.
- Structural test: mutation tool returning a direct mutation (not a proposal id) fails the registry contract test.
- Provider-failure test: provider down → analyze tools return honest degradation, mutation tools return no proposal; **no** fabricated roadmap.
- AI context leak test: assert Gateway request payloads contain zero signal/face fields.

**Rollback:** proposal endpoints flag-off; pending proposals remain rows (no data loss); deterministic L endpoints unaffected.

**QA gates:** full matrix including the D6 contract — every L2 endpoint exercised happy + failure + refresh; DB inspected for proposals/events parity (every accepted proposal has matching `ROADMAP_MUTATED`); network tab shows no provider keys anywhere.

---

## Phase K3/L3 — soak, retention audit, and V2 gate (thin, shared)

**Deliverables:** 7-day soak on integrity verdict precision (WARN/FAIL vs. recovered-within-grace ratio), retention sweeper audit, decision-register items D-1/D-2 confirmed from real data, V2 tier work plan written or explicitly deferred.

**Exit criteria:** report produced; register updated; no schema changes.

---

## Summary timeline

| Phase | Depends on | Ships | Risk |
|---|---|---|---|
| K | P-1..P-3 | ingest + policy + verdicts, server-only | low — flaggable, no UI |
| K2 | K | client capture + emission + UX | medium — permissions/devices |
| L | P-1..P-4 | deterministic learning core | low — additive, no AI |
| L2 | L + P-5 | proposals + AI tools + gate | medium — AI/provider + concurrency |
| K3/L3 | K2 + L2 | soak + register confirmation | low |

**Order within each phase:** migration → service → events → endpoints → tests → QA matrix → report (D10 format). No phase starts all four subsystem tracks simultaneously; each is bounded and separately verifiable.

---
*Prompt packages for K, K2, L, and L2 are Deliverable 10. Open implementation decisions are Deliverable 11.*
