# Open Questions — Product Decisions

> Items in this file are **explicitly unresolved** (Section 3.4 of the project spec).
> Do NOT build any feature that depends on an open item here without first getting a confirmed answer
> from the project owner and recording it in `13-DOCUMENTATION/Decisions/`.
> Last updated: 2026-09-10

---

## Q1 — Ranked Mode Mechanics
**Depends on:** ranked mode (Section 3.2)
**Question:** How does matchmaking work? What are the season structure, anti-cheat thresholds, and ELO/point formula?
**Status:** 🔲 Open
**Blocks:** `05-BACKEND/Business-Logic/ranked*`, leaderboard UI

---

## Q2 — Revision Olympics Format
**Depends on:** Revision Olympics (Section 3.2)
**Question:** Individual or team competition? How is it scored? How often does it recur (weekly, monthly, per term)?
**Status:** 🔲 Open
**Blocks:** All Revision Olympics code

---

## Q3 — Monk Mode Technical Depth
**Depends on:** Monk Mode (Section 3.2)
**Question:** Browser-tab-level blocking only, or OS/device-level (browser extension, hosts file, etc.)?
**Status:** 🔲 Open
**Blocks:** Monk Mode implementation beyond the settings toggle

---

## Q4 — Webcam Data Policy
**Depends on:** Webcam monitoring (Section 3.2)
**Question:** On-device processing only, or is server-side inference required? If server-side: what is the retention period for frames/clips? How are false-positive appeals stored and resolved?
**Status:** 🔲 Open
**Blocks:** `07-AI/` webcam pipeline, `10-SECURITY/` webcam threat model, all webcam backend code

---

## Q5 — AI Chatbot Scope & Escalation
**Depends on:** AI Chatbot (Section 3.2)
**Question:** What is the exact scope (focus support only, or also memory/retention)? What is the escalation policy if a user raises mental-health-adjacent concerns?
**Status:** 🔲 Open
**Blocks:** `07-AI/Prompts/`, chatbot backend service

---

## Q6 — Target Platform Priority
**Depends on:** Everything
**Question:** Web-only MVP? Installable PWA? Native apps later? PWA install prompt timing?
**Status:** 🔲 Open
**Blocks:** `12-DEVOPS/` hosting and deployment config, PWA manifest

---

## Q7 — Final Branding / Name
**Depends on:** Everything user-facing
**Question:** "Focus Forge" is a working name only. What is the confirmed brand name, domain, and visual identity?
**Status:** 🔲 Open
**Action when resolved:** Run find-replace on `FOCUS-FORGE-BRAND` token throughout codebase

---

## Q8 — Backend Framework
**Depends on:** All backend code
**Question:** Express, Fastify, Hono, or other? Determines `05-BACKEND/` file structure and middleware pattern.
**Status:** 🔲 Open
**Blocks:** Any code in `05-BACKEND/`

---

## Q9 — Database Choice
**Depends on:** All persistent data
**Question:** Relational (PostgreSQL, MySQL) or document store (MongoDB)? Affects schema design, ORM choice, and migration tooling.
**Status:** 🔲 Open
**Blocks:** Any code in `06-DATABASE/`

---

## Q10 — Authentication Strategy
**Depends on:** User accounts, ranked mode, forest persistence
**Question:** Email/password + OAuth (Google, GitHub)? Magic link? Which OAuth providers are in scope for v1?
**Status:** 🔲 Open
**Blocks:** `05-BACKEND/Authentication/`, `08-INTEGRATIONS/OAuth/`

---

## Recording Decisions

When any item above is resolved, create a Decision Record in `13-DOCUMENTATION/Decisions/` with:
- The question ID (Q1–Q10)
- The confirmed answer
- Rationale
- Date and who confirmed it
- Which files are now unblocked
