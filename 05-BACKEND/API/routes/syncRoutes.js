/**
 * Focus Forge — Offline Sync Routes
 */

import { offlineSyncService } from "../../Services/offlineSyncService.js";
import { requireAuthMiddleware } from "../../Middleware/authMiddleware.js";

export function registerSyncRoutes(router) {
  router.post("/api/sync/offline-session", async (req, reply) => {
    await requireAuthMiddleware(req);
    const result = await offlineSyncService.syncOfflineSession({
      userId: req.userId,
      payload: req.body
    });
    reply.status(result.idempotent ? 200 : 201).send(result);
  });
}
