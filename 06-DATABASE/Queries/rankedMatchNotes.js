/**
 * Focus Forge — Ranked Match Notes Queries
 */

export const rankedMatchNotesQueries = Object.freeze({
  async createMatchNote(client, note) {
    const text = `
      INSERT INTO ranked_match_notes (
        id, match_id, user_id, notes, uploaded_at
      )
      VALUES (
        $1, $2, $3, $4, $5
      )
      RETURNING *
    `;
    const values = [
      note.id,
      note.matchId,
      note.userId,
      note.notes,
      note.uploadedAt
    ];
    const res = await client.query(text, values);
    return res.rows[0];
  },

  async findMatchNoteByMatchAndUser(client, matchId, userId) {
    const text = `
      SELECT * FROM ranked_match_notes
      WHERE match_id = $1 AND user_id = $2
      LIMIT 1
    `;
    const res = await client.query(text, [matchId, userId]);
    return res.rows[0] ?? null;
  },

  async updateMatchNote(client, noteId, fields) {
    // Build the SET clause dynamically
    const fieldsList = Object.keys(fields);
    if (fieldsList.length === 0) {
      throw new Error("No fields to update");
    }

    const setClauses = fieldsList.map((field, index) => {
      // Map camelCase field names to snake_case column names
      let columnName;
      if (field === "matchId") columnName = "match_id";
      else if (field === "userId") columnName = "user_id";
      else if (field === "notes") columnName = "notes";
      else if (field === "uploadedAt") columnName = "uploaded_at";
      else {
        throw new Error(`Unknown field: ${field}`);
      }

      return `${columnName} = $${index + 2}`;
    }).join(", ");

    const text = `
      UPDATE ranked_match_notes
      SET ${setClauses}
      WHERE id = $1
      RETURNING *
    `;

    const values = [noteId, ...fieldsList.map(field => fields[field])];

    const res = await client.query(text, values);
    return res.rows[0];
  },

  async deleteMatchNote(client, matchId, userId) {
    const text = `
      DELETE FROM ranked_match_notes
      WHERE match_id = $1 AND user_id = $2
      RETURNING id
    `;
    const res = await client.query(text, [matchId, userId]);
    return res.rowCount > 0;
  },

  async listMatchNotesByMatch(client, matchId) {
    const text = `
      SELECT * FROM ranked_match_notes
      WHERE match_id = $1
      ORDER BY uploaded_at ASC
    `;
    const res = await client.query(text, [matchId]);
    return res.rows;
  },

  async listMatchNotesByUser(client, userId, { limit = 20, offset = 0 } = {}) {
    let text = `
      SELECT * FROM ranked_match_notes
      WHERE user_id = $1
    `;
    const values = [userId];

    values.push(Math.max(1, Math.min(100, limit)));
    text += ` ORDER BY uploaded_at DESC LIMIT $${values.length}`;

    values.push(Math.max(0, offset));
    text += ` OFFSET $${values.length}`;

    const res = await client.query(text, values);
    return res.rows;
  }
});