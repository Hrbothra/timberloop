/**
 * Focus Forge — Ranked Leaderboard Queries
 */

export const rankedLeaderboardQueries = Object.freeze({
  async getLeaderboardRawEntries(client) {
    const text = `
      SELECT
        u.id as user_id,
        u.username,
        u.created_at,
        COUNT(rm.id) AS total_matches_played,
        COUNT(CASE WHEN rm.winner_id = u.id THEN 1 END) AS total_matches_won,
        COUNT(CASE WHEN rm.loser_id = u.id THEN 1 END) AS total_matches_lost,
        COALESCE(SUM(rma.answer_score), 0) AS total_answer_score,
        COALESCE(AVG(rma.answer_score), 0) AS average_answer_score
      FROM users u
      LEFT JOIN ranked_matches rm ON u.id = rm.player1_id OR u.id = rm.player2_id
      LEFT JOIN ranked_match_answers rma ON u.id = rma.user_id AND rm.id = rma.match_id
      GROUP BY u.id, u.username, u.created_at
    `;
    const res = await client.query(text);
    return res.rows;
  }
});