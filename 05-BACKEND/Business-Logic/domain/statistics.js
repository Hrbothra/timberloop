/**
 * Focus Forge — Statistics Domain Logic
 *
 * Responsibilities:
 * - Timezone-safe aggregation of focus history
 * - Streak calculation (current streak, longest streak, day boundary safety)
 * - Weekly focus time calculation (Monday-aligned)
 * - Safe handling of empty datasets and date edge cases
 */

/**
 * Format a Date or ISO timestamp into a YYYY-MM-DD string in a specific timezone.
 */
export function formatLocalDate(isoOrDate, timezone = "UTC") {
  const date = typeof isoOrDate === "string" ? new Date(isoOrDate) : isoOrDate;
  if (!date || Number.isNaN(date.getTime())) {
    throw new TypeError("Invalid date for local formatting.");
  }

  try {
    const formatter = new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit"
    });
    return formatter.format(date);
  } catch {
    // Fallback to UTC if timezone is invalid
    return date.toISOString().slice(0, 10);
  }
}

/**
 * Return start of Monday-based week for given reference date in timezone (as timestamp).
 */
export function getStartOfWeekUtc(referenceDate = new Date(), timezone = "UTC") {
  const date = typeof referenceDate === "string" ? new Date(referenceDate) : referenceDate;
  const localDateStr = formatLocalDate(date, timezone);
  const [year, month, day] = localDateStr.split("-").map(Number);

  // Use UTC representation of local midnight
  const localMidnight = new Date(Date.UTC(year, month - 1, day));
  const dayOfWeek = localMidnight.getUTCDay(); // 0 is Sunday, 1 is Monday
  const daysSinceMonday = dayOfWeek === 0 ? 6 : dayOfWeek - 1;

  localMidnight.setUTCDate(localMidnight.getUTCDate() - daysSinceMonday);
  return localMidnight.getTime();
}

/**
 * Calculate consecutive active day streak from completed sessions.
 */
export function calculateStreak(completedSessions = [], timezone = "UTC", now = new Date()) {
  if (!Array.isArray(completedSessions) || completedSessions.length === 0) {
    return { currentStreak: 0, longestStreak: 0, lastActiveDate: null };
  }

  const activeDates = new Set();
  for (const session of completedSessions) {
    const timestamp = session.startedAt || session.started_at;
    if (timestamp) {
      activeDates.add(formatLocalDate(timestamp, timezone));
    }
  }

  const sortedDates = Array.from(activeDates).sort().reverse(); // newest first
  if (sortedDates.length === 0) {
    return { currentStreak: 0, longestStreak: 0, lastActiveDate: null };
  }

  const todayStr = formatLocalDate(now, timezone);
  const yesterdayDate = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const yesterdayStr = formatLocalDate(yesterdayDate, timezone);

  let currentStreak = 0;
  let checkDateStr =
    sortedDates[0] === todayStr ? todayStr : sortedDates[0] === yesterdayStr ? yesterdayStr : null;

  if (checkDateStr) {
    let expectedDate = new Date(checkDateStr + "T00:00:00Z");
    for (const dateStr of sortedDates) {
      const current = new Date(dateStr + "T00:00:00Z");
      const diffDays = Math.round(
        (expectedDate.getTime() - current.getTime()) / (24 * 60 * 60 * 1000)
      );

      if (diffDays === 0) {
        currentStreak += 1;
        expectedDate = new Date(current.getTime() - 24 * 60 * 60 * 1000);
      } else if (diffDays === 1) {
        currentStreak += 1;
        expectedDate = new Date(current.getTime() - 24 * 60 * 60 * 1000);
      } else {
        break;
      }
    }
  }

  // Calculate longest historical streak
  let longestStreak = 0;
  let tempStreak = 0;
  const chronological = Array.from(activeDates).sort();

  for (let i = 0; i < chronological.length; i++) {
    if (i === 0) {
      tempStreak = 1;
    } else {
      const prev = new Date(chronological[i - 1] + "T00:00:00Z");
      const curr = new Date(chronological[i] + "T00:00:00Z");
      const diffDays = Math.round((curr.getTime() - prev.getTime()) / (24 * 60 * 60 * 1000));

      if (diffDays === 1) {
        tempStreak += 1;
      } else {
        tempStreak = 1;
      }
    }
    if (tempStreak > longestStreak) longestStreak = tempStreak;
  }

  return {
    currentStreak,
    longestStreak: Math.max(longestStreak, currentStreak),
    lastActiveDate: sortedDates[0]
  };
}

/**
 * Aggregate all user statistics into a consistent shape matching frontend contracts.
 */
export function aggregateUserStatistics({
  sessions = [],
  trees = [],
  balances = {},
  timezone = "UTC",
  now = new Date()
}) {
  const completed = [];
  const abandoned = [];

  let totalActiveSeconds = 0;
  let bestSessionMinutes = 0;

  for (const session of sessions) {
    const outcome = session.outcome ?? (session.status === "completed" ? "completed" : "failed");
    const activeSec = Number(session.activeFocusSeconds ?? session.active_focus_seconds ?? 0);
    const minutes = Math.floor(activeSec / 60);

    totalActiveSeconds += activeSec;

    if (outcome === "completed") {
      completed.push(session);
      if (minutes > bestSessionMinutes) {
        bestSessionMinutes = minutes;
      }
    } else {
      abandoned.push(session);
    }
  }

  const weekStartMs = getStartOfWeekUtc(now, timezone);
  const weekMinutes = sessions.reduce((sum, s) => {
    const ts = Date.parse(s.startedAt ?? s.started_at);
    if (ts >= weekStartMs) {
      const sec = Number(s.activeFocusSeconds ?? s.active_focus_seconds ?? 0);
      return sum + Math.floor(sec / 60);
    }
    return sum;
  }, 0);

  const streak = calculateStreak(completed, timezone, now);

  const recentSessions = sessions
    .slice()
    .sort((a, b) => {
      const ta = Date.parse(a.startedAt ?? a.started_at);
      const tb = Date.parse(b.startedAt ?? b.started_at);
      return tb - ta;
    })
    .slice(0, 10)
    .map((s) => {
      const activeSec = Number(s.activeFocusSeconds ?? s.active_focus_seconds ?? 0);
      const reqSec = Number(s.requestedFocusSeconds ?? s.requested_focus_seconds ?? activeSec);
      return {
        id: s.id,
        outcome: s.outcome ?? (s.status === "completed" ? "completed" : "failed"),
        minutes: Math.floor(activeSec / 60),
        activeSeconds: activeSec,
        durationMinutes: Math.floor(reqSec / 60),
        startedAt: s.startedAt ?? s.started_at
      };
    });

  return Object.freeze({
    totalFocusMinutes: Math.floor(totalActiveSeconds / 60),
    totalActiveSeconds,
    completedSessionsCount: completed.length,
    abandonedSessionsCount: abandoned.length,
    treesGrownCount: trees.length,
    bestSessionMinutes,
    weekMinutes,
    streak,
    xp: Number(balances.xp ?? 0),
    cosmeticCurrency: Number(balances.cosmeticCurrency ?? balances.cosmetic_currency ?? 0),
    wither: Number(balances.wither ?? 0),
    recentSessions
  });
}
