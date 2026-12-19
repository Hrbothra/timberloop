# Deliverable 15: Security Classification

## Overview
This document classifies each security control, practice, or feature identified in the TIMBERLOOP specification (especially from Deliverable 7: Authentication/Security Architecture) into one of four categories:

- **NOW**: Required for the initial production release (V1). Must be implemented before launch.
- **PRE‑PRODUCTION**: Required before moving to a production‑scale deployment (e.g., after initial launch but before handling sensitive data at scale or public exposure). Can be deferred to a early post‑launch sprint.
- **FUTURE**: Beneficial but not essential for the core product; consider for later versions when scale, regulation, or risk justifies the effort.
- **NOT NEEDED**: Not applicable or unnecessary for TIMBERLOOP’s threat model and product philosophy.

The classification is based on risk, compliance, implementation complexity, and alignment with the “Fewer features, higher effectiveness” principle.

## Classification Table

| Security Control / Practice | Category | Rationale |
|-----------------------------|----------|-----------|
| **Password Hashing (Argon2id or bcrypt, work factor ≥12)** | NOW | Fundamental protection for stored credentials; low cost, high impact. |
| **Minimum Password Length 12 + Complexity Rules** | NOW | Defends against brute‑force and credential stuffing; easy to enforce. |
| **Breach‑Checked Passwords (HaveIBeenPwned API)** | PRE‑PRODUCTION | Adds value but introduces external dependency and latency; can be added after launch. |
| **HttpOnly, Secure, SameSite=Strict Session Cookie** | NOW (Secure & SameSite in production) | Essential for session integrity; Secure flag requires TLS (already NOW). |
| **Server‑Side Session Storage (Redis or PostgreSQL)** | NOW | Prevents token theft; enables logout and revocation. |
| **Short‑Lived Access Tokens + Refresh Token Rotation** | PRE‑PRODUCTION | Improves security but adds complexity; can start with long‑lived random tokens and rotate later. |
| **CSRF Protection (Double‑Submit Cookie or Custom Header)** | NOW | Critical for preventing cross‑site request forgery on state‑changing endpoints. |
| **Security Headers: CSP (nonce‑based), HSTS, X‑Frame‑Options: DENY, X‑Content‑Type‑Options, Referrer‑Policy** | NOW (CSP may start with report‑only) | Low‑effort, high‑impact mitigations; HSTS requires TLS. |
| **Input Validation Library (Zod or Joi) on All Endpoints** | NOW | Prevents injection and logic flaws; minimal overhead. |
| **Output Encoding (HTML/JS escape) for Any User‑Generated Content Rendered** | NOW | Mitigates stored/reflected XSS; applies to chat, profiles, etc. |
| **Rate Limiting per Endpoint (per‑IP & per‑User where sensible)** | NOW | Thwarts brute‑force, credential stuffing, and abuse; easy to implement. |
| **Account Lockout After Failed Attempts (Progressive Delays)** | NOW | Essential for auth endpoints; simple to add. |
| **Multi‑Factor Authentication (TOTP Optional)** | PRE‑PRODUCTION | Enhances security for high‑value accounts; not required for launch but recommended soon after. |
| **Passkeys / WebAuthn Support** | FUTURE | Advanced phishing‑resistance; justified only after scaling or regulatory pressure. |
| **Session Device Management (View & Revoke Active Sessions)** | PRE‑PRODUCTION | Useful UX and security; can be added post‑launch. |
| **Audit Logging for Sensitive Actions (login, logout, permission changes, data edits, admin ops)** | NOW | Required for accountability and incident response; low cost to implement. |
| **Integrity Logging for Anti‑Cheat (session violations, impossible rewards, timing anomalies)** | NOW | Core to preventing cheating; part of session service. |
| **Structured JSON Logging (with request ID, user ID, timestamp, outcome)** | NOW | Facilitates monitoring and debugging; trivial to add. |
| **Log Retention & Rotation (e.g., 90 days security, 30 days debug)** | PRE‑PRODUCTION | Operational necessity; can be managed via logrotate or cloud logging. |
| **Alerting on Auth Failures, Impossible Events, Error Rate Spikes** | PRE‑PRODUCTION | Important for ops; can be added after basic logging is stable. |
| **Dependency Scanning (npm audit, Dependabot) in CI** | NOW | Low effort, high value; should be part of CI from start. |
| **SAST (ESLint Security Plugin, etc.) in CI** | NOW | Catches low‑hanging flaws; integrated into lint step. |
| **DAST (OWASP ZAP) in Staging Pipeline** | PRE‑PRODUCTION | Worthwhile before public release; can be run on staging builds. |
| **Container Scanning (Trivy/Clair) for Docker Images** | PRE‑PRODUCTION | If using containers; add before prod deployment. |
| **Secrets Management: .env for Dev, Vault/AWS Secrets Manager for Prod** | NOW (Vault optional for small scale) | Essential to avoid hard‑coded secrets; managed via environment files is acceptable for initial launch if access restricted. |
| **Environment‑Specific Config (dev/test/prod) with Immutable Infra Tendency** | PRE‑PRODUCTION | Good practice; can start with simple env vars and evolve. |
| **Network Segmentation (Database Not Publicly Exposed)** | NOW | Basic deployment rule; ensure DB only accessible from app servers. |
| **Run Application as Non‑Root User** | NOW | Fundamental container/host hygiene. |
| **Read‑Only Root Filesystem for Containers (where possible)** | FUTURE | Adds complexity; consider after initial launch if using containers. |
| **Resource Limits (CPU/Memory) per Container** | PRE‑PRODUCTION | Prevents noisy‑neighbor issues; add when moving to orchestrated environment. |
| **TLS 1.2+ with Strong Cipher Suites, HSTS Preload** | NOW (HSTS preload optional) | Mandatory for confidentiality and integrity; Let’s Encrypt suffices. |
| **Regular Certificate Rotation (Automated via Let’s Encrypt)** | NOW | Low effort with automation; should be in place. |
| **Backup & Disaster Recovery Testing (Encrypted Backups, Restore Drills)** | PRE‑PRODUCTION | Critical but can be scheduled after launch; ensure backups are taken from day 1. |
| **Geographic Redundancy for Disaster Recovery** | FUTURE | Only needed for high availability aspirations; not required for V1. |
| **Behavioral Anomaly Detection (e.g., impossible focus streaks)** | FUTURE | Interesting but adds complexity; consider after cheating incidents observed. |
| **Formal Threat Modeling (STRIDE/PASTA) for Major Features** | PRE‑PRODUCTION | Valuable for securing new components; can be done per feature before implementation. |
| **Security Champions & Regular Brown Bag Sessions** | PRE‑PRODUCTION | Improves culture; can start after core team is established. |
| **Bug Bounty Program (if scale justifies)** | FUTURE | Not needed for initial launch; consider after public release and growth. |
| **Privacy by Design (Data Minimization, Consent for Optional Analytics)** | NOW | Collect only what is needed; avoid unnecessary data; basic principle. |
| **Data Subject Rights Procedures (Access, Deletion)** | PRE‑PRODUCTION | Required if subject to GDPR/CCPA; can be implemented before handling EU/users. |
| **Encryption at Rest for Sensitive Fields (if regulated)** | FUTURE | Only if legal mandate requires encrypting emails, etc.; not needed otherwise. |
| **Secure Software Development Life Cycle (SSDLC) Gate Reviews** | PRE‑PRODUCTION | Integrate security checks into sprint definition of done; lightweight version now, formal later. |

## Application of Classification

- **NOW items** must be completed before the first production launch (end of Phase 4 in the roadmap).
- **PRE‑PRODUCTION items** should be tackled in the first 1‑2 months post‑launch or integrated into later sprints of Phase 3 if time permits.
- **FUTURE items** go into the product backlog for consideration after V1 stabilizes.
- **NOT NEEDED** items are omitted from the backlog unless circumstances change.

## Example Mapping to Controls in Deliverable 7

| Control from Deliverable 7 | Classification |
|----------------------------|----------------|
| Password hashing (bcryptjs, 12+ rounds) | NOW |
| Minimum password length 8 → increase to 12 | NOW |
| HttpOnly cookie, SameSite=Lax, 7‑day TTL (add Secure, Strict) | NOW |
| Parameterized queries (already) | NOW |
| Account isolation (user_id scoped) | NOW |
| CSRF protection (missing) | NOW |
| Security headers (missing) | NOW |
| Rate limiting on auth endpoints (partial) | NOW |
| Input validation library (missing) | NOW |
| Secrets in .env (gitignored) – move to Vault for prod | PRE‑PRODUCTION (or NOW if using env files with restricted access) |
| Dependency scanning | NOW |
| SAST/DAST | NOW / PRE‑PRODUCTION |
| Container scanning | PRE‑PRODUCTION |
| Backup & restore testing | PRE‑PRODUCTION |
| Logging & audit (partial) | NOW |
| Integrity events (partial) | NOW |
| Session violation detection | NOW |
| MFA (optional) | PRE‑PRODUCTION |
| Passkeys | FUTURE |

---
*Use this classification to prioritize security work, allocate sprint capacity, and communicate risk levels to stakeholders.*