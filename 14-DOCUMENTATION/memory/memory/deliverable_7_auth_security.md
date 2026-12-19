# Deliverable 7: Authentication/Security Architecture

## Overview
TIMBERLOOP requires a robust authentication and security foundation to protect user data, prevent cheating, and ensure system integrity. This document outlines the security architecture, building on the current implementation while addressing identified gaps and aligning with the TIMBERLOOP philosophy of "Fewer features, higher effectiveness."

## Authentication System

### Core Requirements
1. **Strong password policies**: Minimum length, complexity, breach checking
2. **Secure session management**: HttpOnly cookies, CSRF protection, secure flags
3. **Multi-factor authentication (MFA)**: Optional TOTP or passkeys for enhanced security
4. **Rate limiting and account lockout**: Prevent brute-force attacks
5. **Least privilege**: Users only access their own data
6. **Password hashing**: Modern, adaptive algorithm (Argon2id or bcrypt)
7. **Secure credential storage**: No plaintext secrets, environment-specific management

### Current State Assessment
From the audit:
- ✅ Password hashing: bcryptjs (10 rounds)
- ✅ Sessions: HttpOnly cookie (`ff_session`), SameSite=Lax, 7-day TTL
- ✅ Parameterized queries: All SQL via prepared statements
- ✅ Account isolation: Queries scoped by `user_id`
- ❌ Missing: CSRF protection (only SameSite=Lax mitigation)
- ❌ Missing: Security headers (CSP, HSTS, X-Frame-Options)
- ❌ Missing: Rate limiting on auth endpoints (only login has basic limit)
- ❌ Missing: Input validation library
- ⚠️ Cookie `secure: false` in dev (must be true in production)

### Target Authentication Architecture

#### 1. Password Handling
- **Algorithm**: Argon2id (recommended) or bcrypt with configurable work factor
- **Salt**: Generated per-password using cryptographically secure random bytes
- **Work factor**: Tuned to ~100ms hash time on production hardware
- **Breach checking**: Optional integration with HaveIBeenPwned API for new passwords
- **Password policy**:
  - Minimum length: 12 characters
  - Require mix of character types (uppercase, lowercase, number, symbol)
  - No common passwords (top 10k leaked)
  - No user-specific info (email, username)

#### 2. Session Management
- **Session ID**: Cryptographically random UUID v4
- **Storage**: 
  - Server-side: Redis or PostgreSQL table with TTL
  - Client-side: HttpOnly, Secure, SameSite=Strict cookie
- **Token rotation**:
  - Access tokens: Short-lived (15-30 min) if using JWT approach
  - Refresh tokens: Long-lived (7-30 days) with rotation on use
  - Alternative: Simple random token with server-side storage and 7-day absolute expiry
- **CSRF Protection**:
  - Double-submit cookie OR custom header (`X-CSRF-Token`)
  - Token stored in encrypted cookie or localStorage (readable by JS)
  - Required on all mutating endpoints (POST, PUT, PATCH, DELETE)
- **Logout**:
  - Invalidate server-side session
  - Clear client-side cookie
  - Optional: Invalidate all other sessions (security feature)

#### 3. Multi-Factor Authentication (MFA)
- **Optional but recommended** for security-conscious users
- **Methods**:
  - TOTP (Google Authenticator, Authy) via `speakeasy` or `otplib`
  - Passkeys (WebAuthn) for phishing-resistant authentication
  - SMS/TOTP fallback codes (less preferred due to SIM swapping)
- **Implementation**:
  - During enrollment: Generate secret, show QR code, verify challenge
  - During login: After password validation, prompt for MFA code
  - Backup codes: Generate and display once during enrollment
  - Trusted devices: Optional skip MFA on recognized devices

#### 4. Rate Limiting & Account Protection
- **Auth endpoints**:
  - Login: 5 attempts/minute per IP, 10 attempts/hour per account
  - Registration: 3 attempts/minute per IP to prevent account farming
  - Password reset: 3 attempts/hour per email/IP
- **Account lockout**:
  - After 5 failed login attempts: 15-minute lockout
  - After 10 failed attempts: 1-hour lockout
  - After 15 failed attempts: 24-hour lockout or manual unlock
  - Lockout cleared by successful login
- **IP-based protections**:
  - Fail2ban-style monitoring for distributed attacks
  - CAPTCHA after repeated failures (optional)

#### 5. Authorization & Access Control
- **Resource ownership**: All endpoints must verify `req.user.id` matches resource `user_id`
- **Role-based access**: Not needed for V1 (all users have same permissions)
- **Least privilege**: 
  - Users can only read/update/delete their own goals, sessions, etc.
  - Admin functions (if added) require separate role
- **Data minimization**: 
  - API responses only include necessary fields
  - Never return password hashes, session tokens, or internal IDs unnecessarily

### Security Headers & Protections
All responses should include:
- `Content-Security-Policy`: 
  ```
  default-src 'self';
  script-src 'self' 'nonce-[RANDOM]' 'strict-dynamic';
  style-src 'self' 'unsafe-inline';
  img-src 'self' data: https:;
  font-src 'self';
  connect-src 'self';
  frame-ancestors 'none';
  base-uri 'self';
  form-action 'self';
  ```
- `Strict-Transport-Security`: `max-age=31536000; includeSubDomains` (HTTPS only)
- `X-Content-Type-Options`: `nosniff`
- `X-Frame-Options`: `DENY`
- `Referrer-Policy`: `strict-origin-when-cross-origin`
- `Permissions-Policy`: `geolocation=(), microphone=(), camera=()`

### Input Validation & Sanitization
- **Validation library**: Use `zod` or `joi` for schema validation
- **Validation layers**:
  1. Syntactic (JSON parsing, content-type)
  2. Semantic (field presence, types, constraints)
  3. Business logic (state transitions, permissions)
- **Sanitization**:
  - HTML escape on output (prevent XSS)
  - SQL injection prevention via parameterized queries (already in place)
  - Command injection prevention (avoid shell commands)
  - Path traversal prevention (validate file paths)

### Secure File Uploads (for learning resources)
If implemented:
- **Validation**:
  - File type: Whitelist extensions (.pdf, .txt, .md, .jpg, .png)
  - MIME type: Verify actual content matches extension
  - Size limit: 10MB per file, 50MB total per user
  - Filename sanitization: Remove path components, replace special chars
  - Virus scanning: Integrate with ClamAV or similar service
- **Storage**:
  - Save to non-web-accessible directory or object storage (S3)
  - Serve via signed URLs or backend proxy
  - Never store executable extensions
  - Use random filenames for stored files
- **Access control**:
  - Verify ownership before serving
  - Rate limit download endpoints
  - Log access for audit

### Secrets & Configuration Management
- **Environment variables**:
  - Never commit secrets to repository
  - Use `.env` for development (gitignored)
  - Production: Vault, AWS Secrets Manager, or similar
- **Required secrets**:
  - Database credentials
  - Session signing key (if using signed cookies)
  - Argon2id/bcrypt work factor (can be config, not secret)
  - MFA issuer name
  - Email service credentials (if implementing email)
  - Third-party API keys (OmniRoute, etc.)
- **Configuration**:
  - Separate configs per environment (dev, test, prod)
  - Feature flags for gradual rollouts
  - Immutable infrastructure where possible

### Audit & Integrity Logging
- **Audit events** (already partially implemented):
  - Authentication: login, logout, registration, MFA challenge/verify
  - Authorization: permission denials, privilege escalation attempts
  - Data changes: goal creation/update/deletion, session completion
  - Security: password changes, email changes, session modifications
  - Administrative: system config changes, user impersonation (if supported)
- **Integrity events** (anti-cheat):
  - Session violations: tab switch, page hidden, monk mode violations
  - Reward anomalies: points claims exceeding daily caps
  - Impossible timing: sessions completed in humanly impossible time
  - Location anomalies: impossible IP jumps (if using geo-IP)
- **Logging standards**:
  - Structured JSON logging
  - Include: timestamp, user ID (if authenticated), event type, outcome, IP
  - Exclude: passwords, tokens, sensitive payloads
  - Retention: 90 days for security logs, 30 days for debug logs
  - Alerting: Trigger on repeated failures, impossible events

### Vulnerability Management
- **Dependencies**:
  - `npm audit` and `npm outdated` in CI
  - Automatic dependency updates via Dependabot or similar
  - CVE monitoring for production dependencies
- **Code scanning**:
  - SAST: ESLint security plugins, SonarQube, or similar
  - DAST: OWASP ZAP or similar in staging
  - Container scanning: Trivy or Clair for Docker images
- **Penetration testing**:
  - Annual external pentest
  - Regular bug bounty program (if scale justifies)
  - Red team/blue tabletop exercises

### Production Considerations
- **TLS**: 
  - Minimum TLS 1.2, prefer 1.3
  - Strong cipher suites (ECDHE-ECDSA-AES128-GCM-SHA256, etc.)
  - HSTS preloading for domains
  - Regular certificate rotation (Let's Encrypt or corporate PKI)
- **Infrastructure**:
  - Run as non-root user
  - Read-only filesystem where possible
  - Network segmentation (DB not publicly accessible)
  - Container resource limits (CPU, memory)
  - Read-only root filesystem for containers
- **Monitoring**:
  - Health checks: endpoint + DB + cache
  - Metrics: latency, error rates, auth failures
  - Log aggregation: ELK stack or similar
  - Alerting: on auth spikes, error rates, latency

### Data Protection & Privacy
- **GDPR/CCPA compliance** (if applicable):
  - Right to access: Export user data
  - Right to be forgotten: Anonymize or delete user data
  - Data minimization: Only collect what's necessary
  - Consent: For optional data collection (analytics, etc.)
- **Encryption at rest**:
  - Consider encrypting sensitive fields (email, username) if required by regulation
  - Use column-level encryption or application-level encryption
  - Key management via cloud KMS or HashiCorp Vault
- **Backups**:
  - Encrypted, regular backups
  - Tested restore procedures
  - Geographic redundancy for disaster recovery

### Security Testing in SDLC
- **Threat modeling**: 
  - STRIDE or PASTA for major features
  - Focus on authentication, session hijacking, cheating vectors
- **Security testing**:
  - SAST in IDE and CI
  - Dependency scanning on build
  - Manual penetration testing before major releases
  - Fuzzing for input validation (if resources allow)
- **Security champions**: 
  - Train developers on secure coding practices
  - Regular security brown bags

### Implementation Roadmap
1. **Immediate (Sprint 0)**:
   - Add CSRF protection (double-submit cookie)
   - Add security headers middleware
   - Strengthen password validation (min length 12)
   - Add rate limiting to registration endpoint
   - Update bcrypt work factor to 12+
2. **Short-term (Sprint 1-2)**:
   - Implement MFA (TOTP) as optional feature
   - Add account lockout mechanism
   - Implement proper input validation with zod
   - Add session device tracking (show active sessions)
3. **Medium-term (Sprint 3-4)**:
   - Add passkey/WebAuthn support
   - Implement comprehensive audit logging
   - Add IP-based anomaly detection
   - Integrate breach password checking
4. **Long-term**:
   - Consider transitioning to refresh token rotation
   - Implement behavioral analysis for anomaly detection
   - Add centralized security dashboard

### Specific Fixes for Current Codebase
Based on the audit of `server/index.js`:
1. **Add CSRF protection**:
   - Generate CSRF token on login, store in encrypted cookie
   - Require `X-CSRF-Token` header on mutating endpoints
   - Validate token matches cookie value
2. **Add security headers**:
   - Implement helmet.js or custom middleware
   - Configure CSP with nonce for inline scripts if needed
3. **Strengthen auth rate limiting**:
   - Add rate limit to registration endpoint
   - Implement progressive delays
4. **Input validation**:
   - Add validation for email format, password length
   - Sanitize strings (trim, limit length)
5. **Password hashing**:
   - Increase bcrypt rounds to 12
   - Consider migrating to argon2id in future
6. **Cookie flags**:
   - Set `secure: true` in production (based on NODE_ENV)
   - Consider `SameSite=Strict` for better CSRF protection

### Non-Goals (For V1)
- **Biometric authentication**: Device-specific, complex to implement web-wide
- **Hardware security keys**: Beyond scope of initial MFA
- **Behavioral biometrics**: Continuous authentication requires significant data
- **Decentralized identity**: Web3 wallets, DID (not aligned with product focus)
- **Anonymous usage**: Product requires account for progression tracking
- **Single Sign-On (OAuth/SAML)**: Adds complexity; email/password sufficient for V1

---
*This authentication and security architecture provides a strong foundation for TIMBERLOOP while aligning with its core principles of effectiveness over feature bloat.*