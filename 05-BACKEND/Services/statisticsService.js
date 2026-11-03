/**
 * Focus Forge — Statistics Service
 *
 * Responsibilities:
 * - Real focus statistics derived strictly from persisted records
 * - Timezone-safe calculations
 * - Streak milestone event tracking
 * - Historical data aggregations matching Hermes' frontend contracts
 */

import {
  withTransaction,
  statsQueries,
  forestQueries,
  economyQueries
} from "../../06-DATABASE/Seed-Data/db.js";
import { aggregateUserStatistics } from "../Business-Logic/domain/statistics.js";
import { eventForStreakMilestone } from "../Business-Logic/domain/events.js";
import { domainEventBus } from "./domainEventsService.js";

const STREAK_MILESTONES = new Set([3, 7, 14, 30, 60, 100, 365]);

export const statisticsService = Object.freeze({
  async getUserStatistics(userId, { timezone = "UTC", now = new Date() } = {}) {
    if (!userId) {
      const error = new Error("Authentication required.");
      error.code = "UNAUTHORIZED";
      error.statusCode = 401;
      throw error;
    }

    return withTransaction(async (client) => {
      const sessions = await statsQueries.getUserSessions(client, userId);
      const trees = await forestQueries.listByUser(client, userId);
      const balances = await economyQueries.getBalance(client, userId);

      const stats = aggregateUserStatistics({
        sessions,
        trees,
        balances,
        timezone,
        now
      });

      // Check for streak milestone and trigger event if applicable
      if (stats.streak.currentStreak > 0 && STREAK_MILESTONES.has(stats.streak.currentStreak)) {
        const milestoneEvent = eventForStreakMilestone({
          userId,
          streakDays: stats.streak.currentStreak
        });
        await domainEventBus.recordAndDispatch(client, milestoneEvent);
      }

      return stats;
    });
  }
});
