import assert from "node:assert/strict";
import test from "node:test";

process.env.DATABASE_URL ??=
  "postgres://focus_forge_test:focus_forge_test@localhost:5432/focus_forge_test";

const database = await import("../../../06-DATABASE/Seed-Data/db.js");

function withMockedPool(overrides, callback) {
  const original = {};
  for (const [key, value] of Object.entries(overrides)) {
    original[key] = database.pool[key];
    database.pool[key] = value;
  }

  return Promise.resolve(callback()).finally(() => {
    for (const [key, value] of Object.entries(original)) {
      database.pool[key] = value;
    }
  });
}

test("database helpers validate query inputs before reaching the driver", async () => {
  await assert.rejects(() => database.query(""), /non-empty string/);
  await assert.rejects(() => database.query("SELECT 1", "not-an-array"), /must be an array/);
});

test("database query helpers preserve parameterized values and normalize results", async () => {
  const calls = [];

  await withMockedPool(
    {
      query: async (text, values) => {
        calls.push({ text, values });
        return { rows: [{ id: "row-1" }], rowCount: 1, command: "UPDATE" };
      }
    },
    async () => {
      assert.deepEqual(await database.queryOne("SELECT * FROM users WHERE id = $1", ["user-1"]), {
        id: "row-1"
      });
      assert.deepEqual(await database.queryMany("SELECT * FROM users"), [{ id: "row-1" }]);
      assert.deepEqual(await database.execute("UPDATE users SET username = $1", ["Focus"]), {
        rowCount: 1,
        command: "UPDATE"
      });
    }
  );

  assert.deepEqual(calls[0].values, ["user-1"]);
});

test("database health checks return a safe failed result when the driver rejects", async () => {
  await withMockedPool(
    {
      query: async () => {
        const error = new Error("connection refused");
        error.code = "ECONNREFUSED";
        throw error;
      }
    },
    async () => {
      const health = await database.checkDatabase();

      assert.equal(health.ok, false);
      assert.equal(health.error.code, "ECONNREFUSED");
      assert.equal(health.error.message, "connection refused");
    }
  );
});

test("transactions commit successful work and roll back failures before releasing the client", async () => {
  const statements = [];
  let released = 0;
  const client = {
    query: async (statement) => statements.push(statement),
    release: () => {
      released += 1;
    }
  };

  await withMockedPool({ connect: async () => client }, async () => {
    const result = await database.withTransaction(async (transactionClient) => {
      assert.equal(transactionClient, client);
      return "committed";
    });
    assert.equal(result, "committed");
  });

  assert.equal(statements[0], "BEGIN");
  assert.equal(statements.at(-1), "COMMIT");
  assert.equal(released, 1);

  statements.length = 0;
  released = 0;
  await withMockedPool({ connect: async () => client }, async () => {
    await assert.rejects(
      () =>
        database.withTransaction(async () => {
          throw new Error("write failed");
        }),
      /write failed/
    );
  });

  assert.equal(statements.at(-1), "ROLLBACK");
  assert.equal(released, 1);
});
