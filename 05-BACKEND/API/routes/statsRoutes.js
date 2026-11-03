/**
 * Focus Forge — Statistics Routes
 */

import { statisticsService } from "../../Services/statisticsService.js";
import { requireAuthMiddleware } from "../../Middleware/authMiddleware.js";
import { assertTimezone } from "../../Validation/validators.js";

export function registerStatsRoutes(router) {
  router.get("/api/statistics", async (req, reply) => {
    await requireAuthMiddleware(req);
    const timezone = assertTimezone(req.query?.timezone || "UTC");
    const stats = await statisticsService.getUserStatistics(req.userId, { timezone });
    reply.send({ statistics: stats });
  });
}
