/**
 * Focus Forge — Offline Synchronization Queries
 */

export const syncQueries = Object.freeze({
  async lockIdempotencyKey(client, idempotencyKey) {
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [idempotencyKey]);
  },
  async findByIdempotencyKey(client, idempotencyKey) {
    const text = `
      SELECT * FROM offline_sync_logs
      WHERE idempotency_key = $1
      LIMIT 1
    `;
    const res = await client.query(text, [idempotencyKey]);
    return res.rows[0] ?? null;
  },

  async createSyncLog(
    client,
    { id, userId, idempotencyKey, clientSessionId, status, responsePayload }
  ) {
    const text = `
      INSERT INTO offline_sync_logs (
        id, user_id, idempotency_key, client_session_id, status, response_payload
      )
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING *
    `;
    const res = await client.query(text, [
      id,
      userId,
      idempotencyKey,
      clientSessionId,
      status,
      JSON.stringify(responsePayload ?? {})
    ]);
    return res.rows[0];
  }
});
