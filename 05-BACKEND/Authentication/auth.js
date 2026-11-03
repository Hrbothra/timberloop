/**
 * Focus Forge — Authentication
 *
 * Responsibilities:
 * - Registration
 * - Login
 * - Logout
 * - Request authentication
 * - Password hashing and verification
 * - Password changes
 * - Session creation and revocation
 * - Secure authentication cookies
 * - Session renewal
 *
 * Security model:
 * - Passwords are hashed with Argon2id.
 * - Raw session tokens are never stored in PostgreSQL.
 * - Only SHA-256 session-token hashes are persisted.
 * - Authentication state lives server-side.
 * - Authentication tokens are stored in HttpOnly cookies.
 * - Authentication cookies are separate from analytics/consent cookies.
 */

import crypto from "node:crypto";
import argon2 from "argon2";

import { authDb } from "../../06-DATABASE/Seed-Data/db.js";

/* -------------------------------------------------------------------------- */
/* Authentication Configuration                                               */
/* -------------------------------------------------------------------------- */

export const AUTH_COOKIE_NAME = "__Host-focus-forge-session";
export const DEV_AUTH_COOKIE_NAME = "focus-forge-session";

const PASSWORD_MIN_LENGTH = 8;
const PASSWORD_MAX_LENGTH = 128;

const USERNAME_MIN_LENGTH = 1;
const USERNAME_MAX_LENGTH = 40;

const SESSION_IDLE_TIMEOUT_MS = 7 * 24 * 60 * 60 * 1000;

const SESSION_ABSOLUTE_TIMEOUT_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Argon2id baseline.
 *
 * These parameters are intentionally centralized so they can be
 * tuned later without changing authentication logic.
 */
const ARGON2_OPTIONS = {
  type: argon2.argon2id,
  memoryCost: 64 * 1024,
  timeCost: 3,
  parallelism: 2
};

/* -------------------------------------------------------------------------- */
/* Error Handling                                                             */
/* -------------------------------------------------------------------------- */

/**
 * Create a structured authentication error.
 *
 * Routes can use error.code and error.statusCode without needing
 * to understand the internals of this module.
 */
export function createAuthError(code, message, statusCode = 400) {
  const error = new Error(message);

  error.code = code;
  error.statusCode = statusCode;

  return error;
}

/* -------------------------------------------------------------------------- */
/* Email                                                                      */
/* -------------------------------------------------------------------------- */

/**
 * Normalize email addresses before they reach the database.
 *
 * Email uniqueness should ultimately also be enforced by PostgreSQL.
 */
export function normalizeEmail(email) {
  if (typeof email !== "string") {
    throw createAuthError("INVALID_EMAIL", "A valid email address is required.", 400);
  }

  const normalized = email.trim().toLowerCase();

  if (!normalized) {
    throw createAuthError("INVALID_EMAIL", "A valid email address is required.", 400);
  }

  /**
   * This is intentionally a basic application-level check.
   * PostgreSQL remains responsible for uniqueness.
   */
  if (
    normalized.length > 254 ||
    !normalized.includes("@") ||
    normalized.startsWith("@") ||
    normalized.endsWith("@")
  ) {
    throw createAuthError("INVALID_EMAIL", "A valid email address is required.", 400);
  }

  return normalized;
}

/* -------------------------------------------------------------------------- */
/* Username                                                                   */
/* -------------------------------------------------------------------------- */

/**
 * Normalize and validate a Focus Forge username.
 *
 * Keep the username rules intentionally simple for now.
 */
export function normalizeUsername(username) {
  if (typeof username !== "string") {
    throw createAuthError("INVALID_USERNAME", "Username must be a string.", 400);
  }

  const normalized = username.trim();

  if (normalized.length < USERNAME_MIN_LENGTH || normalized.length > USERNAME_MAX_LENGTH) {
    throw createAuthError(
      "INVALID_USERNAME",
      `Username must be between ${USERNAME_MIN_LENGTH} and ${USERNAME_MAX_LENGTH} characters.`,
      400
    );
  }

  /**
   * Allow letters, numbers, spaces, underscores and hyphens.
   *
   * This is a product decision rather than a security boundary.
   */
  if (!/^[\p{L}\p{N} _.@'-]+$/u.test(normalized)) {
    throw createAuthError("INVALID_USERNAME", "Username contains unsupported characters.", 400);
  }

  return normalized;
}

/* -------------------------------------------------------------------------- */
/* Passwords                                                                  */
/* -------------------------------------------------------------------------- */

export function validatePassword(password) {
  if (typeof password !== "string") {
    throw createAuthError("INVALID_PASSWORD", "Password must be a string.", 400);
  }

  if (password.length < PASSWORD_MIN_LENGTH) {
    throw createAuthError(
      "PASSWORD_TOO_SHORT",
      `Password must be at least ${PASSWORD_MIN_LENGTH} characters long.`,
      400
    );
  }

  if (password.length > PASSWORD_MAX_LENGTH) {
    throw createAuthError(
      "PASSWORD_TOO_LONG",
      `Password must not exceed ${PASSWORD_MAX_LENGTH} characters.`,
      400
    );
  }

  if (password.trim().length === 0) {
    throw createAuthError("INVALID_PASSWORD", "Password cannot contain only whitespace.", 400);
  }

  return true;
}

export async function hashPassword(password) {
  validatePassword(password);

  return argon2.hash(password, ARGON2_OPTIONS);
}

export async function verifyPassword(password, passwordHash) {
  if (typeof password !== "string" || typeof passwordHash !== "string") {
    return false;
  }

  try {
    return await argon2.verify(passwordHash, password);
  } catch {
    return false;
  }
}

/* -------------------------------------------------------------------------- */
/* Session Tokens                                                             */
/* -------------------------------------------------------------------------- */

/**
 * Generate a 256-bit cryptographically secure token.
 */
export function generateSessionToken() {
  return crypto.randomBytes(32).toString("base64url");
}

/**
 * Hash the raw token before storing or querying it.
 */
export function hashSessionToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

/* -------------------------------------------------------------------------- */
/* Session Creation                                                           */
/* -------------------------------------------------------------------------- */

/**
 * Create a server-side authentication session.
 *
 * PostgreSQL receives only tokenHash.
 * The raw token is returned only to the caller so it can be
 * placed inside the browser's HttpOnly cookie.
 */
export async function createSession(userId) {
  if (!userId) {
    throw createAuthError("INVALID_USER_ID", "A valid user ID is required.", 400);
  }

  const now = new Date();

  const idleExpiresAt = new Date(now.getTime() + SESSION_IDLE_TIMEOUT_MS);

  const expiresAt = new Date(now.getTime() + SESSION_ABSOLUTE_TIMEOUT_MS);

  const token = generateSessionToken();
  const tokenHash = hashSessionToken(token);

  const session = await authDb.createSession({
    userId,
    tokenHash,
    createdAt: now,
    lastSeenAt: now,
    idleExpiresAt,
    expiresAt
  });

  return {
    id: session.id,
    userId,
    token,
    createdAt: now,
    idleExpiresAt,
    expiresAt
  };
}

/* -------------------------------------------------------------------------- */
/* Cookie Handling                                                            */
/* -------------------------------------------------------------------------- */

/**
 * Extract one cookie from the request.
 *
 * We intentionally parse the authentication cookie ourselves rather
 * than trusting arbitrary frontend state.
 */
export function getSessionTokenFromRequest(request) {
  const cookieHeader = request?.headers?.cookie;

  if (!cookieHeader) {
    return null;
  }

  const cookies = cookieHeader.split(";");

  for (const cookie of cookies) {
    const separatorIndex = cookie.indexOf("=");

    if (separatorIndex === -1) {
      continue;
    }

    const name = cookie.slice(0, separatorIndex).trim();

    if (name !== AUTH_COOKIE_NAME && name !== DEV_AUTH_COOKIE_NAME) {
      continue;
    }

    const value = cookie.slice(separatorIndex + 1).trim();

    try {
      return decodeURIComponent(value);
    } catch {
      return null;
    }
  }

  return null;
}

/**
 * Set the authentication cookie.
 *
 * The __Host- prefix requires:
 * - Secure
 * - Path=/
 * - No Domain
 */
export function setSessionCookie(reply, token, options = {}) {
  if (!reply || typeof reply.header !== "function") {
    throw new Error("A valid Fastify reply object is required.");
  }

  const secureCookie = options.secureCookie ?? true;
  const cookieName = secureCookie ? AUTH_COOKIE_NAME : DEV_AUTH_COOKIE_NAME;

  const maxAge = Math.floor(SESSION_ABSOLUTE_TIMEOUT_MS / 1000);

  const cookie = [
    `${cookieName}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    `Max-Age=${maxAge}`
  ];

  if (secureCookie) {
    cookie.push("Secure");
  }

  reply.header("Set-Cookie", cookie.join("; "));

  return reply;
}

/**
 * Expire the authentication cookie.
 */
export function clearSessionCookie(reply, options = {}) {
  if (!reply || typeof reply.header !== "function") {
    throw new Error("A valid Fastify reply object is required.");
  }

  const secureCookie = options.secureCookie ?? true;
  const cookieName = secureCookie ? AUTH_COOKIE_NAME : DEV_AUTH_COOKIE_NAME;

  const cookie = [`${cookieName}=`, "Path=/", "HttpOnly", "SameSite=Strict", "Max-Age=0"];

  if (secureCookie) {
    cookie.push("Secure");
  }

  reply.header("Set-Cookie", cookie.join("; "));

  return reply;
}

/* -------------------------------------------------------------------------- */
/* Registration                                                               */
/* -------------------------------------------------------------------------- */

/**
 * Register a new Focus Forge account.
 *
 * This function intentionally does not create a cookie itself.
 * The route/controller can decide when the response should establish
 * an authenticated session.
 */
export async function registerUser({ email, password, username }) {
  const normalizedEmail = normalizeEmail(email);

  const normalizedUsername = normalizeUsername(username);

  validatePassword(password);

  const existingUser = await authDb.findUserByEmail(normalizedEmail);

  if (existingUser) {
    throw createAuthError(
      "EMAIL_ALREADY_EXISTS",
      "An account with this email already exists.",
      409
    );
  }

  const passwordHash = await hashPassword(password);

  try {
    return await authDb.createUser({
      email: normalizedEmail,
      passwordHash,
      username: normalizedUsername
    });
  } catch (error) {
    /**
     * PostgreSQL remains the final uniqueness boundary.
     * This protects against two registrations racing each other.
     */
    if (error.code === "23505") {
      throw createAuthError(
        "EMAIL_ALREADY_EXISTS",
        "An account with this email already exists.",
        409
      );
    }

    throw error;
  }
}

/* -------------------------------------------------------------------------- */
/* Login                                                                      */
/* -------------------------------------------------------------------------- */

/**
 * Authenticate credentials and create a new session.
 *
 * The error returned for a nonexistent account and an incorrect
 * password is intentionally identical.
 */
export async function loginUser({ email, password }) {
  const normalizedEmail = normalizeEmail(email);

  if (typeof password !== "string") {
    throw createAuthError("INVALID_CREDENTIALS", "Invalid email or password.", 401);
  }

  const user = await authDb.findUserByEmail(normalizedEmail);

  /**
   * Do not reveal whether the email exists.
   */
  if (!user) {
    throw createAuthError("INVALID_CREDENTIALS", "Invalid email or password.", 401);
  }

  const passwordValid = await verifyPassword(password, user.password_hash);

  if (!passwordValid) {
    throw createAuthError("INVALID_CREDENTIALS", "Invalid email or password.", 401);
  }

  const session = await createSession(user.id);

  return {
    user: sanitizeUser(user),
    session
  };
}

/* -------------------------------------------------------------------------- */
/* Authentication                                                             */
/* -------------------------------------------------------------------------- */

/**
 * Authenticate a Fastify request.
 *
 * Returns null rather than throwing for unauthenticated requests.
 * This is useful for optional authentication.
 */
export async function authenticateRequest(request) {
  const token = getSessionTokenFromRequest(request);

  if (!token) {
    return null;
  }

  const tokenHash = hashSessionToken(token);

  const session = await authDb.findValidSessionByTokenHash(tokenHash);

  if (!session) {
    return null;
  }

  /**
   * Extend the idle window while keeping the original
   * absolute expiry unchanged.
   */
  await authDb.touchSession(session.id);

  return {
    userId: session.user_id,
    session
  };
}

/**
 * Authentication guard for protected routes.
 */
export async function requireAuth(request) {
  const authentication = await authenticateRequest(request);

  if (!authentication) {
    throw createAuthError("UNAUTHORIZED", "Authentication is required.", 401);
  }

  return authentication;
}

/* -------------------------------------------------------------------------- */
/* Current User                                                               */
/* -------------------------------------------------------------------------- */

export async function getCurrentUser(request) {
  const authentication = await requireAuth(request);

  const user = await authDb.findUserById(authentication.userId);

  if (!user) {
    throw createAuthError("USER_NOT_FOUND", "Authenticated user no longer exists.", 401);
  }

  return sanitizeUser(user);
}

/**
 * Never send password_hash to the frontend.
 */
export function sanitizeUser(user) {
  if (!user) {
    return null;
  }

  return {
    id: user.id,
    email: user.email,
    username: user.username,
    createdAt: user.created_at,
    updatedAt: user.updated_at
  };
}

/* -------------------------------------------------------------------------- */
/* Password Change                                                            */
/* -------------------------------------------------------------------------- */

/**
 * Change the authenticated user's password.
 *
 * Existing sessions are revoked after a successful password change.
 * The caller can then create a fresh session.
 */
export async function changePassword({ userId, currentPassword, newPassword }) {
  if (!userId) {
    throw createAuthError("UNAUTHORIZED", "Authentication is required.", 401);
  }

  validatePassword(newPassword);

  const user = await authDb.findUserById(userId);

  if (!user) {
    throw createAuthError("USER_NOT_FOUND", "User account could not be found.", 404);
  }

  const currentPasswordValid = await verifyPassword(currentPassword, user.password_hash);

  if (!currentPasswordValid) {
    throw createAuthError("INVALID_CURRENT_PASSWORD", "Current password is incorrect.", 401);
  }

  const newPasswordHash = await hashPassword(newPassword);

  await authDb.updatePassword(userId, newPasswordHash);

  /**
   * Password changes invalidate existing sessions.
   * This prevents a previously stolen session from remaining
   * authenticated indefinitely.
   */
  await authDb.revokeAllUserSessions(userId);

  return {
    success: true
  };
}

/* -------------------------------------------------------------------------- */
/* Logout                                                                     */
/* -------------------------------------------------------------------------- */

export async function logoutUser(request, reply, options = {}) {
  const token = getSessionTokenFromRequest(request);

  if (token) {
    const tokenHash = hashSessionToken(token);

    await authDb.revokeSessionByTokenHash(tokenHash);
  }

  clearSessionCookie(reply, {
    secureCookie: options.secureCookie ?? true
  });

  return {
    success: true
  };
}

/**
 * Revoke every active session belonging to a user.
 *
 * Useful for:
 * - "Log out everywhere"
 * - security recovery
 * - password changes
 */
export async function logoutEverywhere(userId) {
  if (!userId) {
    throw createAuthError("INVALID_USER_ID", "A valid user ID is required.", 400);
  }

  await authDb.revokeAllUserSessions(userId);

  return {
    success: true
  };
}

/* -------------------------------------------------------------------------- */
/* Public Configuration                                                       */
/* -------------------------------------------------------------------------- */

export const AUTH_CONFIG = Object.freeze({
  cookieName: AUTH_COOKIE_NAME,

  passwordMinLength: PASSWORD_MIN_LENGTH,

  passwordMaxLength: PASSWORD_MAX_LENGTH,

  usernameMinLength: USERNAME_MIN_LENGTH,

  usernameMaxLength: USERNAME_MAX_LENGTH,

  sessionIdleTimeoutMs: SESSION_IDLE_TIMEOUT_MS,

  sessionAbsoluteTimeoutMs: SESSION_ABSOLUTE_TIMEOUT_MS
});
