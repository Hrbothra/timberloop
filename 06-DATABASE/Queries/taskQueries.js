/**
 * Focus Forge — Task Queries
 */

export const taskQueries = Object.freeze({
  async findById(client, id, userId) {
    const text = `
      SELECT * FROM tasks
      WHERE id = $1 AND user_id = $2
      LIMIT 1
    `;
    const res = await client.query(text, [id, userId]);
    return res.rows[0] ?? null;
  },

  async updateTrackedMinutes(client, id, userId, minutes) {
    const text = `
      UPDATE tasks
      SET
        tracked_minutes = tracked_minutes + $3,
        status = CASE WHEN status IN ('inbox', 'planned') THEN 'in_progress' ELSE status END,
        updated_at = NOW()
      WHERE id = $1 AND user_id = $2
      RETURNING *
    `;
    const res = await client.query(text, [id, userId, minutes]);
    return res.rows[0] ?? null;
  },

  async create(client, t) {
    const text = `
      INSERT INTO tasks (
        id, user_id, title, priority, due_at, timezone, estimate_minutes,
        tracked_minutes, notes, order_key, status
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      RETURNING *
    `;
    const values = [
      t.id,
      t.userId,
      t.title,
      t.priority ?? "medium",
      t.dueAt ?? null,
      t.timezone ?? "UTC",
      t.estimateMinutes ?? null,
      t.trackedMinutes ?? 0,
      t.notes ?? "",
      t.orderKey ?? "a0",
      t.status ?? "inbox"
    ];
    const res = await client.query(text, values);
    return res.rows[0];
  },

  async listByUser(client, userId) {
    const text = `
      SELECT * FROM tasks
      WHERE user_id = $1
      ORDER BY created_at DESC
    `;
    const res = await client.query(text, [userId]);
    return res.rows;
  }
});
