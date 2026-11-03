/**
 * Focus Forge — Ranking Domain Logic
 *
 * Responsibilities:
 * - Deterministic leaderboard score calculation and ranking
 * - Stable, immutable tie-breaking (score DESC, completed DESC, trees DESC, created ASC, userId ASC)
 * - Safe pagination and current-user rank discovery
 * - Extensible scoring rules for future competitive seasons
 */

export function sortLeaderboardEntries(entries = [], scoreKey = "totalFocusMinutes") {
  return entries.slice().sort((a, b) => {
    const scoreA = Number(a[scoreKey] ?? 0);
    const scoreB = Number(b[scoreKey] ?? 0);
    if (scoreB !== scoreA) return scoreB - scoreA;

    const completedA = Number(a.completedSessions ?? a.completed_sessions ?? 0);
    const completedB = Number(b.completedSessions ?? b.completed_sessions ?? 0);
    if (completedB !== completedA) return completedB - completedA;

    const treesA = Number(a.treesCount ?? a.trees_count ?? 0);
    const treesB = Number(b.treesCount ?? b.trees_count ?? 0);
    if (treesB !== treesA) return treesB - treesA;

    const createdA = Date.parse(a.createdAt ?? a.created_at ?? 0);
    const createdB = Date.parse(b.createdAt ?? b.created_at ?? 0);
    if (createdA !== createdB) return createdA - createdB;

    return String(a.userId ?? a.id).localeCompare(String(b.userId ?? b.id));
  });
}

/**
 * Assign dense ranks to a sorted list of entries.
 */
export function assignRanks(sortedEntries = [], scoreKey = "totalFocusMinutes") {
  let currentRank = 1;
  return sortedEntries.map((entry, index) => {
    if (index > 0) {
      const prev = sortedEntries[index - 1];
      const prevScore = Number(prev[scoreKey] ?? 0);
      const currScore = Number(entry[scoreKey] ?? 0);
      if (currScore !== prevScore) {
        currentRank = index + 1;
      }
    }
    return Object.freeze({
      rank: currentRank,
      userId: entry.userId ?? entry.id,
      username: entry.username,
      score: Number(entry[scoreKey] ?? 0),
      totalFocusMinutes: Number(entry.totalFocusMinutes ?? entry.total_focus_minutes ?? 0),
      completedSessions: Number(entry.completedSessions ?? entry.completed_sessions ?? 0),
      treesCount: Number(entry.treesCount ?? entry.trees_count ?? 0),
      createdAt: entry.createdAt ?? entry.created_at
    });
  });
}

/**
 * Paginate ranked entries and locate the current user's standing.
 */
export function paginateLeaderboard({
  rankedEntries = [],
  limit = 20,
  offset = 0,
  currentUserId = null
}) {
  const safeLimit = Math.max(1, Math.min(100, Number.parseInt(limit, 10) || 20));
  const safeOffset = Math.max(0, Number.parseInt(offset, 10) || 0);

  const total = rankedEntries.length;
  const items = rankedEntries.slice(safeOffset, safeOffset + safeLimit);

  let currentUser = null;
  if (currentUserId) {
    currentUser = rankedEntries.find((entry) => entry.userId === currentUserId) ?? null;
  }

  return {
    items,
    pagination: {
      total,
      limit: safeLimit,
      offset: safeOffset,
      hasMore: safeOffset + safeLimit < total
    },
    currentUser
  };
}
