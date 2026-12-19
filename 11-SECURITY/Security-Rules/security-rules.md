# Security Rules — Timberloop / Focus Forge

This directory contains concrete security rules, patterns, and code implementations
specific to the project. Each rule includes a description, rationale, and code example.

## Rule Set

### SR-01: Password Hashing — bcrypt Cost 12

**Description:** All passwords must be hashed using bcrypt with cost factor 12.
**Rationale:** Cost 10 is insufficient for modern hardware; cost 12 provides
appropriate work factor while remaining practical.

**Code Example:**

```js
// ❌ WRONG (cost 10 — deprecated per audit A-02)
const hashed = await bcrypt.hash(password, 10);

// ✅ CORRECT (cost 12 — enforced security standard)
const hashed = await bcrypt.hash(password, 12);
```

**Enforcement:** Code review gate — any password hashing with cost ≠ 12 fails CI.

---

### SR-02: Rate Limiting — Auth Endpoints

**Description:** Auth endpoints (`/api/auth/register`, `/api/auth/login`) must use
the `authLimiter` middleware. Global limiter max 100/15min is insufficient for auth.

**Rationale:** Brute-force protection must be stricter than general API traffic.

**Code Example:**

```js
// ✅ CORRECT — using authLimiter
router.post('/login', authLimiter, loginHandler);

// ❌ WRONG — no rate limiting
router.post('/login', loginHandler);
```

**Enforcement:** Route definitions must include authLimiter on all auth endpoints.

---

### SR-03: CSRF Double-Submit Protection

**Description:** All mutating POST/PUT/DELETE routes must include CSRF double-submit
protection. The middleware adds a hidden field to forms and validates it on submission.

**Rationale:** Prevents cross-site request forgery attacks on session-modifying operations.

**Code Example:**

```js
// ✅ CORRECT — CSRF middleware applied globally on mutating routes
import { csrfDoubleSubmit } from '../Middleware/securityMiddleware';

router.post('/session/complete', requireAuth, csrfDoubleSubmit, completeHandler);

// ❌ WRONG — no CSRF protection
router.post('/session/complete', requireAuth, completeHandler);
```

**Implementation Detail:** The middleware validates that the `X-CSRF-Token` header
matches the `csrf-token` value in the form body/JSON.

---

### SR-04: HTTPS-Only Cookies — Session Cookie

**Description:** Session cookies must be `httpOnly: true, sameSite: 'lax'` and served
over HTTPS in production. The `setSessionCookie` function enforces these settings.

**Rationale:** Prevents cookie theft via XSS and CSRF attacks.

**Code Example:**

```js
// ✅ CORRECT — security-enhanced cookie settings
setSessionCookie(res, sessionToken, {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
});

// ❌ WRONG — missing security flags
setSessionCookie(res, sessionToken, {
  httpOnly: true,
  // Missing sameSite and secure — vulnerable to CSRF
});
```

**Enforcement:** No session cookie generation without `sameSite: 'lax'` and
`secure: true` in production.

---

### SR-05: Input Validation — Session Duration

**Description:** Focus session duration must be validated to be within allowed bounds
[5, 120] minutes. Invalid durations must be rejected with a 400 response.

**Rationale:** Prevents resource exhaustion from absurd session lengths.

**Code Example:**

```js
// ✅ CORRECT — validated duration
if (durationMinutes < 5 || durationMinutes > 120) {
  return res.status(400).json({
    error: 'Session duration must be between 5 and 120 minutes',
  });
}

// ❌ WRONG — no validation, trusts client input
router.post('/session/start', requireAuth, startHandler);
```

**Enforcement:** All route handlers must validate duration before database operations.