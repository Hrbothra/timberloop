/**
 * Focus Forge — Task Routes
 */

import crypto from "node:crypto";
import { withTransaction, taskQueries } from "../../../06-DATABASE/Seed-Data/db.js";
import { requireAuthMiddleware } from "../../Middleware/authMiddleware.js";
import {
  assertEnum,
  assertInteger,
  assertString,
  assertTimestamp,
  assertTimezone
} from "../../Validation/validators.js";

export function registerTaskRoutes(router) {
  router.get("/api/tasks", async (req, reply) => {
    await requireAuthMiddleware(req);
    const tasks = await withTransaction(async (client) => {
      return taskQueries.listByUser(client, req.userId);
    });
    reply.send({ tasks });
  });

  router.post("/api/tasks", async (req, reply) => {
    await requireAuthMiddleware(req);
    const { title, priority, dueAt, timezone, estimateMinutes, notes } = req.body ?? {};
    const cleanTitle = assertString(title, "title", 1, 200);
    const cleanPriority = assertEnum(priority ?? "medium", "priority", ["low", "medium", "high"]);
    const cleanDueAt =
      dueAt === null || dueAt === undefined ? null : assertTimestamp(dueAt, "dueAt");
    const cleanTimezone = assertTimezone(timezone ?? "UTC");
    const cleanEstimate =
      estimateMinutes === null || estimateMinutes === undefined
        ? null
        : assertInteger(estimateMinutes, "estimateMinutes", 1, 24 * 60 * 365);
    const cleanNotes =
      notes === null || notes === undefined ? "" : assertString(notes, "notes", 0, 5000);

    const task = await withTransaction(async (client) => {
      return taskQueries.create(client, {
        id: crypto.randomUUID(),
        userId: req.userId,
        title: cleanTitle,
        priority: cleanPriority,
        dueAt: cleanDueAt,
        timezone: cleanTimezone,
        estimateMinutes: cleanEstimate,
        notes: cleanNotes
      });
    });

    reply.status(201).send({ task });
  });
}
