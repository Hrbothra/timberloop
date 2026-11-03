/**
 * Focus Forge — Ranking & Leaderboard Routes
 */

import { rankingService } from "../../Services/rankingService.js";
import { requireAuthMiddleware } from "../../Middleware/authMiddleware.js";
import { parsePagination } from "../../Validation/validators.js";

export function registerRankingRoutes(router) {
  const getLeaderboard = async (req, reply) => {
    await requireAuthMiddleware(req);
    const { limit, offset } = parsePagination(req.query);
    const result = await rankingService.getLeaderboard({
      limit,
      offset,
      currentUserId: req.userId
    });
    reply.send(result);
  };
  router.get("/api/rankings", getLeaderboard);
  router.get("/api/ranked/leaderboard", getLeaderboard);
}
