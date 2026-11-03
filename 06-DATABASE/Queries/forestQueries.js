/**
 * Focus Forge — Forest & Tree Queries
 */

export const forestQueries = Object.freeze({
  async createTree(client, t) {
    const text = `
      INSERT INTO saplings (
        id, focus_session_id, user_id, species_id, stage,
        position_x, position_y, position_z, rotation_y, scale, seed,
        alive, focus_minutes, planted_at, schema_version
      )
      VALUES (
        $1, $2, $3, $4, $5,
        $6, $7, $8, $9, $10, $11,
        $12, $13, $14, $15
      )
      RETURNING *
    `;
    const values = [
      t.id,
      t.focusSessionId,
      t.userId,
      t.speciesId ?? "oak",
      t.stage ?? "sapling",
      t.positionX ?? t.position?.[0] ?? 0,
      t.positionY ?? t.position?.[1] ?? 0,
      t.positionZ ?? t.position?.[2] ?? 0,
      t.rotationY ?? 0,
      t.scale ?? 1.0,
      t.seed ?? 1,
      t.alive ?? true,
      t.focusMinutes ?? 0,
      t.plantedAt ?? new Date(),
      t.schemaVersion ?? 1
    ];
    const res = await client.query(text, values);
    return res.rows[0];
  },

  async findById(client, id, userId) {
    const text = `
      SELECT * FROM saplings
      WHERE id = $1 AND user_id = $2
      LIMIT 1
    `;
    const res = await client.query(text, [id, userId]);
    return res.rows[0] ?? null;
  },

  async findBySessionId(client, focusSessionId) {
    const text = `
      SELECT * FROM saplings
      WHERE focus_session_id = $1
      LIMIT 1
    `;
    const res = await client.query(text, [focusSessionId]);
    return res.rows[0] ?? null;
  },

  async findForUpdate(client, id, userId) {
    const text = `
      SELECT * FROM saplings
      WHERE id = $1 AND user_id = $2
      FOR UPDATE
    `;
    const res = await client.query(text, [id, userId]);
    return res.rows[0] ?? null;
  },

  async updateStage(client, id, stage) {
    const text = `
      UPDATE saplings
      SET
        stage = $2,
        updated_at = NOW()
      WHERE id = $1
      RETURNING *
    `;
    const res = await client.query(text, [id, stage]);
    return res.rows[0] ?? null;
  },

  async updateProgress(client, id, userId, { stage, focusMinutes, alive = true }) {
    const text = `
      UPDATE saplings
      SET
        stage = $3,
        focus_minutes = $4,
        alive = $5,
        updated_at = NOW()
      WHERE id = $1 AND user_id = $2
      RETURNING *
    `;
    const res = await client.query(text, [id, userId, stage, focusMinutes, alive]);
    return res.rows[0] ?? null;
  },

  async listByUser(client, userId) {
    const text = `
      SELECT * FROM saplings
      WHERE user_id = $1
      ORDER BY planted_at ASC
    `;
    const res = await client.query(text, [userId]);
    return res.rows;
  },

  async delete(client, id, userId) {
    const text = `
      DELETE FROM saplings
      WHERE id = $1 AND user_id = $2
      RETURNING id
    `;
    const res = await client.query(text, [id, userId]);
    return res.rowCount > 0;
  },

  async recordProgression(
    client,
    { treeId, userId, fromStage, toStage, reason = "focus_completion" }
  ) {
    const text = `
      INSERT INTO tree_progression_history (
        tree_id, user_id, from_stage, to_stage, reason
      )
      VALUES ($1, $2, $3, $4, $5)
      RETURNING *
    `;
    const res = await client.query(text, [treeId, userId, fromStage, toStage, reason]);
    return res.rows[0];
  }
});
