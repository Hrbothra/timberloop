/**
 * Focus Forge — Central Error Handler
 */

export function handleError(error, reply) {
  const statusCode = error.statusCode || error.status || databaseErrorStatus(error) || 500;
  const code =
    statusCode >= 500
      ? "INTERNAL_SERVER_ERROR"
      : error.code && !/^\d{5}$/.test(error.code)
        ? error.code
        : statusCode === 409
          ? "CONFLICT"
          : "BAD_REQUEST";
  const message = publicErrorMessage(error, statusCode);

  if (statusCode >= 500) {
    console.error("[server] Internal Server Error:", {
      code,
      statusCode
    });
  }

  reply.status(statusCode);
  reply.header("Content-Type", "application/json");
  reply.send({
    error: {
      code,
      message,
      statusCode,
      ...(error.field ? { field: error.field } : {})
    }
  });
}

function databaseErrorStatus(error) {
  if (!error || typeof error.code !== "string") return null;
  if (error.code === "23505") return 409;
  if (error.code === "23503" || error.code === "23514" || error.code === "22P02") return 400;
  return null;
}

function publicErrorMessage(error, statusCode) {
  if (statusCode >= 500) return "Internal Server Error";
  if (typeof error?.code === "string" && /^\d{5}$/.test(error.code)) {
    if (error.code === "23505") return "Resource already exists.";
    if (error.code === "23503") return "Referenced resource does not exist.";
    if (error.code === "23514" || error.code === "22P02")
      return "Request violates a data constraint.";
    return "Request could not be persisted.";
  }
  return error?.message || "An unexpected error occurred.";
}
