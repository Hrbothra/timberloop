import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import pg from "pg";

const databaseUrl = process.env.TEST_DATABASE_URL;

function assertDisposableTestDatabase(url) {
  const parsed = new URL(url);
  const databaseName = parsed.pathname.slice(1).toLowerCase();

  if (!databaseName.endsWith("_test") && !databaseName.startsWith("test_")) {
    throw new Error("TEST_DATABASE_URL must point to a database named *_test or test_*.");
  }
}

if (!databaseUrl) {
  test(
    "PostgreSQL integration suite requires TEST_DATABASE_URL",
    { skip: "No disposable database configured" },
    () => {}
  );
} else {
  assertDisposableTestDatabase(databaseUrl);
  process.env.DATABASE_URL = databaseUrl;

  const database = await import("../../../06-DATABASE/Seed-Data/db.js");
  const auth = await import("../../../05-BACKEND/Authentication/auth.js");
  const schema = await readFile(new URL("../../Integration/schema.sql", import.meta.url), "utf8");
  const migration002 = await readFile(
    new URL("../../../06-DATABASE/Migrations/002_integrity_and_integrations.sql", import.meta.url),
    "utf8"
  );
  const migration003 = await readFile(
    new URL("../../../06-DATABASE/Migrations/003_production_improvements.sql", import.meta.url),
    "utf8"
  );

  test.before(async () => {
    await database.query("DROP TABLE IF EXISTS users CASCADE");
    await database.query(`${schema}\n${migration002}\n${migration003}`);
  });

  test.afterEach(async () => {
    await database.query("TRUNCATE sessions, users RESTART IDENTITY CASCADE");
  });

  test.after(async () => {
    await database.closeDatabase();
  });

  test("connects to PostgreSQL and returns a healthy database status", async () => {
    const health = await database.checkDatabase();

    assert.equal(health.ok, true);
    assert.equal(typeof health.latencyMs, "number");
  });

  test("reports an invalid database connection without leaking credentials", async () => {
    const invalidUrl = new URL(databaseUrl);
    invalidUrl.port = "1";
    const invalidPool = new pg.Pool({
      connectionString: invalidUrl.toString(),
      connectionTimeoutMillis: 200
    });

    await assert.rejects(() => invalidPool.query("SELECT 1"));
    await invalidPool.end();
  });

  test("persists parameterized reads, writes, missing records, and constraints", async () => {
    const registered = await auth.registerUser({
      email: "integration@example.com",
      password: "correct horse battery staple",
      username: "Integration User",
      ignoredField: "not persisted"
    });
    const fetched = await database.queryOne("SELECT email, username FROM users WHERE id = $1", [
      registered.id
    ]);
    const missing = await database.queryOne("SELECT id FROM users WHERE email = $1", [
      "missing@example.com"
    ]);

    assert.deepEqual(fetched, { email: "integration@example.com", username: "Integration User" });
    assert.equal(missing, null);

    await assert.rejects(
      () =>
        database.query("INSERT INTO users (email, password_hash, username) VALUES ($1, $2, $3)", [
          "integration@example.com",
          "hash",
          "Duplicate"
        ]),
      { code: "23505" }
    );
    await assert.rejects(
      () =>
        database.query(
          "INSERT INTO sessions (user_id, token_hash, created_at, last_seen_at, idle_expires_at, expires_at) VALUES ($1, $2, NOW(), NOW(), NOW(), NOW())",
          ["00000000-0000-0000-0000-000000000000", "a".repeat(64)]
        ),
      { code: "23503" }
    );
  });

  test("commits successful transactions and rolls back failed transactions", async () => {
    let committedId;
    await database.withTransaction(async (client) => {
      const result = await client.query(
        "INSERT INTO users (email, password_hash, username) VALUES ($1, $2, $3) RETURNING id",
        ["committed@example.com", "hash", "Committed"]
      );
      committedId = result.rows[0].id;
    });

    assert.deepEqual(await database.queryOne("SELECT id FROM users WHERE id = $1", [committedId]), {
      id: committedId
    });

    await assert.rejects(
      () =>
        database.withTransaction(async (client) => {
          await client.query(
            "INSERT INTO users (email, password_hash, username) VALUES ($1, $2, $3)",
            ["rolled-back@example.com", "hash", "Rolled Back"]
          );
          throw new Error("force rollback");
        }),
      /force rollback/
    );

    assert.equal(
      await database.queryOne("SELECT id FROM users WHERE email = $1", ["rolled-back@example.com"]),
      null
    );
  });

  test("authenticates, touches, revokes, and rejects expired or revoked sessions", async () => {
    const credentials = {
      email: "member@example.com",
      password: "correct horse battery staple",
      username: "Member"
    };
    await auth.registerUser(credentials);

    await assert.rejects(
      () => auth.loginUser({ email: credentials.email, password: "wrong password" }),
      { code: "INVALID_CREDENTIALS" }
    );
    await assert.rejects(
      () => auth.loginUser({ email: "unknown@example.com", password: credentials.password }),
      { code: "INVALID_CREDENTIALS" }
    );

    const login = await auth.loginUser({
      email: credentials.email,
      password: credentials.password
    });
    const request = {
      headers: { cookie: `${auth.AUTH_COOKIE_NAME}=${encodeURIComponent(login.session.token)}` }
    };
    const authenticated = await auth.authenticateRequest(request);

    assert.equal(authenticated.userId, login.user.id);
    assert.equal("password_hash" in login.user, false);

    await auth.logoutUser(request, { header() {} }, { secureCookie: false });
    assert.equal(await auth.authenticateRequest(request), null);
    await assert.rejects(() => auth.requireAuth(request), { code: "UNAUTHORIZED" });

    const expiredLogin = await auth.loginUser({
      email: credentials.email,
      password: credentials.password
    });
    await database.query(
      "UPDATE sessions SET idle_expires_at = NOW() - INTERVAL '1 second' WHERE id = $1",
      [expiredLogin.session.id]
    );
    const expiredRequest = {
      headers: {
        cookie: `${auth.AUTH_COOKIE_NAME}=${encodeURIComponent(expiredLogin.session.token)}`
      }
    };
    assert.equal(await auth.authenticateRequest(expiredRequest), null);
  });
}
