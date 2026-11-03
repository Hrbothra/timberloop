import assert from "node:assert/strict";
import test from "node:test";

process.env.DATABASE_URL ??=
  "postgres://focus_forge_test:focus_forge_test@localhost:5432/focus_forge_test";

const { pool } = await import("../../../06-DATABASE/Seed-Data/db.js");
const auth = await import("../../../05-BACKEND/Authentication/auth.js");

function withMockedQuery(handler, callback) {
  const originalQuery = pool.query;
  pool.query = handler;

  return Promise.resolve(callback()).finally(() => {
    pool.query = originalQuery;
  });
}

test("authentication validation normalizes accepted identity data and rejects invalid input", () => {
  assert.equal(auth.normalizeEmail("  USER@Example.COM "), "user@example.com");
  assert.equal(auth.normalizeUsername("  Focus-User  "), "Focus-User");
  assert.equal(auth.validatePassword("secure password"), true);

  assert.throws(() => auth.normalizeEmail("missing-at-sign"), { code: "INVALID_EMAIL" });
  assert.throws(() => auth.normalizeUsername("x"), { code: "INVALID_USERNAME" });
  assert.throws(() => auth.validatePassword("short"), { code: "PASSWORD_TOO_SHORT" });
  assert.throws(() => auth.validatePassword(" ".repeat(12)), { code: "INVALID_PASSWORD" });
});

test("password hashes verify only the original valid password", async () => {
  const passwordHash = await auth.hashPassword("correct horse battery staple");

  assert.match(passwordHash, /^\$argon2id\$/);
  assert.equal(await auth.verifyPassword("correct horse battery staple", passwordHash), true);
  assert.equal(await auth.verifyPassword("incorrect password", passwordHash), false);
  assert.equal(await auth.verifyPassword("correct horse battery staple", "not-a-hash"), false);
});

test("session tokens are opaque, hashed before persistence, and never exposed by sanitized users", async () => {
  let inserted;

  await withMockedQuery(
    async (text, values) => {
      inserted = { text, values };
      return { rows: [{ id: "session-1" }], rowCount: 1, command: "INSERT" };
    },
    async () => {
      const session = await auth.createSession("user-1");

      assert.match(session.token, /^[A-Za-z0-9_-]{43}$/);
      assert.equal(inserted.values[0], "user-1");
      assert.equal(inserted.values[1], auth.hashSessionToken(session.token));
      assert.notEqual(inserted.values[1], session.token);
      assert.equal(inserted.text.includes("token_hash"), true);
    }
  );

  assert.deepEqual(
    auth.sanitizeUser({
      id: "user-1",
      email: "user@example.com",
      username: "Focus User",
      password_hash: "must-not-leak",
      created_at: "2026-01-01T00:00:00.000Z",
      updated_at: "2026-01-01T00:00:00.000Z"
    }),
    {
      id: "user-1",
      email: "user@example.com",
      username: "Focus User",
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z"
    }
  );
});

test("authentication cookies use host-safe, HttpOnly, strict same-site settings", () => {
  const headers = [];
  const reply = { header: (name, value) => headers.push([name, value]) };

  auth.setSessionCookie(reply, "raw-token");
  auth.clearSessionCookie(reply);

  assert.match(headers[0][1], /^__Host-focus-forge-session=raw-token; Path=\//);
  assert.match(headers[0][1], /HttpOnly/);
  assert.match(headers[0][1], /SameSite=Strict/);
  assert.match(headers[0][1], /Secure/);
  assert.match(headers[1][1], /Max-Age=0/);
  assert.equal(
    auth.getSessionTokenFromRequest({
      headers: { cookie: "theme=dark; __Host-focus-forge-session=encoded%20token" }
    }),
    "encoded token"
  );
});

test("authentication accepts only valid sessions and revokes the matching token on logout", async () => {
  const calls = [];
  const token = "session-token";

  await withMockedQuery(
    async (text, values) => {
      calls.push({ text, values });
      if (text.includes("SELECT") && text.includes("FROM sessions")) {
        return {
          rows: [{ id: "session-1", user_id: "user-1", expires_at: "2099-01-01T00:00:00.000Z" }],
          rowCount: 1,
          command: "SELECT"
        };
      }
      return { rows: [], rowCount: 1, command: "UPDATE" };
    },
    async () => {
      const request = { headers: { cookie: `__Host-focus-forge-session=${token}` } };
      const authentication = await auth.authenticateRequest(request);
      const reply = { header() {} };
      const logout = await auth.logoutUser(request, reply, { secureCookie: false });

      assert.equal(authentication.userId, "user-1");
      assert.deepEqual(logout, { success: true });
    }
  );

  assert.equal(
    calls.some(
      (call) => call.text.includes("UPDATE sessions") && call.text.includes("last_seen_at")
    ),
    true
  );
  assert.equal(
    calls.some((call) => call.text.includes("UPDATE sessions") && call.text.includes("revoked_at")),
    true
  );
  assert.equal(
    calls.every((call) => !call.values?.includes(token)),
    true
  );
});

test("protected operations reject requests without an active session", async () => {
  await assert.rejects(() => auth.requireAuth({ headers: {} }), { code: "UNAUTHORIZED" });
});
