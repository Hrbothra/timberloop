/**
 * Focus Forge — Monk Mode configuration queries.
 *
 * This stores configuration for a future browser extension/desktop companion;
 * the web application itself cannot enforce arbitrary website blocking.
 */

export const monkQueries = Object.freeze({
  async getConfig(dbOrClient, userId) {
    const result = await dbOrClient.query(
      `
      SELECT user_id, enabled, blocked_domains, focus_session_id, created_at, updated_at
      FROM monk_mode_configs
      WHERE user_id = $1
      LIMIT 1
      `,
      [userId]
    );
    return result.rows[0] ?? null;
  },

  async upsertConfig(dbOrClient, { userId, enabled, blockedDomains, focusSessionId = null }) {
    const result = await dbOrClient.query(
      `
      INSERT INTO monk_mode_configs (user_id, enabled, blocked_domains, focus_session_id)
      VALUES ($1, $2, $3, $4)
      ON CONFLICT (user_id) DO UPDATE SET
        enabled = EXCLUDED.enabled,
        blocked_domains = EXCLUDED.blocked_domains,
        focus_session_id = EXCLUDED.focus_session_id,
        updated_at = NOW()
      RETURNING user_id, enabled, blocked_domains, focus_session_id, created_at, updated_at
      `,
      [userId, enabled, blockedDomains, focusSessionId]
    );
    return result.rows[0] ?? null;
  }
});
