/**
 * Focus Forge — Ranked Ranking Service
 *
 * Responsibilities:
 * - Deterministic leaderboard generation from persisted ranked match data
 * - Stable tie-breaking and rank calculation
 * - Pagination and authenticated current-user rank lookup
 */

import { withTransaction } from "../../06-DATABASE/Seed-Data/db.js";
import { rankedLeaderboardQueries } from "../../06-DATABASE/Queries/rankedLeaderboardQueries.js";
import {
  sortLeaderboardEntries,
  assignRanks,
  paginateLeaderboard
} from "../Business-Logic/domain/ranking.js";

export const rankedRankingService = Object.freeze({
  async getLeaderboard({
    limit = 20,
    offset = 0,
    currentUserId = null,
    scoreKey = "total_matches_won" // Default to sorting by number of wins
  } = {}) {
    return withTransaction(async (client) => {
      const rawEntries = await rankedLeaderboardQueries.getLeaderboardRawEntries(client);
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