/**
 * Focus Forge — Ranked Matches Queries
 */

export const rankedMatchQueries = Object.freeze({
  async createMatch(client, match) {
    const text = `
      INSERT INTO ranked_matches (
        id, player1_id, player2_id, status, created_at, started_at,
        preparation_started_at, preparation_ended_at, question_phase_started_at,
        question_phase_ended_at, completed_at, winner_id, loser_id, match_metadata
      )
      VALUES (
        $1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14
      )
      RETURNING *
    `;
    const values = [
      match.id,
      match.player1Id,
      match.player2Id,
      match.status,
      match.createdAt,
      match.startedAt,
      match.preparationStartedAt,
      match.preparationEndedAt,
      match.questionPhaseStartedAt,
      match.questionPhaseEndedAt,
      match.completedAt,
      match.winnerId,
      match.loserId,
      JSON.stringify(match.matchMetadata ?? {})
    ];
    const res = await client.query(text, values);
    return res.rows[0];
  },

  async findMatchById(client, matchId) {
    const text = `
      SELECT * FROM ranked_matches
      WHERE id = $1
      LIMIT 1
    `;
    const res = await client.query(text, [matchId]);
    return res.rows[0] ?? null;
  },

  async findMatchByIdWithPlayer(client, matchId, userId) {
    const text = `
      SELECT * FROM ranked_matches
      WHERE id = $1 AND (player1_id = $2 OR player2_id = $2)
      LIMIT 1
    `;
    const res = await client.query(text, [matchId, userId]);
    return res.rows[0] ?? null;
  },

  async updateMatch(client, matchId, fields) {
    // Build the SET clause dynamically
    const fieldsList = Object.keys(fields);
    if (fieldsList.length === 0) {
      throw new Error("No fields to update");
    }

    const setClauses = fieldsList.map((field, index) => {
      // Map camelCase field names to snake_case column names
      let columnName;
      if (field === "player1Id") columnName = "player1_id";
      else if (field === "player2Id") columnName = "player2_id";
      else if (field === "status") columnName = "status";
      else if (field === "createdAt") columnName = "created_at";
      else if (field === "startedAt") columnName = "started_at";
      else if (field === "preparationStartedAt") columnName = "preparation_started_at";
      else if (field === "preparationEndedAt") columnName = "preparation_ended_at";
      else if (field === "questionPhaseStartedAt") columnName = "question_phase_started_at";
      else if (field === "questionPhaseEndedAt") columnName = "question_phase_ended_at";
      else if (field === "completedAt") columnName = "completed_at";
      else if (field === "winnerId") columnName = "winner_id";
      else if (field === "loserId") columnName = "loser_id";
      else if (field === "matchMetadata") columnName = "match_metadata";
      else {
        throw new Error(`Unknown field: ${field}`);
      }

      return `${columnName} = $${index + 2}`;
    }).join(", ");

    const text = `
      UPDATE ranked_matches
      SET ${setClauses}, updated_at = NOW()
      WHERE id = $1
      RETURNING *
    `;

    const values = [matchId, ...fieldsList.map(field => {
      let value = fields[field];
      if (field === "matchMetadata") {
        value = JSON.stringify(value);
      }
      return value;
    })];

    const res = await client.query(text, values);
    return res.rows[0];
  },

  async listMatchesByUser(client, userId, { limit = 20, offset = 0, status = null } = {}) {
    let text = `
      SELECT * FROM ranked_matches
      WHERE player1_id = $1 OR player2_id = $1
    `;
    const values = [userId];

    if (status) {
      values.push(status);
      text += ` AND status = $${values.length}`;
    }

    values.push(Math.max(1, Math.min(100, limit)));
    text += ` ORDER BY created_at DESC LIMIT $${values.length}`;

    values.push(Math.max(0, offset));
    text += ` OFFSET $${values.length}`;

    const res = await client.query(text, values);
    return res.rows;
  },

  async listCompletedMatchesByUser(client, userId, { limit = 20, offset = 0 } = {}) {
    return this.listMatchesByUser(client, userId, {
      limit,
      offset,
      status: 'completed'
    });
  }
});