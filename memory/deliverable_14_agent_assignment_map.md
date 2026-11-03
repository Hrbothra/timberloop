# Deliverable 14: Agent Assignment Map

## Overview
This document maps the project’s deliverables to the available AI/coding agents, aligning each agent’s strengths with the tasks at hand. The goal is to leverage specialization while maintaining a single source of truth through the prompt orchestrator (Claude). Agents work on assigned deliverables; Claude converts approved specifications into bounded implementation prompts and integrates the results.

## Agent Profiles (from project description)
- **FCC-Codex**: General-purpose coding agent; strong at implementing features, fixing bugs, writing clean code.
- **FCC-Pi**: Coding agent with emphasis on performance optimization and low‑level details.
- **Freebuff**: Coding agent skilled in UI/UX, component libraries, and frontend polish.
- **Hermes**: Agent focused on backend services, APIs, and database interactions.
- **Qwen**: Agent adept at algorithms, data processing, and event‑driven systems.
- **Antigravity**: Special high‑impact agent (max 2 prompts for high‑value tasks); reserved for architectural‑level changes or complex refactors.
- **Gemini**: Visual/image work agent; handles assets, diagrams, visualizations, and UI graphics.
- **Claude**: Prompt orchestrator; responsible for turning specifications into bounded implementation prompts, reviewing agent output, and ensuring consistency.
- **ChatGPT**: Product / architecture / documentation support; helps write specs, rationale, and user‑facing docs.

## Assignment Table

| Deliverable | Primary Agent(s) | Supporting Agent(s) | Notes |
|-------------|------------------|---------------------|-------|
| 1. Current‑State Architecture Report | Claude (orchestration) | ChatGPT (writing assistance) | Claude synthesizes audit findings into the report; ChatGPT helps polish prose. |
| 2. Target Architecture | Antigravity (high‑impact) | Hermes (backend), Freebuff (frontend) | Antigravity designs the overall architectural shift; Hermes and Freebuff validate feasibility. |
| 3. Domain Model | Qwen (algorithms/data) | Claude (orchestration) | Qwen formalizes entities, relationships, and invariants; Claude ensures alignment with spec. |
| 4. Database Model | Hermes (backend) | Qwen (data modeling) | Hermes maps the domain model to PostgreSQL schema; Qwen reviews normalization and indexing. |
| 5. Event Model | Qwen (event‑driven systems) | Hermes (backend) | Qwen defines event schemas, versioning, and flow; Hermes ensures services can emit/consume. |
| 6. API Contract Map | Hermes (backend) | Freebuff (frontend usability) | Hermes writes the REST contracts; Freebuff reviews from a consumer perspective. |
| 7. Authentication/Security Architecture | Antigravity (high‑impact) | Hermes (backend) | Antigravity designs the robust auth system; Hermes implements concrete mechanisms (CSRF, headers, rate limiting). |
| 8. Responsive/Mobile/Tablet Architecture | Freebuff (frontend) | Gemini (visual) | Freebuff leads layout patterns, breakpoints, and component guidelines; Gemini assists with visual asset recommendations and diagrams. |
| 9. Points/Rank/Forest Rules Specification | Claude (orchestration) | Qwen (rules logic) | Claude consolidates the rules; Qwen verifies deterministic formulas and edge cases. |
| 10. Timer/Session State Machine | FCC-Codex (coding) | FCC-Pi (performance) | FCC-Codex implements the state machine; FCC-Pi optimizes timer tick and violation detection. |
| 11. Goals/Roadmap Specification | Freebuff (frontend) | ChatGPT (writing) | Freebuff structures the UI/UX and data flow; ChatGPT helps articulate the spec. |
| 12. AI Coach Architecture | Hermes (backend) | Qwen (knowledge retrieval) | Hermes builds the service pipeline; Qwen optimizes the retriever and prompt composition. |
| 13. Phased Implementation Roadmap | Claude (orchestration) | ChatGPT (writing) | Claude phases the work; ChatGPT refines the narrative and timeline. |
| 14. Agent Assignment Map | Claude (orchestration) | – | Claude produces this mapping based on agent strengths. |
| 15. Security Classification (NOW/PRE‑PRODUCTION/FUTURE/NOT NEEDED) | Antigravity (high‑impact) | Hermes (backend) | Antigravity classifies each control; Hermes validates applicability. |
| 16. Risk Register | ChatGPT (documentation) | Claude (orchestration) | ChatGPT drafts the register; Claude reviews completeness and relevance. |
| 17. Testing Strategy | FCC-Codex (testing) | Qwen (test design) | FCC-Codex outlines unit, integration, and e2e tests; Qwen designs property‑based or fuzzing ideas. |

## Workflow Instructions
1. **Specification Delivery**: The product lead (or ChatGPT) provides a refined spec for a deliverable.
2. **Prompt Orchestration**: Claude reads the spec and creates a bounded implementation prompt for the assigned agent(s).
3. **Agent Execution**: The agent works on the prompt, producing code, documents, or diagrams.
4. **Review & Integration**: Claude reviews the agent’s output for correctness, adherence to spec, and consistency with the codebase. If issues arise, Claude refines the prompt and reruns the agent.
5. **Commit**: Once approved, the changes are committed to the repository (via the human operator or an automated script triggered by Claude’s approval).
6. **Iteration**: Deliverables may loop back for refinement based on later phases or feedback.

## Conflict Resolution & Single Source of Truth
- **Claude as Arbiter**: Any disagreement between agents is resolved by Claude, who refers to the approved specification and the project’s architecture decision records (ADRs).
- **No Overlapping Authority**: Two agents are not assigned to write the same file unless explicitly stated (e.g., frontend/backend interface). In such cases, the frontend agent handles UI/logic, the backend agent handles API/contract.
- **Version Control**: Agents work on branches; Claude ensures merging only after review.

## Example: Implementing the Session State Machine (Deliverable 10)
- **Spec**: Deliverable 10 document.
- **Prompt to FCC‑Codex**: “Implement the server‑side session state machine as per spec, using the existing `sessionService.js` skeleton. Focus on transitions, guards, and event emission.”
- **FCC‑Pi Assistance**: “Review the timer tick implementation for performance; suggest using `setImmediate` or adjusting granularity.”
- **Claude Review**: Checks that the service emits the correct events, respects pause policy, and returns proper errors.
- **Result**: Updated `sessionService.js` with unit tests.

## Monitoring Progress
- Use the project’s task list (via `TaskCreate`/`TaskUpdate`) to track deliverable completion.
- Agents report files changed and assumptions in their output; Claude aggregates this into a daily sync.

---
*This assignment map ensures that each deliverable is handled by the most suitable agent while preserving architectural integrity through Claude’s orchestrator role.*