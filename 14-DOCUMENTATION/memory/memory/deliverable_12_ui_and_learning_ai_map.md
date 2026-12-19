# Deliverable 12: UI Intelligence + Goal/Roadmap AI — Implementation Map

**Status:** pre-implementation audit per master prompt §30/§36. No broad source changes made. Repository is the implementation source of truth; findings below are verified against actual source, not docs.

---

## 1. Current-state findings

| # | Finding | Evidence | Impact |
|---|---|---|---|
| 1.1 | **Goals/Roadmap do not exist at all** — no pages, no routes, no stores, no API endpoints, no tables | `Pages/` = 16 files, zero goal/roadmap; `grep -i roadmap` across source = 1 marketing line in AboutPage; D6 contract defines the endpoints but nothing implements them | The entire Goals→Roadmap→AI adaptive loop is greenfield, not refactor |
| 1.2 | **A design system already exists and is good** — `CSS/tokens.css` (evergreen palette, 1.25 type scale, 8pt spacing, 3 radii/shadows/motion tiers, WCAG-contrast annotations, dark mode, global `:focus-visible`) | Read in full this session | Phase 1 is *consolidation*, not creation. Do not invent a new visual language |
| 1.3 | **Tokens are duplicated in two sources** — `tailwind.config.js` hardcodes the same hex values as `tokens.css` | Both files read; values currently identical (e.g. faint `#57705F`), will drift on first edit | Consolidate to one source of truth before any UI work |
| 1.4 | **Forbidden XP token still present** — `xp: '#2F6C41'` color in Tailwind config | `tailwind.config.js` | Mandate violation; remove/rename in Phase 1 |
| 1.5 | **framer-motion is installed (v12) but used in only 3 files** (AccountPage, ConfirmDialog, Toast) | grep across source | Motion foundation exists; adoption is the work, not installation. Prompt says `motion/react` import — verify alias or keep `framer-motion` import until proven |
| 1.6 | **Monolith server (~900-line `index.js`) + SQLite** — Backend B (PostgreSQL, layered) is dead weight; D2 decision: Backend A survives, refactored internally, Postgres becomes canonical, B mined then archived | Prior audit (D1) + current files unchanged | Goal/Roadmap backend work must go into Backend A's emerging structure (routes → services → queries), not revive B |
| 1.7 | **No AI Gateway in Backend A** — chat uses a local TF-IDF retriever + optional provider call inline in the monolith | D1 §AI/Chatbot | AI Coach grounding + proposal flow needs a real Gateway module first (frozen architecture already specifies it) |
| 1.8 | **`ai_proposals` design already frozen** (ADR-013, D10 Prompt 4) — proposal table, accept/reject gate, event wiring are fully specified and never built | D7/D10 in memory/ | The "AI proposes, user approves" machinery is spec-complete; implementation reuses it verbatim |
| 1.9 | **Compliance blockers unresolved** — the compliance/ethics audit response was lost with the previous session; no findings file exists in memory/. Known blockers from architecture alone: consent copy (D-5 in ratified register), age-gating, AI-content disclaimer, jurisdiction assumption, account-deletion cascade verification | memory/ register + D7 | Must be re-run before public launch; does not block Phase 1–5 build work but gates launch |
| 1.10 | **Broken `@` alias** in vite config (resolves to `04-FRONTEND/04-FRONTEND`, currently unused) | Prior audit | Fix before new imports rely on it |

## 2. UI/component inventory

**Existing primitives (reuse-first, per §5 hierarchy):**
- `Components/ui/`: `ConfirmDialog.jsx`, `PageHeader.jsx`, `Toast.jsx` — the seed of the primitive layer
- `Components/`: Navbar, NotificationBell, ErrorBoundary, CookieConsent, FloatingMiniTimer, Forest3D/ForestGrid/Terrarium/TreeArt/TreeVisual (forest family), PresenceCam (P0-removal candidate from original audit)
- `Components/Account/`: account panels
- `CSS/tokens.css`: canonical tokens; `tailwind.config.js`: Tailwind mapping + keyframes/animation presets
- Charts: none (dashboard statistics are unstyled/DOM) — Phase 3 needs one lightweight chart primitive

**Pages (14 routes):** home, about, privacy, faqs (public); dashboard, session, forest, shop, statistics, account, settings, ranked, chat + auth (protected). Missing vs approved scope: **Goals, Roadmap** (1.1).

**State:** 20 Zustand stores; per frozen architecture, gameplay-authoritative state must migrate server-side; new Goal/Roadmap stores are client-cache only.

## 3. External-library availability (honest audit)

| Library | Available in this session? | Verified facts | Consequence |
|---|---|---|---|
| 21st.dev | **No MCP/tool access** — registry exists (12k+ components, has an MCP server) but not connected here | Web-verified existence only | Per §6: *do not claim to have searched it*. Either connect the MCP before UI phases, or proceed on hierarchy levels 1/2/6/7 honestly |
| Watermelon UI | **No registry access**; open-source Tailwind+Radix block collection, copy-paste model (not npm) | Web-verified | Same rule. If unavailable at build time, blocks layouts get built as Timberloop primitives instead |
| React Bits | **Not installed**; open-source animated components (150+), free, JS/TS variants | Web-verified | Only justified for achievement reveals / forest ambience in Phases 8–9, adapted, not showcased |
| Motion (`motion/react`) | **Yes** — framer-motion 12 installed (same codebase lineage; Motion is its successor distribution) | package.json | Use installed API; try `motion/react` import, fall back to `framer-motion` if alias unavailable — do not add a second animation dependency |
| Awwwards | Inspiration only — no automated access needed | n/a | Applied as design principles during PHASE A/B of each page redesign (§31) |

**Rule adopted (per §6/§31):** every externally-sourced component gets recorded in a DECISIONS.md entry — source, reason, adaptations, dependencies — or it doesn't ship.

## 4. Recommended design-system structure

```
CSS/tokens.css          ← single token source (keep; extend with chart + proposal-status colors)
tailwind.config.js      ← refactor to import/require tokens.css values (kill duplication 1.3; remove xp token 1.4)
Components/ui/          ← primitives ONLY: Button, Card, Badge, Input, Select, Modal, Tabs,
                          Skeleton, EmptyState, ProgressRing, StatTile, ChartPrimitive (recharts or hand-rolled SVG)
Components/motion/      ← shared Motion presets: PageFade, StaggerList, RevealOnView, GraceCountdown
                          (all reading the 3 motion tiers from tokens; prefers-reduced-motion respected globally)
Pages/*                 ← composition only; no business logic in components (frozen event rule)
DECISIONS.md            ← per §31 PHASE C record: component / source / reason / adaptations / deps
```

No component abstraction for every HTML element (§12). The ui/ folder grows from 3 to ~12 primitives, not 60.

## 5. Goal AI architecture (extends ADR-012/D10 Prompt 3 — does not replace it)

```
goal.module.js (existing spec)  +  goal-intelligence.service.js (new)
├── parse-goal-intent      → structured GoalAnalysis (objective, domain, levels, deadline,
│                            weekly_hours, constraints, success_criteria, ambiguities[])
├── clarify-goal           → returns 1–3 questions that materially change the roadmap
│                            (never a 30-question interrogation; each question maps to a
│                            missing field that blocks generation quality)
├── analyze-goal-quality   → D10's ai_assessment axes (clarity, specificity, measurability,
│                            feasibility, deadline_completeness, scope, ambiguity, workload)
│                            BUT rendered as detected-strengths + missing-context list with
│                            human explanations, never one opaque score (§15, matches ADR-018)
└── suggest-success-criteria → measurable outcomes derived from objective+domain
```
- `GoalAnalysis` is a validated schema (D10's strict-validation rule); stored in `goals.ai_assessment` (advisory metadata column already specified) — never overwrites user fields.
- LLM-backed via AI Gateway; **deterministic heuristic fallback** ships first (Phase 4) so the feature degrades honestly when the provider is down — mirrors the D5-event/§24 structure rule and Prompt 3's heuristic-first analyze_goal.
- Clarification loop is conversational via the existing chat surface, but outputs structured proposals only.

## 6. Roadmap AI architecture (extends frozen D10 Prompt 4 machinery)

```
roadmap.module.js (nodes, prerequisites graph, mastery, health — deterministic, from L spec)
roadmap-intelligence.service.js (new, behind Gateway)
├── generate_roadmap       → dependency GRAPH (parent_id + prerequisites[]), not a linear
│                            checklist; nodes carry type/effort/priority/milestone fields (§16)
├── find_prerequisite_gaps → deterministic graph query + AI explanation of evidence (§17)
├── suggest_next_node / review_progress / detect_stagnation / identify_bottleneck
│                          → grounded in observed_mastery + session evidence + health (§18/§22)
├── estimate_node_effort / generate_milestones / split_node / merge_node /
│   reorder_nodes / add_dependency / suggest_resource / generate_practice /
│   generate_recall_questions
└── ALL structural outputs → AIProposal rows (ADR-013) → accept/reject endpoints
```
- Structural changes (reorder, split, merge, dependency, deadline) **always** go through the proposal gate with Accept/Reject UI (§20) — the endpoints and transactional event wiring are exactly D10 Prompt 4; nothing new to design.
- Roadmap health UI renders evidence numbers beside every summary line (§22 = ADR-018, already frozen).
- Adaptive loop (§18): session/assessment evidence → observed_mastery (deterministic L code) → health → AI reads it → recommendation → proposal → user approval → domain command. The AI never writes mastery or health.

## 7. Required database/API changes (all additive)

**DB (new):**
- `goals`, `roadmaps`, `roadmap_nodes`, `roadmap_node_prerequisites`, `assessments`, `user_learning_profiles`, `ai_proposals` — all already specified in D4 §3–5 + D7/D10 migrations, none exist in SQLite yet
- `goal_clarifications` (optional, Phase 4): asked question, user answer, resolved flag — keeps the clarify loop auditable

**DB (change):** Backend A SQLite → PostgreSQL migration (frozen D2 decision) happens as its own pre-phase; the Goal/Roadmap tables are born on Postgres, not born on SQLite and moved.

**API (new endpoints, extending D6):** `POST /goals`, `GET/PATCH/DELETE /goals/:id`, `POST /goals/:id/analyze`, `POST /goals/:id/clarify`, `GET /goals/:id/roadmap`, `POST /roadmaps/:id/generate`, `GET /roadmaps/:id/health`, `GET /roadmaps/:id/prerequisite-gaps`, `POST /proposals/:id/accept|reject`, `GET /proposals`, `POST /assessments`, `GET /learning-profile` — the D6/D7 contract verbatim.

## 8. Implementation order (fits master §37, respects frozen Phase K/L sequence)

| Phase | Content | Gate |
|---|---|---|
| **0** | Postgres migration of Backend A; fix `@` alias; kill token duplication; remove xp token | P1 |
| **1** | Design-system consolidation (§4 structure; primitives grow from 3→~12) | P2 |
| **2** | Motion layer (motion/ presets, reduced-motion global respect) | P2 |
| **3** | Dashboard redesign (first §31 full cycle A–E; chart primitive; grounded stats) | P2 |
| **4** | Goals: CRUD pages + deterministic goal-quality analysis + clarify loop (heuristic first, AI second) | P1 |
| **5** | Roadmap: graph pages + deterministic health/gaps + generate via proposals | P1 |
| **6** | AI Coach grounding (context builder from goals/roadmap/sessions; honest degradation) | P1 |
| **7** | Adaptive roadmap evidence loop (mastery → health → recommendations → proposal gate UI) | P1 |
| **8** | Timer/Focus polish (incl. frozen Phase K integrity UX hooks: WARN toast, grace countdown) | P2/P3 |
| **9** | Forest/Achievement/Ranked visual polish (React Bits candidates live here, adapted) | P3 |
| **10** | Responsive + a11y + performance audit (WCAG 2.1 AA baseline, Forest3D mobile budget) | P2 |
| **≠** | Compliance/ethics audit re-run (lost last session) + D-5 consent copy — **launch gate, parallel track** | P0 |

Phases 4–7 reuse the D10 Prompt 3/4 packages as their backend halves; UI phases and backend phases pair per phase.

## 9. Risks

| Risk | Mitigation |
|---|---|
| Library theater — Frankenstein UI from unreachable registries | §3 honesty rule: hierarchy levels 1/2/6/7 only unless MCP is actually connected; DECISIONS.md for every external piece |
| AI reliability — hallucinated roadmaps/prerequisites | Deterministic validation of all AI output (schema + graph-cycle + ownership checks); heuristic-first fallbacks; proposal gate means a bad draft is rejectable, never silent |
| Greenfield sprawl — Goals/Roadmap have zero code, easy to over-build | Ship Phase 4/5 minimal: CRUD + graph + health + one proposal type (CREATE_ROADMAP) before the other nine tool types |
| Parallel-backend drift | Postgres migration (Phase 0) precedes all Goal/Roadmap backend work; Backend B stays archived |
| Motion bloat on mobile | 3 motion tiers only; no rAF-driven loops; Forest3D lazy-load stays from prior audit |
| Compliance gaps at launch (1.9) | Parallel audit re-run; D-5 consent copy blocks K2/face-capture, not Phases 1–7 |
| Token drift recurrence | Phase 0 makes tokens.css the only hand-edited source; Tailwind derives from it |

## 10. Exact files/modules expected to change

**Create (frontend):** `Pages/GoalsPage.jsx`, `Pages/RoadmapPage.jsx`, `Components/goals/GoalQualityPanel.jsx`, `Components/goals/ClarifyDialog.jsx`, `Components/roadmap/RoadmapGraph.jsx`, `Components/roadmap/NodeDetail.jsx`, `Components/roadmap/HealthPanel.jsx`, `Components/roadmap/ProposalCard.jsx`, `Components/ui/{Button,Card,Badge,Input,Modal,Tabs,Skeleton,EmptyState,ProgressRing,StatTile,ChartPrimitive}.jsx`, `Components/motion/{PageFade,StaggerList,GraceCountdown}.jsx`, `State/goalStore.js`, `State/roadmapStore.js`, `State/proposalStore.js`, `DECISIONS.md`
**Create (backend):** `server/routes/{goals,roadmaps,proposals,assessments}.js`, `server/services/{goalService,roadmapService,assessmentService,proposalService,goalIntelligence,roadmapIntelligence}.js`, `server/gateway/{index.js,providerAdapter.js,toolRegistry.js,schemas/}`, `server/migrations/*` (per §7)
**Modify:** `tailwind.config.js` (token derivation, remove xp), `CSS/tokens.css` (extend, don't replace), `App.jsx` (2 routes), `Components/Navbar.jsx` (Goals/Roadmap links), `vite.config.js` (alias), `server/index.js` (route registration only — monolith slimming happens separately)
**Never modify:** session/points/forest/ranked logic in this program (except the frozen K-phase integration in Phase 8)

---
*Next step on approval: Phase 0 + Phase 1 (bounded, mechanical, no product decisions). The compliance audit re-run remains open as a launch gate.*
