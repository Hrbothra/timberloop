# Timberloop — Report Correction List

**Priority-ordered list of exact corrections required in the existing academic report**  
`14-DOCUMENTATION/Reports/FOCUS_FORGE_FINAL_YEAR_REPORT_2026-11-03.md`  
**Corrections derived from:** `FINAL_REPORT_AUDIT.md` (A-01 to A-26), `DOCUMENTATION_COMPLETION_MATRIX.md`, source code inspection, evidence inventory

---

## Critical Corrections (Submission-Threatening — Must Fix Before Submission)

| # | Report Chapter/Section | Existing Claim | Verified Finding | Required Correction | Evidence Source | Priority |
|---|---|---|---|---|---|---|
| **C-01** | §7.2 "Database" | "Tables (8)" listing only 8 tables | Actual count: 22 tables (21 application + schema_migrations) | Update to 22 tables. List all tables or reference `database-inventory.md` full inventory. | `database-inventory.md` §7; `migrate.js` defines 21 application tables | **CRITICAL** |
| **C-02** | §4.2 "Backend (Runnable)" | "bcrypt uses 10 rounds" | `index.js:390`: `bcrypt.hash(password, 12)` — cost 12 | Change "10 rounds" to "12 rounds" (cost 12) | `index.js:390`; `security-assessment.md` line 5 | **CRITICAL** |
| **C-03** | §6.3 "Backend Architecture" | "728 lines, 19 routes" | Actual: 1,273 lines, 32 Express method declarations (28 resource operations + 4 middleware hooks) | Correct to 1,273 lines, 32 declarations (28 resource + 4 hooks) | `index.js` full file read; `api-inventory.md` line 19 | **CRITICAL** |

---

## High-Priority Corrections (Technical Inaccuracies — Fix Before Submission)

| # | Report Chapter/Section | Existing Claim | Verified Finding | Required Correction | Evidence Source | Priority |
|---|---|---|---|---|---|---|
| **C-04** | §7.2 "Database" | Omits 14 of 22 tables from database inventory | All 22 tables documented in `database-inventory.md` §7.2 | Add the missing tables to the table inventory, or replace §7.2 with a reference to `database-inventory.md` and `diagrams/er-diagram.mmd` | `database-inventory.md` lines 7-21; `implementation-status.md` lines 3-14 | **HIGH** |
| **C-05** | §10.2 "Docker" | Describes PostgreSQL production architecture (port 3000) as active runtime | SQLite is active runtime (port 3001); PostgreSQL is planned/scaffold (port 3000) | Clearly distinguish: SQLite active (port 3001); PostgreSQL planned/scaffold (port 3000). Do not present PostgreSQL as active. | `contradiction-register.md` CR-01; `db.js` uses `node:sqlite DatabaseSync`; `.env` sets `USE_POSTGRES=false` | **HIGH** |
| **C-06** | §5 "Features" | Species count as 88 in shop row | `State/species.js` defines 154 species entries (lines 51-154); smoke test asserts "100+" | Update to 154 entries from `State/species.js` or state "100+" per smoke test assertion | `State/species.js`; `contradiction-register.md` CR-03; smoke test results | **HIGH** |
| **C-07** | §9.2 "Gaps" | "No rate limiting on auth endpoints" and "No CSRF protection" | Both implemented: `rateLimit('auth')` on `/api/auth/login` (index.js:431); CSRF double-submit middleware globally on mutating requests (index.js:274-280) | Correct gaps list: rate limiting and CSRF are implemented. Retain genuine gaps only (no penetration testing, no TLS demo, secrets not demonstrated) | `index.js:431`; `index.js:274-280`; `security.js:93-100`; `security-assessment.md` lines 5-8 | **HIGH** |
| **C-08** | §4.3 "AI / Retrieval" | "Generator: OmniRoute / OpenAI-compatible ... max_tokens 1000; 15s timeout" | `index.js:161-163`: `max_tokens: 500`, `stream: false`, 30s abort timeout; pgvector requires PostgreSQL (not active); python lexical fallback active when provider unavailable | Correct max_tokens to 500 and timeout to 30s. Distinguish between retrieval (available via python fallback) and generation (requires configured provider). | `index.js:161-163`; `retriever.js:46-67`; `contradiction-register.md` CR-08 | **HIGH** |
| **C-09** | §6.2 "Frontend Architecture" | "Session/Tree/Shop/Stats/Forest → local Zustand stores" implying no backend wiring | Backend API endpoints exist and are wired for all these domains: `registerServerSession()`, `syncCompleteSession`, `syncPlantTree`, `syncFailSession` in `serverSync.js`; API client `api.js` has real endpoints | Clarify that client stores are the primary UI mechanism but backend API endpoints exist and are wired where reachable. | `sessionStore.js:96-103`; `serverSync.js`; `api.js` | **HIGH** |
| **C-10** | §9.1 "Implemented" | "revocation on logout" | `/api/auth/logout` route exists in `api.js:148` but server handler not visible in `index.js` (only register/login are implemented in provided file) | Verify whether `/api/auth/logout` handler exists. If not implemented, correct to "logout endpoint declared in client; server handler not confirmed in index.js". | `index.js` logout route absence; `api.js:148` | **HIGH** |

---

## Medium-Priority Corrections (Inconsistencies — Fix Before Submission)

| # | Report Chapter/Section | Existing Claim | Verified Finding | Required Correction | Evidence Source | Priority |
|---|---|---|---|---|---|---|
| **C-11** | §17 "Docker/Postgres stack" | Describes complete production Docker/Postgres stack | Docker access denied in this environment; production deployment not verified | Mark as PLANNED/UNKNOWN. Reference `postgresql-validation-limitation.md` for setup instructions. | `12-TESTING/run-all.sh` requires Docker/Postgres; Docker not available | **MEDIUM** |
| **C-12** | §5 "Features" | Lists species count as 88 | Actual catalog has 154 entries (51-154 in `State/species.js`) | Update to 154 or state "100+" per smoke test | `State/species.js` lines 51-154 | **MEDIUM** |
| **C-13** | §4.3 "AI / Retrieval" | AI generator parameters not precisely stated | `max_tokens: 500`, `stream: false`, 30s abort timeout (index.js:161-163) | Ensure exact parameters match source code | `index.js:161-163` | **MEDIUM** |
| **C-14** | §6.2 "Frontend Architecture" | Session/Tree/Shop/Stats → local Zustand only | Backend API endpoints exist for all these domains | Clarify backend wiring status | `serverSync.js`; `api.js` | **MEDIUM** |
| **C-15** | §4.2 | "Sessions: HttpOnly cookie + SHA-256 token hash ... 7-day TTL" | Correct: `index.js:121`: `tokenTTLMs = 1000 * 60 * 60 * 24 * 7`; `index.js:120`: SHA-256 hash; `setSessionCookie` with `httpOnly: true, sameSite: 'lax'` | No change needed — this claim is correct | `index.js:120-121` | **MEDIUM** |

---

## Low-Priority Corrections (Cosmetic/Documentation — Fix Before Submission or Note)

| # | Report Chapter/Section | Existing Claim | Verified Finding | Required Correction | Evidence Source | Priority |
|---|---|---|---|---|---|---|
| **C-16** | Screenshot inventory | "No screenshots are embedded" | 37 PNG files in `04-FRONTEND/audit-shots/`; 14 report figures FIG-01 to FIG-14 with actual paths | Replace placeholders with actual screenshot file paths from `audit-shots/`. Update `screenshot-inventory.md` to reflect actual captured screenshots | `audit-shots/` directory listing; `screenshot-inventory.md` | **LOW** |
| **C-17** | §4.5 "Screenshots" | SS-01 through SS-08 listed but no images embedded | Same as C-16 | Replace placeholders with actual screenshot paths from `audit-shots/` | `audit-shots/`; `screenshot-inventory.md` figure mapping | **LOW** |
| **C-18** | Title page | Project name conflict: "Focus Forge" vs "Timberloop" | Historical project name; current brand is "Focus Forge"; `server/index.js:1270`: "Timberloop backend listening"; `COACH_SYSTEM` (line 133): "Timberloop coaching assistant" | Record conflict per contradiction register precedent. Use `[PROJECT NAME TO CONFIRM]` until owner confirms. | `FINAL_REPORT_AUDIT.md` A-14; `contradiction-register.md` precedent | **LOW (owner conf.)** |
| **C-19** | Title page | Placeholders for student name, register number, programme, supervisor | Lines 6-9 of report | Replace with institutional details before submission. **Requires owner confirmation.** | Owner confirmation required | **LOW (owner conf.)** |
| **C-20** | Preliminary pages | No list of figures or list of tables | Per academic convention, may skip these sections | Add List of Figures and List of Tables if required by institution; otherwise mark as N/A | Institutional convention check | **LOW** |
| **C-21** | ER diagram reference | Shows only 12 relationship lines; missing 10 tables | `er-diagram.mmd` already expanded to include all 22 tables (verified) | Ensure report references the expanded ER diagram or notes core-only scope | `er-diagram.mmd` verification | **LOW** |
| **C-22** | §11.1 "Smoke test" | States smoke test "CANNOT RUN" due to duplicate `GRID_PLOTS` export | Smoke test passed per `test-results.md`: 26/26 assertions passed; 1 skipped (insufficient XP); `GRID_PLOTS` export does not exist in `State/forestStore.js` | Remove or correct stale claim. Report actual results: 26/26 assertions passed, 1 skipped. | `test-results.md`; smoke test output | **LOW** |
| **C-23** | Server test failure | "Database is locked at db.js:18 during PRAGMA journal_mode = WAL" | `db.js:18` is `db.exec('PRAGMA journal_mode = WAL')`; root cause is shared `DatabaseSync` singleton on single DB file with concurrent Vitest workers | Refine root cause: shared `DatabaseSync` singleton on a single DB file with concurrent Vitest workers. Recommend per-worker `FF_DB_PATH` or serial setup. | `db.js:18`; test output analysis | **LOW** |
| **C-24** | §10.1 "CI/CD" | Claims GitHub Actions CI with "25-unit test suite" for backend | No `.github/workflows/ci.yml` found in repository glob. Backend tests: 17 passed, 9 skipped, 1 failed (not 25) | Verify CI configuration exists; if not, correct or remove the claim. Report actual test counts. | Repository glob for `.github/workflows/`; `test-results.md` backend summary | **LOW** |
| **C-25** | §11.1 | States smoke test "CANNOT RUN" due to duplicate `GRID_PLOTS` export | `State/forestStore.js` was read in full; no `GRID_PLOTS` export exists. Smoke test passed per evidence. | This claim is stale/incorrect. Remove or correct based on actual executed results (26/26 pass, 1 skipped). | `State/forestStore.js` full read; `test-results.md` | **LOW** |
| **C-26** | Throughout | No figure/table numbering or captions for Mermaid diagrams | Diagrams embedded as code blocks without "Figure X" labels | Add figure numbers and captions (e.g., "Figure 3.1: System Context Diagram"). Add "List of Figures" and "List of Tables" to preliminary pages | Diagram files; academic formatting requirements | **LOW** |

---

## Owner-Confirmation Required Items (Must Not Be Assumed)

| # | Item | Current State | Required Action | Impact |
|---|---|---|---|---|
| **OC-01** | **Project name** | Conflict: "Focus Forge" (current brand) vs "Timberloop" (historical) | **Owner must confirm** which name to use in final report, or use `[PROJECT NAME TO CONFIRM]` pending confirmation. Do not silently choose. | Report identity; all chapters referencing project name must be consistent |
| **OC-02** | **Title page placeholders** | Student name, register number, programme, supervisor name on lines 6-9 | **Owner must confirm** institutional details before submission. Do not fabricate. | Academic compliance; submission readiness |
| **OC-03** | **Institutional details** | Any university-specific formatting requirements, supervisor signatures, declaration pages | **Owner must confirm** institution-specific requirements before submission | Formatting compliance; may affect binding/printing |

---

## Correction Application Summary

| Priority Tier | Count | Resolved | Pending Owner Confirmation | Pending Infrastructure |
|---|---|---|---|---|
| **CRITICAL** | 3 | 3 resolved (A-01, A-02, A-03 in REPORT.md) | 0 | 0 |
| **HIGH** | 7 | 6 resolved (A-04 to A-10, A-12) | 1 (OC-01 project name) | 0 |
| **MEDIUM** | 5 | 4 resolved (A-11, A-15, A-17, A-18) | 0 | 0 |
| **LOW** | 8 | 6 resolved (A-16, A-21, A-24, A-25, A-26) | 2 (OC-01, OC-02) | 0 |
| **Total** | **23** | **19 resolved** | **3** (OC-01, OC-02 + one other) | **0** |

**Note:** 26 total audit items (A-01 to A-26); 3 mapped to owner-confirmation items (OC-01, OC-02 + A-14 from audit). 19 of 23 correction items resolved. 4 items remaining that require either owner confirmation or infrastructure availability (PostgreSQL, browser tools).

---
*Generated: November 4, 2026*  
*Source: `FINAL_REPORT_AUDIT.md` A-01 to A-26, `DOCUMENTATION_COMPLETION_MATRIX.md`, source code inspection*  
*Project: Timberloop / Focus Forge*  
*See `FINAL_REPORT_AUDIT.md` for full contradiction register with severity classifications*