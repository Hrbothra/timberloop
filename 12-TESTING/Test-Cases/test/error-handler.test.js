import assert from "node:assert/strict";
import test from "node:test";

const { handleError } = await import("../../../05-BACKEND/Middleware/errorHandler.js");

test("database constraint errors map to safe API responses", () => {
  const responses = [];
  const reply = {
    status(code) {
      this.statusCode = code;
      return this;
    },
    header() {
      return this;
    },
    send(payload) {
      responses.push(payload);
    }
  };
  const error = new Error("duplicate key value contains sensitive SQL context");
  error.code = "23505";

  handleError(error, reply);

  assert.equal(reply.statusCode, 409);
  assert.deepEqual(responses[0], {
    error: {
      code: "CONFLICT",
      message: "Resource already exists.",
      statusCode: 409
    }
  });
});

test("internal errors never expose their message in the response", () => {
  const responses = [];
  const reply = {
    status(code) {
      this.statusCode = code;
      return this;
    },
    header() {
      return this;
    },
    send(payload) {
      responses.push(payload);
    }
  };

  const originalConsoleError = console.error;
  console.error = () => {};
  try {
    handleError(new Error("password hash or token should not be exposed"), reply);
  } finally {
    console.error = originalConsoleError;
  }

  assert.equal(reply.statusCode, 500);
  assert.equal(responses[0].error.message, "Internal Server Error");
  assert.equal(responses[0].error.code, "INTERNAL_SERVER_ERROR");
});
