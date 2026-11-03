# Deliverable 8: Updated Target System Diagram

**Scope:** adds Focus Integrity (ADR-011, Focus submodule) and Goal/Roadmap Intelligence (ADR-012, Learning domain) to the frozen target architecture (D2). Everything not marked **NEW** is unchanged from D2/D3/D4/D5/D6.

---

## 1. Full target system (post Phase K2 / Phase L2)

```
                                   ┌──────────────────────────────────────────────────────┐
                                   │                 CLIENT (React SPA)                    │
                                   │  Zustand = UI/transient state only (frozen rule)      │
                                   │                                                       │
                                   │  ┌───────────┐   ┌───────────────────────────────┐   │
                                   │  │ Session UI │  │ NEW  Integrity Capture (V1)   │   │
                                   │  │ Timer/Monk │  │ camera → frame → client ML:   │   │
                                   │  └─────┬─────┘   │ face/pose/eyes/liveness flags │   │
                                   │        │         │ raw video NEVER leaves device │   │
                                   │        │         └──────────────┬────────────────┘   │
                                   │        │    signals only:       │ every 5–10 s        │
                                   │        │    (session_id, seq,   │                     │
                                   │        │     structured JSON)   ▼                     │
                                   └────────┼────────────────────────────────────────────────┘
                                            │            │
                                            │ /api       │ POST /focus/signal      POST /assessments
                                            │            │ GET  /focus/policy-version
                                            ▼            ▼            POST /proposals/:id/accept|reject
        ┌───────────────────────────────────────────────────────────────────────────────────────────────┐
        │                                  EXPRESS BACKEND (single deployable)                          │
        │                                                                                               │
        │  ┌────────────┐   Auth/CSRF/Rate-limit middleware (unchanged)                                  │
        │  └────────────┘                                                                               │
        │                                                                                               │
        │  ┌───────────────────────────── DOMAIN BOUNDARIES (frozen) ──────────────────────────────┐   │
        │  │                                                                                       │   │
        │  │  FOCUS DOMAIN                         LEARNING DOMAIN (NEW)                           │   │
        │  │  ┌───────────────────────────┐       ┌──────────────────────────────────────────┐    │   │
        │  │  │ session.service.js        │       │ goal.module.js        (D3 Goal)          │    │   │
        │  │  │  session state machine    │       │ roadmap.module.js     (D3 Roadmap)       │    │   │
        │  │  │  one writer per session   │       │ assessment.module.js  (NEW, ADR-018)     │    │   │
        │  │  └──────────▲────────────────┘       │ profile.module.js     (NEW, computed)    │    │   │
        │  │             │ verdict only           │ proposal.module.js    (NEW, ADR-013)     │    │   │
        │  │  ┌──────────┴────────────────┐       │  ── the ONLY mutation path for AI ──     │    │   │
        │  │  │ NEW focus-integrity/      │       │ intelligence.service.js (tool registry)  │    │   │
        │  │  │ (ADR-011, submodule)      │       └──────────────┬───────────────┬───────────┘    │   │
        │  │  │ signal-ingest.service.js  │                      │               │                │   │
        │  │  │ policy.js  (pure, v1)     │                      │               │ AI tools       │   │
        │  │  │ policy.config.js          │                      │               ▼                │   │
        │  │  │ integrity.service.js      │       ┌──────────────┴───────────────────────┐        │   │
        │  │  └──────────┬────────────────┘       │        AI GATEWAY (frozen)           │        │   │
        │  │             │                        │  advisory-only · provider-swappable  │        │   │
        │  │             │                        │  secrets server-side (frozen rule)   │        │   │
        │  │             │                        │  NEVER sees focus signals            │        │   │
        │  │             │                        └──────────────────────────────────────┘        │   │
        │  │  ┌───────────────────────────────────────────────────────────────────────────────┐    │   │
        │  │  │  OTHER FROZEN DOMAINS: Points · Achievements · Forest · Shop · Ranked · Notes │    │   │
        │  │  └───────────────────────────────────────────────────────────────────────────────┘    │   │
        │  └───────────────────────────────────────────────────────────────────────────────────────┘   │
        │                                                                                               │
        │  ┌──────────────────────────── EVENT BROKER (frozen, D5) ──────────────────────────────┐     │
        │  │  append-only event_store · transactional emission · projectors                      │     │
        │  │  existing: SESSION_COMPLETED/FAILED (carries roadmap_node_id) · POINTS_AWARDED ·    │     │
        │  │            TREE_PLANTED · ACHIEVEMENT_UNLOCKED · RANKED_ENTRY_UPDATED · GOAL_*      │     │
        │  │  NEW (D7 addendum): FOCUS_SIGNAL_RECORDED · SESSION_INTEGRITY_EVENT ·               │     │
        │  │            GOAL_AI_ASSESSMENT_RECORDED · ROADMAP_PROPOSAL_CREATED/RESOLVED ·        │     │
        │  │            ROADMAP_MUTATED · MASTERY_OBSERVATION_RECORDED · LEARNING_PROFILE_UPDATED│     │
        │  └──────────────────────────────────────────────────────────────────────────────────────┘     │
        └───────────────────────────────────────────────────────────────────────────────────────────────┘
                     │                                          │
                     ▼                                          ▼
        ┌──────────────────────────┐              ┌──────────────────────────────────────┐
        │  POSTGRESQL (frozen D4)  │              │  AI PROVIDER (swappable, frozen)     │
        │  + NEW tables:           │              │  behind Gateway; key never in client │
        │   focus_signals          │              └──────────────────────────────────────┘
        │     (24h window, ADR-14) │
        │   session_integrity_events│
        │   ai_proposals (ADR-13)  │
        │   assessments            │
        │   user_learning_profiles │
        │   goal.ai_assessment col │
        │   roadmap_nodes.prereqs  │
        │     + observed_mastery   │
        └──────────────────────────┘
```

---

## 2. New flow A — Focus Integrity pipeline (Invariants 1–3, ADR-011/014/015/016)

```
 CLIENT (on-device only)                      SERVER (Focus domain · focus-integrity submodule)
 ─────────────────────────                    ─────────────────────────────────────────────────
 camera frames
   → quality gate
   → face detect / pose / eyes / liveness     POST /focus/signal
   → FOCUS_SIGNAL {session_id, sequence,  ──▶  1. authenticate (ff_session cookie)
      signals{...}, model_version}             2. authorize session ownership
                                               3. sequence check vs (session_id, sequence) PK
                                               4. persist signal (bounded window; 24h TTL)
   raw video/audio NEVER                       5. emit FOCUS_SIGNAL_RECORDED
   transmitted or stored  ── ✕ ──▶             6. policy_v1(signals[], config)
                                                  → PASS | WARN{grace 30s} | FAIL{reason,evidence}
                                               7. FAIL ⇒ SESSION_INTEGRITY_EVENT (same tx)
                                               8. session.service applies transition (one writer)
                                                  · deliberate FAIL + no recovery  → SESSION_FAILED
                                                    (failure_reason = focus_integrity_violation)
                                                  · technical (conn lost, no signals) → staleness
                                                    scheduler owns it — NOT the policy
 client never computes outcome ── ✕ ──▶       client ML NEVER decides (Invariant 3)
```

## 3. New flow B — AI proposal lifecycle (Invariants 4–5, ADR-013/018/019)

```
 CLIENT                LEARNING DOMAIN (proposal.module)            AI GATEWAY          PROVIDER
 ──────                ──────────────────────────────────           ──────────          ────────
 POST /roadmaps/:id/generate ──▶ intelligence.service.generate_roadmap() ──▶ provider ──▶ draft
                                 │ (context = outcomes/mastery ONLY)
                                 ▼
                        INSERT ai_proposals {status:pending, payload, reason}
                        + ROADMAP_PROPOSAL_CREATED            ── same transaction (Invariant 5)
                                 ▼
                        return {proposal_id}  (202 — nothing mutated)
                                 ▼
 user reviews ──▶ POST /proposals/:id/accept
                                 ▼
                        re-validate payload vs CURRENT roadmap state
                        ├─ stale ──▶ 409 proposal_no_longer_applicable (no partial apply)
                        └─ valid ──▶ mutate roadmap/nodes (roadmap.module)
                                     + ROADMAP_MUTATED
                                     + ROADMAP_PROPOSAL_RESOLVED      ── same transaction
                                                              idempotent on resolve
 ai_assessment (analyze_goal): compute + store advisory JSON, GOAL_AI_ASSESSMENT_RECORDED;
 never overwrites user fields; NO proposal row (read/compute-only tool)
```

## 4. New flow C — the cross-subsystem link (kept deliberately thin)

```
 FOCUS DOMAIN                          LEARNING DOMAIN
 ────────────                          ───────────────
 SESSION_COMPLETED / SESSION_FAILED    assessment.module + profile.module (subscribers)
   {roadmap_node_id, outcome,    ──▶    ├─ + POST /assessments scores
    duration, points}                    ├─ → observed_mastery(node)   (deterministic, ADR-018)
                                         ├─ → roadmap health           (deterministic + evidence)
                                         ├─ → user_learning_profile    (computed, not AI-authored)
                                         └─ → AI Gateway context for suggest_next_node /
                                              suggest_revision / review_progress
 AI sees outcomes & mastery ONLY. Focus signals/face data NEVER cross this boundary.
```

---

## 5. What did NOT change (frozen architecture compliance)

- Single Node deployable, Express + PostgreSQL, no microservices, no event streaming platform.
- Zustand holds UI state only; authoritative Points/session/forest state stays server-side.
- Points = focus minutes/10, achievements +5, no XP anywhere in the new subsystems.
- Event envelope (v2.0.0), append-only event store, transactional emission — new events follow the same rules; no existing event payload changed.
- AI Gateway remains the only AI egress; provider-swappable; no provider keys client-side.
- Security middleware (auth, CSRF, rate limits, headers) unchanged; new endpoints inherit it, plus the D7 rate-limit additions.

---
*Diagram extends D2. Migration sequencing is Deliverable 9; bounded agent prompts are Deliverable 10; open decisions are Deliverable 11.*
