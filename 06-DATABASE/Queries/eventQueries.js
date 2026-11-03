/**
 * Focus Forge — Domain Event Queries
 */

export const eventQueries = Object.freeze({
  async insertEvent(client, event) {
    const text = `
      INSERT INTO domain_events (
        id, type, aggregate_type, aggregate_id, user_id, occurred_at, idempotency_key, payload, schema_version
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      ON CONFLICT (idempotency_key) DO NOTHING
      RETURNING *
    `;
    const values = [
      event.id,
      event.type,
      event.aggregateType,
      event.aggregateId,
      event.userId,
      event.occurredAt,
      event.idempotencyKey,
      JSON.stringify(event.payload ?? {}),
      event.schemaVersion ?? 1
    ];
    const res = await client.query(text, values);
    return res.rows[0] ?? null;
  },

  async listByUser(client, userId, limit = 50) {
    const text = `
      SELECT * FROM domain_events
      WHERE user_id = $1
      ORDER BY occurred_at DESC
      LIMIT $2
    `;
    const res = await client.query(text, [userId, Math.max(1, limit)]);
    return res.rows;
  }
});
