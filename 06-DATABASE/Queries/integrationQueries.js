/**
 * Focus Forge — User Integrations Database Queries (e.g. Spotify)
 */

export const integrationQueries = Object.freeze({
  async upsertIntegration(
    dbOrClient,
    {
      userId,
      provider,
      providerAccountId,
      displayName = "",
      accessToken,
      refreshToken = null,
      scope = "",
      expiresAt = null,
      metadata = {}
    }
  ) {
    const res = await dbOrClient.query(
      `
      INSERT INTO user_integrations (
        user_id,
        provider,
        provider_account_id,
        display_name,
        access_token,
        refresh_token,
        scope,
        expires_at,
        metadata,
        updated_at
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, NOW())
      ON CONFLICT (user_id, provider) DO UPDATE SET
        provider_account_id = EXCLUDED.provider_account_id,
        display_name = EXCLUDED.display_name,
        access_token = EXCLUDED.access_token,
        refresh_token = COALESCE(EXCLUDED.refresh_token, user_integrations.refresh_token),
        scope = EXCLUDED.scope,
        expires_at = EXCLUDED.expires_at,
        metadata = EXCLUDED.metadata,
        updated_at = NOW()
      RETURNING *
      `,
      [
        userId,
        provider,
        providerAccountId,
        displayName,
        accessToken,
        refreshToken,
        scope,
        expiresAt,
        JSON.stringify(metadata)
      ]
    );
    return res.rows[0] ?? null;
  },

  async findIntegration(dbOrClient, userId, provider) {
    const res = await dbOrClient.query(
      `
      SELECT id, user_id, provider, provider_account_id, display_name,
             scope, expires_at, metadata, created_at, updated_at
      FROM user_integrations
      WHERE user_id = $1 AND provider = $2
      LIMIT 1
      `,
      [userId, provider]
    );
    return res.rows[0] ?? null;
  },

  // Token-bearing reads are intentionally explicit and should remain inside
  // a provider adapter; ordinary account views must never return credentials.
  async findIntegrationSecrets(dbOrClient, userId, provider) {
    const res = await dbOrClient.query(
      `
      SELECT id, user_id, provider, provider_account_id, display_name,
             access_token, refresh_token, scope, expires_at, metadata,
             created_at, updated_at
      FROM user_integrations
      WHERE user_id = $1 AND provider = $2
      LIMIT 1
      `,
      [userId, provider]
    );
    return res.rows[0] ?? null;
  },

  async deleteIntegration(dbOrClient, userId, provider) {
    const res = await dbOrClient.query(
      `
      DELETE FROM user_integrations
      WHERE user_id = $1 AND provider = $2
      RETURNING id
      `,
      [userId, provider]
    );
    return res.rowCount > 0;
  }
});
