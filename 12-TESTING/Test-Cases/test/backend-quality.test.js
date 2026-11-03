import assert from "node:assert/strict";
import test from "node:test";

process.env.DATABASE_URL ??=
  "postgres://focus_forge_test:focus_forge_test@localhost:5432/focus_forge_test";

const database = await import("../../../06-DATABASE/Seed-Data/db.js");
const auth = await import("../../../05-BACKEND/Authentication/auth.js");
const { Router, createServer, getAllowedCorsOrigin } =
  await import("../../../05-BACKEND/API/server.js");
const { endFocusSession, createFocusSession } =
  await import("../../../05-BACKEND/Business-Logic/domain/focus.js");
const { createTree, advanceTreeStage } =
  await import("../../../05-BACKEND/Business-Logic/domain/trees.js");
const { economyService } = await import("../../../05-BACKEND/Services/economyService.js");
const { offlineSyncService } = await import("../../../05-BACKEND/Services/offlineSyncService.js");
const { integrityService } = await import("../../../05-BACKEND/Services/integrityService.js");
const { monkModeService } = await import("../../../05-BACKEND/Services/monkModeService.js");
const { sessionQueries } = await import("../../../06-DATABASE/Queries/sessionQueries.js");
const { syncQueries } = await import("../../../06-DATABASE/Queries/syncQueries.js");
const { assertTimezone } = await import("../../../05-BACKEND/Validation/validators.js");
const { validateOfflineSessionPayload } =
  await import("../../../05-BACKEND/Business-Logic/domain/offlineSync.js");

const at = (seconds) =>
  new Date(Date.parse("2026-01-01T00:00:00.000Z") + seconds * 1000).toISOString();

function withFakeConnection(queryHandler, callback) {
  const originalConnect = database.pool.connect;
  const statements = [];
  const client = {
    async query(text, values) {
      statements.push({ text, values });
      return queryHandler(text, values) ?? { rows: [], rowCount: 0, command: "SELECT" };
    },
    release() {}
  };
  database.pool.connect = async () => client;
  return Promise.resolve(callback(statements)).finally(() => {
    database.pool.connect = originalConnect;
  });
}

test("ending a paused session records paused elapsed time without adding focus time", () => {
  const session = createFocusSession({
    id: "session-1",
    userId: "user-1",
    taskId: "task-1",
    startedAt: at(0)
  });
  const paused = {
    ...session,
    status: "paused",
    pausedAt: at(60),
    lastActiveAt: at(60),
    pauseCount: 1,
    activeFocusSeconds: 60
  };
  const ended = endFocusSession(paused, at(90), "user_ended");

  assert.equal(ended.status, "failed");
  assert.equal(ended.activeFocusSeconds, 60);
  assert.equal(ended.pausedSeconds, 30);
  assert.equal(ended.rewardEligible, false);
});

test("new persisted trees start as saplings and advance one stage at a time", () => {
  const tree = createTree({
    id: "tree-1",
    userId: "user-1",
    focusSessionId: "session-1",
    plantedAt: at(1)
  });

  assert.equal(tree.stage, "sapling");
  const next = advanceTreeStage(tree);
  assert.equal(next.fromStage, "sapling");
  assert.equal(next.toStage, "bush");
});

test("CORS only reflects explicitly allowed origins", () => {
  const original = process.env.CORS_ORIGINS;
  delete process.env.CORS_ORIGINS;
  try {
    assert.equal(
      getAllowedCorsOrigin("http://localhost:5173", "development"),
      "http://localhost:5173"
    );
    assert.equal(getAllowedCorsOrigin("https://attacker.example", "development"), null);
    assert.equal(getAllowedCorsOrigin("http://localhost:5173", "production"), null);
  } finally {
    if (original === undefined) delete process.env.CORS_ORIGINS;
    else process.env.CORS_ORIGINS = original;
  }
});

test("router treats route punctuation literally and decodes parameters safely", () => {
  const router = new Router();
  router.get("/api/health", () => {});
  router.get("/api/items/:id", () => {});

  assert.equal(router.find("GET", "/api/health.extra"), null);
  assert.equal(router.find("GET", "/api/items/tree%2D1").params.id, "tree-1");
  assert.throws(() => router.find("GET", "/api/items/%E0%A4%A"), { code: "INVALID_PATH" });
});

test("server exposes liveness, readiness, and integrity route boundaries", () => {
  const { router } = createServer();
  assert.equal(router.find("GET", "/api/live")?.handler instanceof Function, true);
  assert.equal(router.find("GET", "/api/ready")?.handler instanceof Function, true);
  assert.equal(router.find("POST", "/api/integrity/events")?.handler instanceof Function, true);
  assert.equal(router.find("GET", "/api/monk-mode/config")?.handler instanceof Function, true);
  assert.equal(router.find("GET", "/api/account")?.handler instanceof Function, true);
  assert.equal(router.find("POST", "/api/chat/conversation")?.handler instanceof Function, true);
});

test("Monk Mode configuration normalizes domains and stays account-scoped", async () => {
  await withFakeConnection(
    (text, values) => {
      if (text.includes("INSERT INTO monk_mode_configs")) {
        return {
          rows: [
            {
              enabled: values[1],
              blocked_domains: values[2],
              focus_session_id: values[3],
              updated_at: at(1)
            }
          ],
          rowCount: 1
        };
      }
      return { rows: [], rowCount: 0 };
    },
    async () => {
      const config = await monkModeService.updateConfig("user-1", {
        enabled: true,
        blockedDomains: ["Example.com", "*.example.com"]
      });
      assert.deepEqual(config.blockedDomains, ["example.com"]);
      assert.equal(config.enabled, true);
    }
  );
  await assert.rejects(
    () => monkModeService.updateConfig("user-1", { blockedDomains: ["not a domain"] }),
    { code: "VALIDATION_ERROR", statusCode: 400 }
  );
});

test("development authentication cookies do not misuse the __Host- prefix", () => {
  const headers = [];
  auth.setSessionCookie({ header: (name, value) => headers.push([name, value]) }, "token", {
    secureCookie: false
  });
  assert.match(headers[0][1], /^focus-forge-session=token;/);
  assert.equal(headers[0][1].includes("Secure"), false);
});

test("shop idempotency keys cannot be replayed across accounts", async () => {
  await withFakeConnection(
    (text) => {
      if (text.includes("FROM purchases")) {
        return { rows: [{ user_id: "another-user", id: "purchase-1" }], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    },
    async () => {
      await assert.rejects(
        () =>
          economyService.purchaseSpecies({
            userId: "user-1",
            speciesId: "cherry",
            idempotencyKey: "same-key"
          }),
        { code: "IDEMPOTENCY_KEY_CONFLICT", statusCode: 409 }
      );
    }
  );
});

test("offline sync idempotency keys cannot reveal another account's response", async () => {
  const payload = {
    idempotencyKey: "offline-key",
    clientSessionId: "client-session-1",
    taskId: "task-1",
    startedAt: at(0),
    endedAt: at(600),
    activeFocusSeconds: 600,
    requestedFocusSeconds: 600
  };

  await withFakeConnection(
    (text) => {
      if (text.includes("FROM offline_sync_logs")) {
        return {
          rows: [{ user_id: "another-user", response_payload: { secret: "private" } }],
          rowCount: 1
        };
      }
      return { rows: [], rowCount: 0 };
    },
    async () => {
      await assert.rejects(
        () => offlineSyncService.syncOfflineSession({ userId: "user-1", payload }),
        { code: "IDEMPOTENCY_KEY_CONFLICT", statusCode: 409 }
      );
    }
  );
});

test("idempotency and ownership query paths use database locks and scoped values", async () => {
  const calls = [];
  const client = {
    async query(text, values) {
      calls.push({ text, values });
      return { rows: [], rowCount: 0 };
    }
  };

  await syncQueries.lockIdempotencyKey(client, "key-1");
  await sessionQueries.findById(client, "session-1", "user-1");
  await sessionQueries.findByIdAnyUser(client, "session-1");

  assert.match(calls[0].text, /pg_advisory_xact_lock/);
  assert.deepEqual(calls[1].values, ["session-1", "user-1"]);
  assert.deepEqual(calls[2].values, ["session-1"]);
});

test("task timezone validation rejects invalid IANA zones", () => {
  assert.equal(assertTimezone("America/New_York"), "America/New_York");
  assert.throws(() => assertTimezone("Not/ATimezone"), { code: "VALIDATION_ERROR" });
});

test("offline sync rejects malformed requested durations and species values", () => {
  const payload = {
    idempotencyKey: "offline-key",
    clientSessionId: "client-session-1",
    taskId: "task-1",
    startedAt: at(0),
    endedAt: at(600),
    activeFocusSeconds: 600,
    requestedFocusSeconds: "not-a-number"
  };
  assert.throws(() => validateOfflineSessionPayload(payload, new Date(at(600))), {
    code: "INVALID_REQUESTED_SECONDS"
  });
  assert.throws(
    () =>
      validateOfflineSessionPayload(
        { ...payload, requestedFocusSeconds: 600, speciesId: { toString: () => "oak" } },
        new Date(at(600))
      ),
    { code: "INVALID_SPECIES_ID" }
  );
});

test("integrity events are session-scoped, transactional, and privacy-filtered", async () => {
  const startedAt = at(0);
  const endedAt = at(600);
  let inserted;
  await withFakeConnection(
    (text, values) => {
      if (text.includes("FROM focus_sessions")) {
        return {
          rows: [
            {
              id: values[0],
              user_id: values[1],
              started_at: startedAt,
              ended_at: endedAt
            }
          ],
          rowCount: 1
        };
      }
      if (text.includes("INSERT INTO focus_integrity_events")) {
        inserted = values;
        return { rows: [{ id: "event-1" }], rowCount: 1 };
      }
      return { rows: [], rowCount: 0 };
    },
    async () => {
      const result = await integrityService.recordIntegrityEvents({
        userId: "user-1",
        sessionId: "session-1",
        events: [
          {
            eventType: "integrity_warning",
            occurredAt: at(120),
            confidence: 0.8,
            metadata: { note: "ok", image: "data:image/png;base64,secret" }
          }
        ]
      });
      assert.equal(result.recordedCount, 1);
      const metadata = JSON.parse(inserted[6]);
      assert.equal(metadata.image, undefined);
      assert.equal(metadata.note, "ok");
    }
  );
});
