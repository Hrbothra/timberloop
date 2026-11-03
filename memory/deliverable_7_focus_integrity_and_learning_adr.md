# Deliverable 7: ADR — Focus Integrity & Goal/Roadmap Intelligence

**Status:** Ratified — extends the frozen architecture (D1–D6). Additive only. No prior decision is re-opened.

---

## ADR-011: Focus Integrity is a **submodule of the Focus domain**, not a new domain

**Decision.** `focus-integrity/` lives *inside* the Focus domain as a colocated module:

```
server/domain/focus/
├── session.service.js        (existing — owns session state machine, unchanged)
├── integrity/
│   ├── signal-ingest.service.js   # POST /focus/signal ingestion + sequence control
│   ├── policy.js                  # pure function (signals[], config) → verdict
│   ├── policy.config.js           # POLICY_VERSION "focus-policy-v1", tunables
│   └── integrity.service.js       # applies verdicts to the session state machine
```

**Why not a separate domain:**
1. The only mutable state Focus Integrity can touch is the focus session itself. A separate domain would need to call Focus to fail a session — a synchronous cross-domain write that inverts the frozen dependency rule (specialists are called *by* the domain, never the reverse; only events and knowledge cross boundaries).
2. The signals are a Monk Mode concern already handled inside Focus (`SESSION_VIOLATION_OCCURRED`, `session_violation_events` in D4). Focus Integrity is that mechanism upgraded from "loose events + human-written policy" to "versioned deterministic policy over structured signals" — same domain, better engineering.
3. The event contract confirms it: the brief mandates `SESSION_INTEGRITY_EVENT` — a session-prefixed event consumed *by* Focus, not emitted *by* a peer.

**What Focus Integrity never owns:** session lifecycle, Points, elapsed-time math (it may *request* a fail; the session state machine performs the transition — one writer per aggregate).

**Consequence:** cross-domain link to Learning is via the existing `SESSION_COMPLETED` / `SESSION_FAILED` events, which already carry `roadmap_node_id` (D5 payload). No new coupling. **Focus Integrity V2/V3 stay inside the same module** — no boundary change, only new signal types and richer policy versions.

---

## ADR-012: Goal/Roadmap/Assessment/Learning-Profile = **one "Learning" domain** with four modules

**Decision.** A single bounded context `server/domain/learning/`:

```
server/domain/learning/
├── goal.module.js            # goals CRUD + analyze_goal (advisory ai_assessment)
├── roadmap.module.js         # roadmaps, nodes, prerequisite graph, health computation
├── assessment.module.js      # assessments + observed_mastery (deterministic, no AI)
├── profile.module.js         # user_learning_profiles (computed from event history)
├── proposal.module.js        # AIProposal lifecycle (create/accept/reject) — the ONLY
│                             # mutation path for AI-derived roadmap/goal changes
└── intelligence.service.js   # AI Gateway adapter: tools listed in the brief
```

**Why one domain, not four:**
1. **Shared consistency scope.** `observed_mastery` (Assessment) feeds Roadmap health and `suggest_next_node` (Roadmap) and `weak_domains` (Profile). Four domains would synchronize four projections of one dataset via events; one domain computes it once, server-side, deterministically.
2. **Single write gate.** The architectural guarantee "AI never writes directly to Goals, Roadmap, Points, Achievements" is enforced in exactly one place — `proposal.module.js`. Splitting domains multiplies the audit surface for the most safety-critical invariant in this subsystem.
3. **Scale honestly.** This is a bounded set of tables in a single Postgres schema in a single deployable; domain boundaries here buy auditability, not independent scaling. A future split (if any module needs its own store/traffic profile) extracts cleanly because all cross-module reads go through module interfaces, and cross-domain behavior (Points, Focus) already travels only via events.
4. **Coherence with the brief's invariants.** User authority over goals, auditable roadmap changes, deterministic health formulas — all are properties of the *aggregate*, not of individual modules.

**Internal rule:** modules may not import each other's persistence directly; they call module interfaces or subscribe to Learning's own module events. The cross-subsystem contract with Focus remains event-level only.

---

## ADR-013: `ai_proposals` is a new, separate table — distinct from `ai_coach_interactions`

**Decision.** Add `ai_proposals` (schema in the updated D4 addendum; ADR-012's proposal module owns it). `ai_coach_interactions` (D4 §19) remains what it is: a log of conversational Coach suggestions.

**Rationale:** D4's `ai_coach_interactions` has no payload, no status enum, no resolution endpoint, and no mutation semantics — it is a diary. The brief requires a stateful, auditable, *resolvable* artifact: `AIProposal { status: pending|accepted|rejected, resolved_at }` where **only** `POST /proposals/:id/accept|reject` performs the domain mutation. Conflating them would retrofit write authority onto a log table.

**Binding rules:**
1. Every AI tool call that *would* change Goal/Roadmap state inserts one `ai_proposals` row **and** emits `ROADMAP_PROPOSAL_CREATED` (v2.0.0 envelope) — in the same transaction as the insert.
2. `ai_assessment` on a goal (clarity, specificity, measurability, feasibility, workload estimate…) is **advisory metadata only** — stored under `goal.ai_assessment`, never overwriting user-entered fields, and needs no proposal row (read/compute-only tool per the brief).
3. `accept` re-validates the proposal payload against the *current* roadmap/goal state at resolution time. If the referenced nodes no longer exist or the payload no longer applies (concurrent user edit), the endpoint returns `409 proposal_no_longer_applicable` — it does **not** partially apply, and it does **not** silently reject.
4. Resolution is idempotent: resolving an already-resolved proposal returns the existing result (200, no double mutation).
5. Every `accept`/`reject` writes `ROADMAP_PROPOSAL_RESOLVED` and, on accept, the concrete domain event(s) (`ROADMAP_MUTATED`, `GOAL_UPDATED`) **in the same transaction** as the mutation itself (Invariant 5). No outbox lag between mutation and event: proposal resolution is deliberately synchronous.

---

## ADR-014: Signal retention — 24-hour rolling window, then aggregate-or-delete

**Decision.** `focus_signals` rows are session-keyed raw evidence retained **24 hours** post-session, then deleted; only the `session_integrity_events` (verdict + evidence) persist permanently.

**Rationale:** Invariant 1 forbids persisting raw media but does not require persisting raw signals forever. The brief requires an *explicit* retention window. 24h is the minimum needed for: (a) temporal analysis during a session's grace windows, (b) same-day dispute ("my session failed at 14:02 — why?"), (c) policy debugging during V1. Beyond that, the permanent `SESSION_INTEGRITY_EVENT` record is the audit trail.

**Mechanics:** the retention window is *capped* even while live — `focus_signals` is a bounded per-session window (config `signal_window_max_rows`, default 256), older rows dropped FIFO as new ones arrive; a post-terminal sweeper hard-deletes any leftovers after 24h ( piggybacks the existing `scheduler.js` reaper pattern). Both limits are documented in `/focus/policy-version` output so the client cannot assume permanent storage.

**Deleted signal types are non-recoverable** — accepted trade-off; the verdict event carries its own evidence summary (triggering signals, verdict, reason code), which is what audits actually consume.

---

## ADR-015: Replay/out-of-order protection — server-side monotonic sequence per session

**Decision.** `focus_signals` PK = `(session_id, sequence)`. The server:
- rejects `sequence ≤ last_seen` for that session → `409 signal_sequence_replayed` (replay);
- accepts `sequence = last_seen + 1` (normal path) and `sequence > last_seen + 1` only within a bounded `LATE_SIGNAL_WINDOW` (default: 2 sequences / 60s) — a mobile network can reorder across carriers; a *persistent* gap beyond the window is itself a technical-degradation signal and triggers the connection-lost path, not an error;
- never advances `last_seen` for rejected signals.

**Rationale:** Invariant 3 requires a deterministic policy function; determinism starts with a total order the server controls. Client timestamps are advisory (`timestamp_client` recorded for forensics, never used for ordering). Idempotency: a redelivered identical `(session_id, sequence)` is a no-op returning 200 — the brief's "idempotent by sequence."

---

## ADR-016: Verdict → session outcome policy (technical vs deliberate)

**Decision.** The policy function is pure and versioned (`POLICY_VERSION = "focus-policy-v1"`):

```
evaluate(signalWindow, sessionConfig) →
  { status: PASS | WARN | FAIL,
    reason_code,           // e.g. FACE_ABSENT, MULTIPLE_FACES, POSE_INVALID, EYES_CLOSED_SUSTAINED,
                           //      PAGE_HIDDEN, FULLSCREEN_EXIT, SIGNALS_MISSING
    class,                 // "deliberate" | "technical"
    evidence: [ { signal, observed, threshold, first_seen, last_seen } ] }
```

- **Technical** (`connection_ok=false`, `SIGNALS_MISSING`, no signals received): never fails a session directly. It *pauses* integrity evaluation; the existing session-staleness policy (scheduler auto-fail of stale sessions) remains the sole technical-failure authority. A transient network drop must not destroy 40 minutes of real work.
- **Deliberate** (`page_visible=false`, `fullscreen` exited in monk mode, `face_count>1`, sustained `face_present=false`): WARN → grace period (`grace_period_seconds`, default 30, monk-mode-configurable) → if no *recovery* signal (the condition clearing) arrives within the window → `SESSION_INTEGRITY_EVENT` with `status=FAIL` → Focus session state machine fails the session with `failure_reason="focus_integrity_violation"`.
- Sustained multi-strike: N consecutive FAIL-class verdicts within `violation_streak_window` (default 3) fail immediately without further grace.
- The **client-side ML model never decides anything** (Invariant 3): it only classifies frames into the signal fields; all verdicts, all outcomes, all transitions are server-computed.

**Rationale:** mirrors the existing Monk Mode policy dichotomy already present in `failure_reason` enums (D5), just with evidence. Grace period + recovery keeps false-positive cost acceptable (lights turning off, a cat crossing the desk) while keeping the policy auditable: every verdict carries `evidence[]` and the `POLICY_VERSION` that produced it.

---

## ADR-017: Biometric scope for V1 — **face signals are behavioral presence, not identity**

**Decision.** V1 ships face *presence / count / pose / eye-openness* as behavioral session-discipline signals. **No face embeddings, no 1:1 identity enrollment, no biometric template storage in V1.**

**AMENDMENT (decision register ratification):** enrollment is now **in scope for V2**, per the ratified register. This does not change V1: no enrollment code exists in Phases K/K2/L/L2, and the V2 enrollment phase is blocked until the compliance gate in the register passes (legal basis, explicit consent, embedding encryption at rest, user-facing deletion with verified propagation, embedding retention limit, written accuracy/false-positive validation report). The V1 tiering below is unchanged; V2 tier work now carries that gate as its first entry criterion.

**Consequence:** `liveness_confidence` in V1 is a coarse client-side flag (null on unsupported devices), sufficient for V1 policy; V2's PAD/replay-detection upgrades do not change the data model, only populate the field with better numbers — the tiering is genuinely additive.

---

## ADR-018: Assessment → mastery → health, all deterministic

**Decision.** `observed_mastery` on a node = server-computed rolling function of linked Assessment scores + linked session outcomes (completed → uplift, failed → mild decay), formula fixed and documented in `roadmap.health.formula` — **not AI-generated per call.** Roadmap health (progress %, consistency %, prerequisite completeness %, pace vs deadline, bottlenecks, risk) is a pure server-side computation over node/mastery/session data; every health response carries the underlying numbers *alongside* any summary so the client renders evidence, not an opaque score. The AI may *read* health and mastery; it may never *write* either.

**Rationale:** Invariant 3 of the brief ("deterministic and documented, not model-generated per call") and the frozen architecture's "AI proposes / never silently mutates." This also keeps `GET /roadmaps/:id/health` cheap, cacheable, and testable without an AI provider.

---

## ADR-019: AI Gateway scope for these subsystems — two adapters, one tool registry

**Decision.** `intelligence.service.js` registers tools in a single registry consumed by the existing AI Gateway: *analysis tools* (read-only, direct response: `analyze_goal`, `analyze_roadmap`, `find_prerequisite_gaps`, `review_progress`, `detect_stagnation`) and *mutation tools* (return a proposal id, never apply: `generate_roadmap`, `suggest_next_node`, `reorder_nodes`, `split_node`, `merge_nodes`, `mark_dependency`, `suggest_revision`, `suggest_resource`, `generate_practice`, `generate_recall_questions`). The registry enforces the classification — a tool cannot be both. Provider calls happen only behind the Gateway (secrets server-side, provider swappable per frozen architecture); the Gateway never sees Focus Integrity signals — context for Learning tools is built **only** from session *outcomes* (pass/fail, duration, mastery delta), never from `focus_signals` content.

---

## ADR-020: Two-device pairing is *not* part of Focus Integrity V1

**Decision.** `paired_device_ok` exists in the signal schema (nullable) and is consumed by policy only when a pairing exists; device-pairing machinery (code generation, join, heartbeat) remains a Focus-domain concern from the earlier phases and is a hard prerequisite *only* for the paired-device signal, not for V1 launch. V1 policy treats `paired_device_ok = null` as "no pairing, not a violation."

**Rationale:** keeps the V1 cutline honest (Decision Register item on scope) without reshaping the schema later.

---

## Event model addendum (extends D5 — no prior event is redefined)

New events, all on the v2.0.0 envelope (`event_id`, `occurred_at`, `version`, `payload`), same event-store persistence rules as D5:

| Event | Emitted by | Consumed by |
|---|---|---|
| `FOCUS_SIGNAL_RECORDED` | Focus Integrity (signal ingest) | Focus Integrity policy buffer; Audit; **not** persisted beyond retention window |
| `SESSION_INTEGRITY_EVENT` | Focus Integrity (policy verdict: PASS/WARN/FAIL + evidence) | Focus session state machine (warn/grace/fail); Notification (client toast); Audit |
| `GOAL_AI_ASSESSMENT_RECORDED` | Learning (goal.module via analyze_goal) | Audit; AI Gateway context builder |
| `ROADMAP_PROPOSAL_CREATED` | Learning (proposal.module) | Notification (review prompt); Audit; AI Gateway context |
| `ROADMAP_PROPOSAL_RESOLVED` | Learning (proposal.module — accept/reject) | Audit; AI Gateway context |
| `ROADMAP_MUTATED` | Learning (roadmap.module — the actual mutation on accept) | Achievement (roadmap achievements); Stats; AI Gateway context |
| `MASTERY_OBSERVATION_RECORDED` | Learning (assessment.module; consumes `SESSION_COMPLETED`/`SESSION_FAILED` + assessments) | Learning roadmap health; Profile; AI Gateway context |
| `LEARNING_PROFILE_UPDATED` | Learning (profile.module) | AI Gateway context; Audit |

Unchanged and reused: `SESSION_COMPLETED` / `SESSION_FAILED` (D5 — already carry `roadmap_node_id`, the entire cross-subsystem link), `SESSION_VIOLATION_OCCURRED` (technical-class events reuse it), `GOAL_CREATED`/`GOAL_UPDATED`, `ROADMAP_GENERATED`/`ROADMAP_APPROVED`/`ROADMAP_NODE_COMPLETED` (D5 names — proposal acceptance *drives* these; it does not replace them).

D3's `SessionViolationEvent.type` enum gains no new values; integrity evidence lives in `session_integrity_events`, not by widening the violation enum.

---

## API contract addendum (appends to D6 — no existing endpoint changes)

All under `/api`, auth required unless noted, same error shape, same CSRF rule as D6.

| Method | Endpoint | Notes |
|---|---|---|
| POST | `/focus/signal` | Ingest `FOCUS_SIGNAL`; idempotent by `(session_id, sequence)`; 409 on replay |
| GET | `/focus/policy-version` | Public. Returns `{ policy_version, signal_window, retention_hours, grace_period_seconds }` for client/server alignment |
| POST | `/goals/:id/analyze` | Read/compute-only; records `ai_assessment`; **no proposal row** |
| POST | `/roadmaps/:id/generate` | Returns `{ proposal_id }` (202); does NOT mutate |
| GET | `/roadmaps/:id/health` | Deterministic health + evidence |
| GET | `/roadmaps/:id/prerequisite-gaps` | Read-only report |
| POST | `/proposals/:id/accept` | **The only mutation path for AI proposals**; re-validates; idempotent |
| POST | `/proposals/:id/reject` | Same semantics, status=rejected |
| GET | `/proposals?status=&user_id=` | List; `user_id` must equal authenticated user (server ignores foreign values) |
| POST | `/assessments` | Submit score for a node; ownership-checked |
| GET | `/learning-profile` | Read-only, server-computed |

Rate limits (extends D6's table): `/focus/signal` 30 req/min per session (interval is 5–10s; headroom for retries); AI endpoints (analyze/generate) 10 req/min per user.

---

## Explicit non-goals (unchanged by this ADR)

Raw video/audio never leaves the device; no webcam/mic surveillance; no AI vision cheating detection; AI never owns Points, rank, auth, permissions, penalties, or final session validity; no biometric enrollment in V1; no new XP anywhere. Focus Integrity is session discipline, not surveillance, and the client never decides an outcome.

---
*This ADR extends the frozen architecture. Deliverable 8 (updated target diagram), 9 (migration plan), 10 (bounded agent prompts), and 11 (decision register) follow.*
