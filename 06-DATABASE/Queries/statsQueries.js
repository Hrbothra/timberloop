/**
 * Focus Forge — Statistics and Leaderboard Queries
 */

export const statsQueries = Object.freeze({
  async getUserSessions(client, userId) {
    const text = `
      SELECT
        id, user_id, task_id, status, outcome, started_at, ended_at,
        active_focus_seconds, paused_seconds, requested_focus_seconds
      FROM focus_sessions
      WHERE user_id = $1
      ORDER BY started_at DESC
    `;
    const res = await client.query(text, [userId]);
    return res.rows;
  },

  async getLeaderboardRawEntries(client) {
    const text = `
      SELECT
        u.id as user_id,
        u.username,
        u.created_at,
        COALESCE(SUM(CASE WHEN f.status = 'completed' THEN f.active_focus_seconds ELSE 0 END), 0) / 60 as total_focus_minutes,
        COUNT(CASE WHEN f.status = 'completed' THEN 1 END) as completed_sessions,
        COUNT(DISTINCT s.id) as trees_count,
        COALESCE(b.xp, 0) as xp
      FROM users u
      LEFT JOIN focus_sessions f ON u.id = f.user_id
      LEFT JOIN saplings s ON u.id = s.user_id
      LEFT JOIN user_balances b ON u.id = b.user_id
      GROUP BY u.id, u.username, u.created_at, b.xp
    `;
    const res = await client.query(text);
    return res.rows;
  }
});
