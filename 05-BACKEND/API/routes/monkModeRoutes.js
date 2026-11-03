/**
 * Focus Forge — Monk Mode configuration routes.
 */

import { requireAuthMiddleware } from "../../Middleware/authMiddleware.js";
import { monkModeService } from "../../Services/monkModeService.js";

export function registerMonkModeRoutes(router) {
  router.get("/api/monk-mode/config", async (req, reply) => {
    await requireAuthMiddleware(req);
    reply.send({ config: await monkModeService.getConfig(req.userId) });
  });

  router.put("/api/monk-mode/config", async (req, reply) => {
    await requireAuthMiddleware(req);
    const result = await monkModeService.updateConfig(req.userId, req.body ?? {});
    reply.send({ config: result });
  });
}
