/**
 * Focus Forge — Focus Integrity API Routes
 */

import { integrityService } from "../../Services/integrityService.js";
import { requireAuthMiddleware } from "../../Middleware/authMiddleware.js";

export function registerIntegrityRoutes(router) {
  // Batch submit structured integrity observations
  router.post("/api/integrity/events", async (req, reply) => {
    await requireAuthMiddleware(req);
    const { sessionId, events } = req.body ?? {};
    const result = await integrityService.recordIntegrityEvents({
      userId: req.userId,
      sessionId,
      events
    });
    reply.status(201).send(result);
  });

  // Get session integrity summary & timeline
  router.get("/api/integrity/session/:id", async (req, reply) => {
    await requireAuthMiddleware(req);
    const result = await integrityService.getSessionIntegrity({
      userId: req.userId,
      sessionId: req.params.id
    });
    reply.send(result);
  });
}
