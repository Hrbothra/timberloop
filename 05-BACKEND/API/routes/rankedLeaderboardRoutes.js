/**
 * Focus Forge — Ranked Leaderboard Routes
 */

import { rankedRankingService } from "../../Services/rankedRankingService.js";
import { requireAuthMiddleware } from "../../Middleware/authMiddleware.js";
import { parsePagination } from "../../Validation/validators.js";

export function registerRankedLeaderboardRoutes(router) {
  const getLeaderboard = async (req, reply) => {
    await requireAuthMiddleware(req);
    const { limit, offset } = parsePagination(req.query);
    const result = await rankedRankingService.getLeaderboard({
      limit,
      offset,
      currentUserId: req.userId
    });
    reply.send(result);
  };

  router.get("/api/ranked/leaderboard", getLeaderboard);
}