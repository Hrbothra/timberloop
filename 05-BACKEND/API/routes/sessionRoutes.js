/**
 * Focus Forge — Focus Session Routes
 */

import { focusSessionService } from "../../Services/focusSessionService.js";
import { requireAuthMiddleware } from "../../Middleware/authMiddleware.js";
import { assertInteger, assertString, parsePagination } from "../../Validation/validators.js";

export function registerSessionRoutes(router) {
  router.post("/api/sessions", async (req, reply) => {
    await requireAuthMiddleware(req);
    const { taskId, durationMinutes = 25, timer, policy, speciesId = "oak" } = req.body ?? {};
    const result = await focusSessionService.createSession({
      userId: req.userId,
      taskId: assertString(taskId, "taskId", 1, 200),
      durationMinutes: assertInteger(durationMinutes, "durationMinutes", 5, 120),
      timer,
      policy,
      speciesId: assertString(speciesId, "speciesId", 1, 100)
    });
    reply.status(201).send(result);
  });

  router.get("/api/sessions", async (req, reply) => {
    await requireAuthMiddleware(req);
    const { limit, offset } = parsePagination(req.query);
    const status = req.query?.status ?? null;
    const sessions = await focusSessionService.listSessions(req.userId, { limit, offset, status });
    reply.send({ sessions });
  });

  router.get("/api/sessions/:id", async (req, reply) => {
    await requireAuthMiddleware(req);
    const result = await focusSessionService.getSession(req.params.id, req.userId);
    reply.send(result);
  });

  router.post("/api/sessions/:id/pause", async (req, reply) => {
    await requireAuthMiddleware(req);
    const result = await focusSessionService.pauseSession(req.params.id, req.userId);
    reply.send(result);
  });

  router.post("/api/sessions/:id/resume", async (req, reply) => {
    await requireAuthMiddleware(req);
    const result = await focusSessionService.resumeSession(req.params.id, req.userId);
    reply.send(result);
  });

  router.post("/api/sessions/:id/complete", async (req, reply) => {
    await requireAuthMiddleware(req);
    const { speciesId } = req.body ?? {};
    const cleanSpeciesId =
      speciesId === undefined || speciesId === null
        ? undefined
        : assertString(speciesId, "speciesId", 1, 100);
    const result = await focusSessionService.completeSession(
      req.params.id,
      req.userId,
      new Date().toISOString(),
      { speciesId: cleanSpeciesId }
    );
    reply.send(result);
  });

  router.post("/api/sessions/:id/abandon", async (req, reply) => {
    await requireAuthMiddleware(req);
    const { reason } = req.body ?? {};
    const result = await focusSessionService.abandonSession(
      req.params.id,
      req.userId,
      reason ?? "user_ended"
    );
    reply.send(result);
  });
}
