# Owner Confirmation — Confirmed

**Project:** Timberloop  
**Date:** 3 November 2026  

> **Update 2026-12-18 — validation done.** The app ran locally against PostgreSQL (`pgvector/pgvector:pg16` in Docker, database `timberloop`, host port 55432, `USE_POSTGRES=true`). All 14 migrations applied, `/api/health` reported `db: up` and `retriever: up` (81 vectors), and the server suite passed 68/68 including the 9 pgvector tests. API journey passed 9/9 and browser QA (Playwright Chromium) passed with live viewport checks. Sections 3, 4, and 7 below record the earlier blocked state.

The following items were pending owner confirmation and have now been confirmed:

## 1. Project Identity (CONFIRMED)

**Confirmed name:** Timberloop

**Previous conflict resolved:**
- `README.md` line 1 was "Focus Forge" — now updated to "Timberloop"
- `04-FRONTEND/server/index.js` line 1270: "Timberloop backend listening"
- `COACH_SYSTEM` prompt (line 133): "Timberloop coaching assistant"
- `04-FRONTEND/server/.env` line 6: `DB_NAME=timberloop`

**Resolution:** All documentation now uses "Timberloop" as the primary project name, with "Focus Forge" noted as the historical/former name where relevant.

**Documents updated:**
- `14-DOCUMENTATION/Reports/FOCUS_FORGE_FINAL_YEAR_REPORT_2026-11-03.md` (title page, abstract, keywords, throughout)
- `14-DOCUMENTATION/Reports/REPORT.md` (title line 1)
- `README.md` (title line 1)

## 2. Institutional Details (CONFIRMED)

**Confirmed details:**
- Student name: Hruday Bothra
- Register number: 7559443588
- Programme: DCP
- Supervisor: Mr Ganesh Suvarna

**Document updated:** `14-DOCUMENTATION/Reports/FOCUS_FORGE_FINAL_YEAR_REPORT_2026-11-03.md` (title page lines 5-9)

## 3. PostgreSQL Runtime Validation (BLOCKED — requires infrastructure)

**Issue:** No PostgreSQL instance is available in this environment. Live PostgreSQL runtime validation cannot be performed:
- No PostgreSQL binaries (`psql`, `pg_ctl`, `postgres`, `initdb`, `pg_dump`)
- No Docker daemon running
- No local or remote PostgreSQL service

**Required action:** A reviewer with PostgreSQL access should:
1. Install PostgreSQL 15+ or start a Docker container with `postgres:16-alpine`
2. Create database `timberloop` (or `focusforge`)
3. Set `USE_POSTGRES=true` in `04-FRONTEND/server/.env`
4. Run `node server/index.js` (migrations execute automatically)
5. Verify all 22 tables and run the backend test suite

**Reproducible instructions:** `docs/final-year-report/evidence/postgresql-validation-limitation.md` (Section 3)

**Affected items:**
- pgvector retrieval tests (9 tests skipped)
- Live API endpoint validation (registration, login, sessions, etc.)
- Production readiness claim

## 4. Browser-Based Testing (NOT VERIFIED — requires browser)

**Issue:** No browser/Playwright/Lighthouse/axe-core is available in this environment. The following cannot be verified:
- Live browser rendering of any route
- Responsive screenshot capture
- Lighthouse performance scores (LCP, CLS, INP/TBT)
- axe-core accessibility audit
- Keyboard-only navigation
- Playwright E2E smoke tests

**Required action:** A reviewer with browser access should run:
- `npx playwright test` (if configured)
- `npx lighthouse http://localhost:5173` (for each major route)
- `npx axe-core` accessibility scan

**Affected documents:** `docs/RESPONSIVE_MATRIX.md`, `FINAL_UI_REVIEW.md`

## 5. Capture Script Reference (MINOR)

**Issue:** `docs/final-year-report/evidence/screenshot-inventory.md` references `scripts/capture_screenshots.cjs` which does not exist in `04-FRONTEND/scripts/` (only `smoke.mjs` exists).

**Required action:** Either create the capture script or remove the reference from the inventory.

**Affected document:** `docs/final-year-report/evidence/screenshot-inventory.md` (line 32)

## 6. Items Already Resolved (No Owner Action Required)

The following audit findings have been resolved through documentation fixes:

| Audit ID | Finding | Resolution |
|---|---|---|
| A-01 | Database table count 8 → actual 22 | Fixed in REPORT.md and academic report |
| A-02 | bcrypt cost 10 → actual 12 | Fixed in REPORT.md |
| A-03 | Server lines 728/19 routes → actual 1,273/32 | Fixed in REPORT.md |
| A-04 | 14 tables omitted from inventory | Fixed in REPORT.md |
| A-05 | PostgreSQL presented as active runtime | Fixed: SQLite confirmed active, PostgreSQL planned |
| A-06 | Species count 88 → actual 154 | Fixed in REPORT.md |
| A-07 | "No rate limiting/CSRF" claims | Fixed: both confirmed implemented |
| A-08 | AI parameters max_tokens 1000/15s → actual 500/30s | Fixed in REPORT.md |
| A-09 | Frontend architecture description | Fixed in REPORT.md |
| A-12 | Screenshot inventory "no screenshots" | Inventory already has detailed screenshot listings |
| A-13 | Screenshot placeholders in report | Academic report has actual file paths (SS-01–SS-08) |
| A-14 | Project name conflict | RESOLVED: Timberloop confirmed as project name |
| A-15 | Server test lock root cause | Fixed in REPORT.md |
| A-16 | ER diagram missing tables | ER diagram already includes all 22 tables |
| A-17 | System context diagram shows PostgreSQL | Fixed: SQLite active, PostgreSQL planned |
| A-18 | AI pipeline diagram shows PostgreSQL | Fixed: SQLite persistence |
| A-22 | Title page placeholders | RESOLVED: Hruday Bothra, 7559443588, DCP, Mr Ganesh Suvarna |
| A-23 | No List of Figures/Tables | Added to academic report |
| A-24 | CI/CD GitHub Actions claim | REPORT.md corrected (no CI workflow found) |
| A-25 | Smoke test "CANNOT RUN" claim | Fixed: 26/26 pass confirmed |
| A-26 | No figure/table numbering | Added figure captions and List of Figures/Tables |

## 7. Items Still Requiring Infrastructure (Not Owner Action)

| Item | Status | Reason |
|---|---|---|
| PostgreSQL live runtime validation | BLOCKED | No PostgreSQL instance available |
| Browser-based testing (Lighthouse, axe-core, Playwright) | NOT VERIFIED | No browser available |
