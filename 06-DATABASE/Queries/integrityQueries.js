/**
 * Focus Forge — Focus Integrity Database Queries
 */

export const integrityQueries = Object.freeze({
  async recordEvent(
    dbOrClient,
    {
      sessionId,
      userId,
      eventType,
      confidence = 1.0,
      durationSeconds = 0.0,
      occurredAt,
      metadata = {}
    }
  ) {
    const res = await dbOrClient.query(
      `
      INSERT INTO focus_integrity_events (
        session_id,
        user_id,
        event_type,
        confidence,
        duration_seconds,
        occurred_at,
        metadata
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7)
      RETURNING *
      `,
      [
        sessionId,
        userId,
        eventType,
        confidence,
        durationSeconds,
        occurredAt,
        JSON.stringify(metadata)
      ]
    );
    return res.rows[0] ?? null;
  },

  async recordEventsBatch(dbOrClient, events) {
    if (!Array.isArray(events) || events.length === 0) return [];
    const inserted = [];
    for (const evt of events) {
      const row = await this.recordEvent(dbOrClient, evt);
      if (row) inserted.push(row);
    }
    return inserted;
  },

  async listEventsBySession(dbOrClient, sessionId, userId) {
    const res = await dbOrClient.query(
      `
      SELECT *
      FROM focus_integrity_events
      WHERE session_id = $1 AND user_id = $2
      ORDER BY occurred_at ASC
      `,
      [sessionId, userId]
    );
    return res.rows;
  },

  async getIntegritySummary(dbOrClient, sessionId, userId) {
    const res = await dbOrClient.query(
      `
      SELECT
        event_type,
        COUNT(*)::INTEGER as occurrence_count,
        COALESCE(SUM(duration_seconds), 0)::NUMERIC(10, 2) as total_duration_seconds,
        MIN(occurred_at) as first_occurred_at,
        MAX(occurred_at) as last_occurred_at
      FROM focus_integrity_events
      WHERE session_id = $1 AND user_id = $2
      GROUP BY event_type
      `,
      [sessionId, userId]
    );
    return res.rows;
  }
});
