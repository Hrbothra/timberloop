# Deliverable 16: Risk Register

## Overview
This document identifies significant risks to the TIMBERLOOP project, assessing their likelihood, impact, and proposed mitigation strategies. Risks are grouped into categories (technical, schedule, security, operational, etc.). The register should be reviewed and updated regularly (e.g., each sprint) as part of the project’s risk management process.

## Risk Matrix Guidelines
- **Likelihood**: Low (L), Medium (M), High (H)
- **Impact**: Low (L), Medium (M), High (H)
- **Risk Score**: Likelihood × Impact (using L=1, M=2, H=3) → 1‑9; higher scores indicate priority.
- **Mitigation**: Actions to reduce likelihood and/or impact.
- **Owner**: Suggested role responsible for monitoring and executing mitigation.

## Risk Register

| ID | Category | Risk Description | Likelihood | Impact | Score | Mitigation | Owner |
|----|----------|------------------|------------|--------|-------|------------|-------|
| R1 | Technical | Underestimation of effort to replace client‑authoritative state with server‑authoritative services | M | H | 6 | - Use phased approach (Phase 2) with feature flags.<br>- Write automated tests for services before cutting over.<br>- Keep backward‑compatible API stubs during transition. | Tech Lead / Hermes |
| R2 | Technical | Performance degradation on low‑end devices due to 3D forest or heavy JS | M | M | 4 | - Implement device‑tier detection and fallback to 2D/low‑quality 3D.<br>- Set performance budgets and test on representative hardware.<br>- Lazy‑load non‑critical components. | Freebuff / FCC-Pi |
| R3 | Technical | Data loss or corruption during migration from SQLite to PostgreSQL | L | H | 3 | - Backup SQLite DB before migration.<br>- Run migration on a copy first; validate row counts and spot checks.<br>- Keep both DBs in sync temporarily for rollback. | Hermes |
| R4 | Security | Insufficient auth protections leading to account takeover | L | H | 3 | - Implement NOW security controls (password hashing, CSRF, secure cookies, rate limiting, lockout).<br>- Monitor auth logs for anomalies.<br>- Add MFA as PRE‑PRODUCTION. | Antigravity / Hermes |
| R5 | Security | Cheating via fabricated session completion claims | M | M | 4 | - Server recomputes active focus seconds from start time and heartbeat/violations.<br>- Grace period small (5s).<br>- Log integrity events for implausible claims.<br>- Daily cap limits reward‑farming. | Hermes / Qwen |
| R6 | Security | Cross‑site scripting (XSS) via chat or user‑generated content | L | M | 2 | - HTML‑escape all dynamic content rendered in UI.<br>- Use plain‑text chat; avoid rendering HTML.<br>- Sanitize input length. | Freebuff |
| R7 | Security | SQL injection despite parameterized queries (if raw strings used elsewhere) | L | H | 3 | - Audit codebase for any raw query concatenation.<br>- Enforce use of `db.prepare()` everywhere.<br>- Add automated test to detect unsafe patterns. | Hermes |
| R8 | Operational | Under‑estimation of moderation/support needs as user base grows | M | M | 4 | - Plan for community guidelines and simple reporting UI.<br>- Start with manual moderation; scale to automated filters if needed.<br>- Keep support channels limited to email/form initially. | Product Lead / ChatGPT |
| R9 | Operational | Feature creep causing missed deadlines | M | M | 4 | - Adhere to phased roadmap; use explicit “out of scope” labels.<br>- Review scope at sprint planning; defer non‑NOW items to backlog.<br>- Use feature flags to enable/disable. | Claude (orchestration) |
| R10 | Technical | Third‑party AI service (OmniRoute) unavailable or unreliable | M | M | 4 | - Design fallback to retrieval‑only answers.<br>- Cache knowledge base locally.<br>- Allow admin to switch LLM endpoint or disable. | Hermes / Qwen |
| R11 | Technical | Inefficient event processing leading to lag or lost events under load | L | M | 2 | - Use in‑memory broker with buffering.<br>- Make event handlers idempotent.<br>- Monitor event lag; add workers if needed. | Qwen |
| R12 | Legal/Compliance | Failure to meet privacy regulations (GDPR/CCPA) if applicable | L | H | 3 | - Implement data minimization; collect only necessary fields.<br>- Provide data export and deletion endpoints.<br>- Draft privacy policy and Terms of Service early. | ChatGPT / Antigravity |
| R13 | Technical | Database performance bottlenecks as data grows (e.g., unindexed queries) | L | M | 2 | - Add indexes per schema (deliverable 4).<br>- Use query monitoring (EXPLAIN) in dev.<br>- Consider read replicas for scaling later. | Hermes |
| R14 | Operational | Loss of key knowledge or contributor burnout | M | M | 4 | - Maintain living documentation (ADRs, specs).<br>- Encourage knowledge sharing and pairing.<br>- Limit sprint intensity; enforce sustainable pace. | Claude / ChatGPT |
| R15 | Technical | Incompatibility with future browser updates (e.g., changes to Page Visibility API) | L | L | 1 | - Feature‑detect and provide fallbacks.<br>- Keep abstraction layer for violation detection.<br>- Monitor web platform changelogs. | Freebuff |
| R16 | Financial | Under‑estimation of hosting/cloud costs | L | L | 1 | - Use reserved instances or predictable billing (e.g., DigitalOcean, Linode).<br>- Monitor usage; set alerts.<br>- Start with low‑cost tier; scale as needed. | Product Lead |
| R17 | Technical | Failure to achieve user retention due to insufficient core loop engagement | M | M | 4 | - Focus on polishing core loop (session → feedback → forest → AI suggestions).<br>- Conduct usability testing early.<br>- Iterate based on feedback metrics (completion rate, streak). | Freebuff / Claude |
| R18 | Technical | Legal issues from third‑party assets (fonts, icons, sounds) | L | M | 2 | - Use open‑licensed or royalty‑free assets (MIT, Apache, CC0).<br>- Keep asset license inventory.<br>- Avoid trademarked logos. | Gemini / Freebuff |
| R19 | Operational | Misalignment between AI Coach suggestions and product goals (e.g., over‑promising) | L | M | 2 | - Keep AI Coach boundaries strict (no data modification).<br>- Review AI outputs regularly.<br>- Provide user feedback mechanism to rate helpfulness. | Hermes / Qwen |
| R20 | Technical | Inadequate handling of timezone differences for streaks and daily caps | L | L | 1 | - Use UTC for all internal timestamps; convert to user tz only for display.<br>- Test edge cases (midnight UTC, DST shifts). | Qwen |

## Risk Monitoring Process
- **Review Cadence**: Risks are reviewed at the start of each sprint during planning.
- **Updates**: Likelihood/Impact may be adjusted based on new information; new risks added (e.g., R21).
- **Escalation**: Risks with score ≥6 (Medium‑High or High) are escalated to the tech lead and product lead for immediate attention.
- **Mitigation Tracking**: Each mitigation item is turned into a concrete task (e.g., “Add CSRF middleware”) and tracked in the task list.

## High‑Priority Risks (Score ≥6)
- **R1**: Technical effort for state migration – mitigated by phased approach and testing.
- **R4**: Account takeover – mitigated by implementing all NOW security controls.
- **R5**: Cheating – mitigated by server‑side validation and integrity logging.
- **R8**, **R9**, **R12**, **R14**: Operational/legal/compliance risks – mitigated by early policies, documentation, and scope control.

## Acceptance of Residual Risk
After applying mitigations, residual risks are accepted if they are low‑impact or cost‑prohibitive to eliminate further. Examples:
- Minimal chance of sophisticated cheating beyond server validation (accepted; monitored via integrity logs).
- Small risk of browser API changes (accepted; mitigated via feature detection).

---
*Use this register to inform sprint planning, prioritize security and technical work, and maintain awareness of potential threats to project success.*