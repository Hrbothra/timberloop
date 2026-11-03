/**
 * Focus Forge — Ranked Match Answers Queries
 */

export const rankedMatchAnswersQueries = Object.freeze({
  async createAnswer(client, answer) {
    const text = `
      INSERT INTO ranked_match_answers (
        id, match_id, user_id, question_text, answer_text, answer_score, submitted_at
      )
      VALUES (
        $1, $2, $3, $4, $5, $6, $7
      )
      RETURNING *
    `;
    const values = [
      answer.id,
      answer.matchId,
      answer.userId,
      answer.questionText,
      answer.answerText,
      answer.answerScore,
      answer.submittedAt
    ];
    const res = await client.query(text, values);
    return res.rows[0];
  },

  async findAnswerByMatchAndUser(client, matchId, userId) {
    const text = `
      SELECT * FROM ranked_match_answers
      WHERE match_id = $1 AND user_id = $2
      LIMIT 1
    `;
    const res = await client.query(text, [matchId, userId]);
    return res.rows[0] ?? null;
  },

  async updateAnswer(client, answerId, fields) {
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
      else if (field === "questionText") columnName = "question_text";
      else if (field === "answerText") columnName = "answer_text";
      else if (field === "answerScore") columnName = "answer_score";
      else if (field === "submittedAt") columnName = "submitted_at";
      else {
        throw new Error(`Unknown field: ${field}`);
      }

      return `${columnName} = $${index + 2}`;
    }).join(", ");

    const text = `
      UPDATE ranked_match_answers
      SET ${setClauses}
      WHERE id = $1
      RETURNING *
    `;

    const values = [answerId, ...fieldsList.map(field => {
      let value = fields[field];
      // No need to JSON.stringify for these fields
      return value;
    })];

    const res = await client.query(text, values);
    return res.rows[0];
  },

  async deleteAnswer(client, matchId, userId) {
    const text = `
      DELETE FROM ranked_match_answers
      WHERE match_id = $1 AND user_id = $2
      RETURNING id
    `;
    const res = await client.query(text, [matchId, userId]);
    return res.rowCount > 0;
  },

  async listAnswersByMatch(client, matchId) {
    const text = `
      SELECT * FROM ranked_match_answers
      WHERE match_id = $1
      ORDER BY submitted_at ASC
    `;
    const res = await client.query(text, [matchId]);
    return res.rows;
  },

  async listAnswersByUser(client, userId, { limit = 20, offset = 0 } = {}) {
    let text = `
      SELECT * FROM ranked_match_answers
      WHERE user_id = $1
    `;
    const values = [userId];

    values.push(Math.max(1, Math.min(100, limit)));
    text += ` ORDER BY submitted_at DESC LIMIT $${values.length}`;

    values.push(Math.max(0, offset));
    text += ` OFFSET $${values.length}`;

    const res = await client.query(text, values);
    return res.rows;
  }
});