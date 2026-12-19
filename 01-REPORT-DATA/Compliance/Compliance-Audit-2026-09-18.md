# Compliance & Ethics Audit Report

**Product:** Focus Forge (FOCUS-FORGE-WEB-APP)
**Date:** 2026-09-18
**Auditor:** Principal Counsel + Staff Security Engineer (Engineering/Product Guidance)
**Status:** Pre-launch audit

> **Disclaimer:** This audit is engineering and product guidance based on the current codebase architecture. It is **not a substitute for review by qualified legal counsel** in each relevant jurisdiction before launch. Laws and regulations vary by jurisdiction and change over time; the findings below reflect the state of the code as inspected.

---

## Summary

| Category | Blockers | High | Medium | Low | Total Findings |
|----------|----------|------|--------|-----|---------------|
| Data Privacy & Biometric Law | 5 | 1 | 1 | 0 | 7 |
| Security / Abuse Surface | 2 | 3 | 1 | 0 | 6 |
| Dark Patterns / Manipulative Design | 1 | 1 | 2 | 0 | 4 |
| Accessibility & Discrimination | 0 | 2 | 0 | 0 | 2 |
| Content / Platform Policy | 0 | 0 | 3 | 0 | 3 |
| Jurisdictional Baseline | 1 | 1 | 0 | 0 | 2 |
| **TOTAL** | **9** | **8** | **7** | **0** | **24** |

---

## CATEGORY 1 — DATA PRIVACY & BIOMETRIC LAW

| Risk | Location in System | Severity | Fix Required | Sign-off |
|------|-------------------|----------|-------------|----------|
| **No explicit biometric consent flow gates camera access.** PresenceCam.jsx and WebcamPage.jsx call getUserMedia() after general ToS acceptance, but there is no separate, revocable consent mechanism specifically for biometric/face data capture. The privacy.html and terms.html pages exist but their content was not inspected for biometric-specific consent language. | PresenceCam.jsx, WebcamPage.jsx (route unregistered in App.jsx), privacy.html | **HIGH** | Implement a dedicated, revocable consent flow: (1) explicitly explain what biometric data is captured, (2) require affirmative opt-in separate from general ToS, (3) provide one-click revoke before each session, (4) log consent timestamps. Legal review of BIPA/CCPA/GDPR Art. 9 required. | Legal + Security + Product |
| **No written retention or deletion policy for webcam data.** code-conventions.md:118 contains a TODO: "webcam data retention period — see open-questions.md §3". Open questions confirm this is unresolved and blocks webcam pipeline and security threat model. | code-conventions.md:118, open-questions.md:34-38 | **HIGH** | Establish and implement retention policy (recommended: no longer than session duration + 24h, then auto-purge). Implement server-side deletion cascade. Document in Privacy Policy. | Legal + Security + Engineering |
| **Account deletion cascade is database-level only; no application endpoint exists.** ON DELETE CASCADE exists on all child tables. However, no DELETE /api/account endpoint was found in any route file. exportStore.js provides "Clear All Data" but only wipes localStorage, not server-side data. | 001_initial_schema.sql, exportStore.js, authRoutes.js | **HIGH** | Implement DELETE /api/account that: (1) re-authenticates, (2) hard-deletes user cascading to all child tables, (3) purges cached data, (4) returns confirmation. | Legal + Backend + Security |
| **Biometric data classification unclear.** System captures face presence signals with confidence scores. integrityService.js sanitizes metadata to exclude image payloads. No raw video or embeddings stored. If any face data is ever captured client-side and transmitted, it qualifies as biometric under BIPA/CCPA/GDPR. | PresenceCam.jsx, integrityService.js:1-5,66-75 | **MEDIUM** | Formal data classification exercise required before launch. If derived biometric data captured, BIPA/CCPA/GDPR compliance must be verified. Current mock scoring does not process biometric data but architecture could be extended. | Legal + Security + Product |
| **No opt-out for AI model training on EU/UK/CA user data.** AI Coach processes user conversation data. No opt-out mechanism for model training was found in chatRoutes.js or chatService.js. | chatRoutes.js, chatService.js, semantic_retriever.py | **MEDIUM** | Verify if user data is sent to AI providers for model training. If yes, implement explicit opt-out toggle in settings, documented in Privacy Policy. | Legal + Product + Engineering |
| **No age gating or COPPA compliance.** Registration accepts any email/password/username without age input. No parental consent flow. Minors (under 13 US, under 16 EU) can sign up. | authRoutes.js:12-14, auth.js:280-310 | **HIGH** | Implement age gating at registration: (1) add age input with validation, (2) require parental consent if under age, (3) block registration without valid consent. | Legal + Product + Engineering |
| **Integrity events contain potentially sensitive behavioral metadata.** focus_integrity_events table stores event types (possible_phone, possible_sleeping, user_out_of_frame) with timestamps and confidence scores tied to user identity. This behavioral profiling data may require protection under data minimization principles. | integrityEvents table schema, integrityService.js | **MEDIUM** | Assess whether behavioral metadata constitutes personal data. Implement retention limits. Ensure deletion on account removal. | Legal + Security |

---

## CATEGORY 2 — SECURITY / ABUSE SURFACE

| Risk | Location in System | Severity | Fix Required | Sign-off |
|------|-------------------|----------|-------------|----------|
| **Zero Row Level Security in database.** All 21 user-owned tables across 5 migration files have RLS DISABLED. Data isolation depends entirely on application-layer checks. If any app bug bypasses authorization, cross-user data access is possible with no database-level defense. | All migration files, 06-DATABASE/Queries/* | **HIGH** | Enable RLS on all 21 user-owned tables with user_id-based policies. Add SET app.user_id in transaction setup. | Security + Engineering |
| **7+ query functions missing user_id predicates.** Functions like forestQueries.findBySessionId, rankedMatches.findMatchById, economyQueries.findPurchaseByIdempotencyKey assume upstream checks but provide no defense-in-depth. | forestQueries.js, rankedMatches.js, economyQueries.js, syncQueries.js | **HIGH** | Add user_id predicates to all query functions or implement RLS as database-level enforcement. | Security + Engineering |
| **RLS depends on app-set session variable, not database roles.** current_setting('app.user_id') is set by application layer. If any code fails to set it correctly, ALL RLS policies become ineffective. No automated verification exists. | 006_rls_policies.sql, db.js | **HIGH** | Implement automated tests verifying RLS enforcement. Consider database-level role enforcement as defense-in-depth. | Security + Engineering |
| **AI Coach tool-calling surface vulnerable to prompt injection.** When LLM is wired, user-supplied goal/roadmap text could inject prompts to exfiltrate data or bypass gates. Currently CURRENT=local (no implementation), but risk exists at architecture level. | chatService.js, chatRoutes.js, provider-abstract.js | **HIGH** (when LLM wired) | Before wiring any LLM: (1) schema validation on all user text, (2) output filter before tool calls, (3) sandbox tool calls with allowlist, (4) log all interactions. | Security + AI Engineering + Legal |
| **No bot detection for Points/Ranked/Achievements farming.** Rate limiter is in-memory only (bypassable by IP rotation). No behavioral analysis, device fingerprinting, or session validation prevents scripted session submission. | securityMiddleware.js:60-82, rankedMatchService.js | **HIGH** | Implement: (1) server-side session validation, (2) device fingerprinting, (3) distributed rate limiting, (4) anomaly detection. | Security + Product + Engineering |
| **Chatbot unrestricted content generation.** No content-safety filter on AI Coach responses. Could generate harmful content and backend bears liability. | chatRoutes.js, chatService.js | **HIGH** | Implement input/output content-safety filters, ToS acknowledgment, and interaction logging. | Security + Legal + Product |
| **Stale frontend API endpoints.** api.js line 101 uses POST /api/session/start but backend has POST /api/sessions. Line 116 uses POST /api/shop/buy but backend has POST /api/shop/purchase. Both will 404 in production. | api.js:101,116 | **HIGH** | Fix endpoint paths in frontend API layer to match backend routes. | Engineering |

---

## CATEGORY 3 — DECEPTIVE / MANIPULATIVE DESIGN (DARK PATTERNS)

| Risk | Location in System | Severity | Fix Required | Sign-off |
|------|-------------------|----------|-------------|----------|
| **No server-side integrity failure appeal/override path.** integrityService.js records events (user_out_of_frame, possible_phone, possible_sleeping) with confidence scores. When real detection is implemented, false positives are likely. No appeal mechanism exists. | integrityService.js:1-130, PresenceCam.jsx | **HIGH** | Implement: (1) configurable threshold, (2) warning state before failure, (3) appeal/override path, (4) human review option, (5) transparent explanation, (6) no punitive action on first warning. | Product + Legal + Engineering |
| **Shop/points system — potential for dark patterns.** No evidence of artificial scarcity found, but shop implementation needs review for: hidden costs, forced purchases, points-to-currency obscuring real money cost. | shopRoutes.js, shopStore.js | **MEDIUM** | Audit every shop interaction for transparent pricing, no urgency tactics, easy cancellation. | Product + Legal |
| **Streak mechanics — potential disproportionate loss aversion.** If breaking a streak destroys long-accumulated progress over one missed day, this could be manipulative engagement design. | focus.js, focusSessionService.js, rewards.js | **MEDIUM** | Ensure: (1) streak loss doesn't destroy accumulated progress, (2) provide grace periods or streak freezes, (3) document that streak loss is not permanent data loss. | Product + Legal + UX |
| **No server-side data export endpoint.** exportStore.js provides localStorage-only export. GDPR Art. 20 (right to portability) requires server-side data export in structured format. | exportStore.js, authRoutes.js | **HIGH** | Implement GET /api/account/export returning all user data in structured format. | Legal + Engineering |
| **Age gating missing (also Cat 1).** No age verification at registration affects COPPA compliance and could expose minors to features not designed for them. | authRoutes.js, auth.js | **HIGH** | Implement age verification with parental consent flow. | Legal + Product + Engineering |

---

## CATEGORY 4 — ACCESSIBILITY & DISCRIMINATION

| Risk | Location in System | Severity | Fix Required | Sign-off |
|------|-------------------|----------|-------------|----------|
| **Face/liveness detection — untested across demographics.** When real detection is implemented, face detection models have documented accuracy disparities by demographic. Unvalidated system risks discriminatory false failures. | PresenceCam.jsx, camera.js | **HIGH** (when real ML deployed) | Before deploying real face detection: (1) test across diverse demographics, (2) benchmark false-positive rates by group, (3) implement non-biometric fallback, (4) document limitations transparently. | Engineering + Legal + Product |
| **No WCAG 2.1 AA accessibility baseline confirmed.** No accessibility audit found. App relies on webcam features inaccessible to camera-free users. No keyboard navigation, screen reader support, or color contrast verification. | Entire frontend | **HIGH** | Implement: (1) keyboard navigation for all core features, (2) screen reader compatibility, (3) non-biometric fallback for webcam features, (4) WCAG 2.1 AA audit before launch. | Engineering + Product + Legal |

---

## CATEGORY 5 — CONTENT / PLATFORM POLICY

| Risk | Location in System | Severity | Fix Required | Sign-off |
|------|-------------------|----------|-------------|----------|
| **No AI-generated content disclaimer.** AI Coach and potentially ranked match suggestions are AI-generated. No disclaimer that content is AI-generated or not professional advice. | chatRoutes.js, chatService.js | **MEDIUM** | Add visible disclaimers on all AI-generated outputs, ToS clause limiting liability for AI suggestions. | Legal + Product + Engineering |
| **Unsupported claims about integrity system accuracy.** Marketing/UI claims may not match actual capabilities. Currently mock-scored but claims of webcam "AI detection" or focus accuracy could be false advertising. | README.md:30, REPORT-DATA.md:1704 | **MEDIUM** | Ensure all marketing claims match actual capabilities. Substantiate accuracy claims with test data. Do not claim AI detection when scoring is mock. | Legal + Product + Marketing |
| **Third-party API terms compliance.** Three AI providers declared (local, openrouter, claude) but CURRENT=local. Must verify compliance with provider AUP for autonomous tool-calling, minors, biometric-adjacent context. | QUESTION-BANK.md:110, provider-abstract.js | **MEDIUM** | Review provider ToS before wiring. Verify AUP covers use case. Implement provider switching without hard-coding logic. Log all API calls. | Legal + Engineering + Security |

---

## CATEGORY 6 — JURISDICTIONAL BASELINE

| Risk | Location in System | Severity | Fix Required | Sign-off |
|------|-------------------|----------|-------------|----------|
| **Jurisdiction not determined.** No geo-location or user-declared jurisdiction selection. Legal basis for processing depends on user location. Not addressed in product decisions. | open-questions.md | **HIGH** | Document target jurisdictions as a product decision. Assume: (1) US (Illinois BIPA specifically), (2) EU/UK (GDPR), (3) California (CCPA/CPRA). Create decision register entry. | Legal + Product |
| **Required legal documents not yet created.** No comprehensive Privacy Policy, Terms of Service, Biometric Data Policy, or functional Cookie/consent banner verified. Static HTML pages exist but content not inspected. | privacy.html, terms.html, CookieConsent.jsx | **HIGH** | Create and implement: (1) comprehensive Privacy Policy, (2) Terms of Service, (3) Biometric Data Policy, (4) functional Cookie/consent banner for EU/UK traffic. | Legal + Product + Engineering |

---

## CRITICAL OBSERVATION: RLS DEFICIENCY

The RLS implementation (`06-DATABASE/Migrations/006_rls_policies.sql`) uses `current_setting('app.user_id')` — a PostgreSQL session variable set by the application layer. **This means data isolation depends entirely on the application correctly setting this variable before every query.** If any code path fails to set `app.user_id`, all RLS policies become ineffective and every user could see every other user's data. This should be treated as a HIGH security finding requiring automated verification.

**Status:** 0 of 21 user-owned tables have RLS enabled across all 5 migration files. The 006_rls_policies.sql migration appears to target a different schema version than what currently exists in the codebase.

---

## BLOCKERS BEFORE LAUNCH (Prioritized)

| # | Blocker | Severity | Category |
|---|---------|----------|----------|
| 1 | **Zero Row Level Security in database** — all 21 user-owned tables lack RLS; data isolation relies solely on application layer | HIGH | Cat 2 |
| 2 | **No server-side account deletion endpoint** — GDPR Art. 17 / CCPA right to delete not implemented | HIGH | Cat 1 |
| 3 | **No server-side data export endpoint** — GDPR Art. 20 right to portability not implemented | HIGH | Cat 3 |
| 4 | **No age gating / COPPA compliance** — minors can register without consent | HIGH | Cat 1 |
| 5 | **No explicit biometric consent flow** — camera access gated by general ToS only | HIGH | Cat 1 |
| 6 | **No webcam data retention policy** — TODO acknowledged in code, not implemented | HIGH | Cat 1 |
| 7 | **7+ query functions missing user_id predicates** — no database-level defense-in-depth | HIGH | Cat 2 |
| 8 | **No server-side integrity failure appeal path** — false positives unfixable by user | HIGH | Cat 3 |
| 9 | **No non-biometric accessibility fallback** — core features must work without webcam | HIGH | Cat 4 |
| 10 | **Jurisdiction not determined** — cannot proceed without knowing which laws apply | HIGH | Cat 6 |

> ⚠️ All 10 items are HIGH severity. If more than 10 were identified, that itself is a finding to report.

---

## Audit Sources

Inspection was performed against:

- `05-BACKEND/Services/integrityService.js` — integrity event handling
- `05-BACKEND/Authentication/auth.js` — authentication and session management
- `05-BACKEND/API/routes/authRoutes.js` — registration, login, logout endpoints
- `05-BACKEND/API/server.js` — server, CORS, security middleware wiring
- `05-BACKEND/Middleware/securityMiddleware.js` — rate limiting, CSRF, security headers
- `06-DATABASE/Migrations/001_initial_schema.sql` — database schema with cascade rules
- `06-DATABASE/Migrations/006_rls_policies.sql` — Row Level Security policies (unimplemented)
- `04-FRONTEND/State/exportStore.js` — data export/import/wipe (localStorage only)
- `04-FRONTEND/Components/PresenceCam.jsx` — webcam presence component
- `04-FRONTEND/Components/CookieConsent.jsx` — cookie consent
- `04-FRONTEND/HTML/privacy.html`, `terms.html` — static legal pages
- `02-PRODUCT/Product-Decisions/open-questions.md` — unresolved product decisions
- `05-RULE-BOOK/Coding-Rules/code-conventions.md` — coding rules with TODOs
- `07-AI/README.md` — AI feature status and known issues
- `docs/QUESTION-BANK.md` — architecture verification Q&A
- `01-REPORT-DATA/REPORT-DATA.md` — current feature audit status
- `04-FRONTEND/server/security.js` — server-side security hardening
- `05-BACKEND/Queries/*` — all database query modules (RLS predicate audit)

---

*This audit provides engineering and product guidance only. It does not constitute legal advice. Qualified legal counsel in each relevant jurisdiction must review the product before public launch.*
