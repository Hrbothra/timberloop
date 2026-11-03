/**
 * Focus Forge — Ranking Service
 *
 * Responsibilities:
 * - Deterministic leaderboard generation from persisted focus data
 * - Stable tie-breaking and rank calculation
 * - Pagination and authenticated current-user rank lookup
 */

import { withTransaction, statsQueries } from "../../06-DATABASE/Seed-Data/db.js";
import {
  sortLeaderboardEntries,
  assignRanks,
  paginateLeaderboard
} from "../Business-Logic/domain/ranking.js";

export const rankingService = Object.freeze({
  async getLeaderboard({
    limit = 20,
    offset = 0,
    currentUserId = null,
    scoreKey = "totalFocusMinutes"
  } = {}) {
    return withTransaction(async (client) => {
      const rawEntries = await statsQueries.getLeaderboardRawEntries(client);
      const sorted = sortLeaderboardEntries(rawEntries, scoreKey);
      const ranked = assignRanks(sorted, scoreKey);

      return paginateLeaderboard({
        rankedEntries: ranked,
        limit,
        offset,
        currentUserId
      });
    });
  }
});
