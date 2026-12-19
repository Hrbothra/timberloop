# Final-Year Report Metadata — Timberloop / Focus Forge

## Document Information

| Field | Value |
|---|---|
| **Report Title** | Timberloop - Gamified Focus and Productivity Web Application |
| **Student Name** | Hruday Bothra |
| **Register Number** | 7559443588 |
| **Programme** | DCP (Digital and Computer Programming) |
| **Supervisor** | Mr Ganesh Suvarna |
| **Submission Date** | 3 November 2026 |
| **Project Origin** | Initially conceptualized as "Focus Forge", evolved into "Timberloop" |
| **Course** | Final-Year Project — Academic Year 2025-2026 |

## Version History

| Version | Date | Author | Changes |
|---|---|---|---|
| v1.0 | 2026-01-15 | Hruday Bothra | Initial project proposal |
| v2.0 | 2026-03-01 | Hruday Bothra | Major architecture redesign (SQLite → PostgreSQL migration planning) |
| v3.0 | 2026-11-03 | Hruday Bothra | Final submission with all contradictions resolved |

## Document Conventions

### Chapter Numbering
- Chapters follow sequential numbering: 1–7
- Appendices use alphabetical labeling: A–F
- Figures are numbered: Figure X.Y (Chapter.X, Figure Y)
- Tables are numbered: Table X.Y (Chapter.X, Table Y)

### Evidence Tracking
- All test results referenced from `docs/final-year-report/evidence/test-results.md`
- All screenshot mappings from `docs/final-year-report/evidence/screenshot-inventory.md`
- All contradiction resolutions from `FINAL_REPORT_AUDIT.md` (A-01 to A-26)
- All database table inventory from `06-DATABASE/Schema/migrate.js` and `database-inventory.md`

### Database Convention
- **Active runtime**: SQLite via `node:sqlite` `DatabaseSync`, WAL mode, port 3001
- **Planned migration**: PostgreSQL, port 3000, enabled via `USE_POSTGRES=true`
- **Never claim PostgreSQL as active runtime** without infrastructure validation

### Project Name Convention
- **Primary name**: Timberloop (confirmed owner confirmation)
- **Historical name**: Focus Forge (noted where relevant, e.g., initial concept phase)
- **Never mix names inconsistently** within the same document section

## Appendix Index

| Appendix | Title | Location |
|---|---|---|
| A | Evidence Inventory | `14-DOCUMENTATION/Reports/Appendix-A.md` (or `docs/final-year-report/evidence/FINAL_EVIDENCE_SUMMARY.md`) |
| B | Requirements Traceability Matrix | `14-DOCUMENTATION/Reports/Appendix-B.md` |
| C | API Request/Response Guidance | `14-DOCUMENTATION/Reports/Appendix-C.md` |
| D | Database Table Inventory | `14-DOCUMENTATION/Reports/Appendix-D.md` (or `04-FRONTEND/server/migrate.js`) |
| E | Submission Checklist | Included in academic report |
| F | Reproducibility Commands | `14-DOCUMENTATION/Reports/Appendix-F.md` |

## Reproducibility

### Commands (verified on 3 November 2026)

```bash
# Frontend
cd 04-FRONTEND
npm run test        # Vitest: 23/23 pass
npm run test:smoke  # Store integration smoke: 26/26 pass
npm run lint        # ESLint: 0 errors
npm run build       # Vite build: passes with warnings

# Server
cd 04-FRONTEND/server
npm test            # Server Vitest: 27 passed, 9 skipped (pgvector)
npm run lint        # Server ESLint: 0 errors

# Build verification
npm run build       # 1,088 modules transformed in ~16.30s
```

### Known Limitations (do not claim as capabilities)

- No PostgreSQL live validation (infrastructure blocked — see `postgresql-validation-limitation.md`)
- No browser-based testing (Lighthouse, axe-core, Playwright — no browser available)
- No penetration testing performed
- No production TLS deployment demonstrated
- No secret management or backup/restore procedures demonstrated