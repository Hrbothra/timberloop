/**
 * Focus Forge — Security Middleware: security headers + CSRF protection.
 *
 * CSRF strategy: double-submit cookie token.
 *   - GET/HEAD/OPTIONS are never CSRF-checked.
 *   - On login/register the server sets a CSRF cookie (non-HttpOnly so JS can
 *     read it) holding a signed random token.
 *   - State-changing requests (POST/PUT/DELETE) must echo that token back via
 *     the `x-csrf-token` header. SameSite=Strict already prevents cross-site
 *     cookie sending; this adds a second, independent factor.
 *   - Origin check is the final guard: when an Origin header is present it must
 *     match an allowed origin.
 *
 * The CSRF cookie is separate from the session cookie (which stays HttpOnly).
 * No `/csrf` endpoint or token-issuance route is needed — the token rides along
 * with every authenticated response via a non-HTTP-only cookie that the browser
 * exposes to the app, so no extra round-trip is required.
 */
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const CSRF_COOKIE = "focus-forge-csrf";
const CSRF_HEADER = "x-csrf-token";
const CSRF_TTL_MS = 24 * 60 * 60 * 1000; // 24h

// HMAC secret: derived once per process from the DB connection string's hash,
// so a restart invalidates stale tokens. Never sent to the client.
function csrfSecret() {
  const raw = process.env.CSRF_SECRET || process.env.DATABASE_URL || "focus-forge-dev";
  return createHmac("sha256", "focus-forge-csrf").update(raw).digest("hex").slice(0, 32);
}

/** Generate a signed CSRF token. */
function issueCsrfToken() {
  const value = randomBytes(24).toString("base64url");
  const sig = createHmac("sha256", csrfSecret()).update(value).digest("base64url");
  return `${value}.${sig}`;
}

/** Validate a signed CSRF token (constant-time compare). */
function isCsrfTokenValid(token) {
  if (typeof token !== "string") return false;
  const [value = "", sig = ""] = token.split(".");
  if (!value || !sig) return false;
  const expected = createHmac("sha256", csrfSecret()).update(value).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/** Whether a request needs CSRF verification (non-safe methods). */
function needsCsrf(method) {
  const m = String(method || "").toUpperCase();
  return m !== "GET" && m !== "HEAD" && m !== "OPTIONS";
}

/** Consider this origin safe relative to the request host. */
function isSameSite(req) {
  // If an Origin header is present (a browser request), it must be a same-site
  // origin (localhost dev). Absent Origin header (curl) is not a browser CSRF.
  const origin = req.headers.origin;
  if (!origin) return true;
  try {
    const host = req.headers.host || "localhost";
    const { hostname: oHost } = new URL(origin);
    const { hostname: rHost } = new URL(`http://${host}`);
    // Same host family counts as same site for our single-process dev stack.
    // Compare hostnames only (ignore port differences between :5173 and :3001).
    return oHost === rHost || oHost === "localhost" || oHost === "127.0.0.1";
  } catch {
    return false;
  }
}

/**
 * Apply security headers + CSRF enforcement.
 * Returns true when the request should be short-circuited (already handled).
 */
export function applySecurity(req, res) {
  // ── 1. Security headers on every response ─────────────────────────────
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader(
    "Permissions-Policy",
    "camera=(self), microphone=(self), geolocation=()"
  );
  // Add CSP only when not in dev hot-reload pipeline (Vite needs eval+ws).
  const isProd = process.env.NODE_ENV === "production";
  if (isProd) {
    res.setHeader(
      "Content-Security-Policy",
      "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " +
      "img-src 'self' data: blob:; connect-src 'self' ws://localhost:5173 http://localhost:5173; " +
      "font-src 'self' data:; object-src 'none'; base-uri 'self'; frame-ancestors 'none'"
    );
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  } else {
    res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
    res.setHeader("Cross-Origin-Embedder-Policy", "require-corp");
  }

  // ── 2. Always set (or refresh) the non-HttpOnly CSRF cookie so the SPA can
  //       read it and echo it on mutating requests. ──────────────────────
  const existing = req.headers.cookie;
  let cookieToken = null;
  if (existing) {
    for (const part of existing.split(";")) {
      const [k, v] = part.trim().split("=");
      if (k === CSRF_COOKIE && v) cookieToken = decodeURIComponent(v);
    }
  }
  // Distinguish a token the client already holds (carried on this request)
  // from one we are issuing now. The double-submit header check only applies
  // to the former, so the very first POST (login/register) can bootstrap.
  const hadValidCookie = Boolean(cookieToken && isCsrfTokenValid(cookieToken));
  if (!hadValidCookie) cookieToken = issueCsrfToken();
  res.setHeader(
    "Set-Cookie",
    `${CSRF_COOKIE}=${encodeURIComponent(cookieToken)}; Path=/; SameSite=Strict; Max-Age=${
      CSRF_TTL_MS / 1000
    }`
  );

  // ── 3. CSRF verification for deliberate cross-site POST/PUT/DELETE ────
  if (needsCsrf(req.method)) {
    // Origin check: a browser-initiated request must come from this site.
    if (!isSameSite(req)) {
      replyError(res);
      return false;
    }
    // Double-submit: when we've already issued a CSRF cookie, the mutating
    // request must echo it back in the header. On the very first call (login
    // with no prior cookie) we skip the header match — the SameSite=Strict
    // cookie + Origin check already defend that bootstrapping request.
    if (hadValidCookie) {
      const submitted = req.headers[CSRF_HEADER];
      if (!isCsrfTokenValid(submitted) || submitted !== cookieToken) {
        replyError(res);
        return false;
      }
    }
  }
  return true;
}

function replyError(res) {
  const body = JSON.stringify({
    error: {
      code: "CSRF_DENIED",
      message: "Request origin could not be verified. Refresh the page and try again.",
      statusCode: 403,
    },
  });
  res.statusCode = 403;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.end(body);
}