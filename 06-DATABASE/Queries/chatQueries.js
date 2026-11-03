/**
 * Focus Forge — Chatbot Persistence & Conversation Deletion Queries
 */

export const chatQueries = Object.freeze({
  async createConversation(dbOrClient, { id, userId, title = "Focus Chat" }) {
    const res = await dbOrClient.query(
      `
      INSERT INTO chat_conversations (id, user_id, title)
      VALUES (COALESCE($1, gen_random_uuid()::TEXT), $2, $3)
      RETURNING *
      `,
      [id || null, userId, title]
    );
    return res.rows[0] ?? null;
  },

  async listConversations(dbOrClient, userId) {
    const res = await dbOrClient.query(
      `
      SELECT c.*, 
        (SELECT COUNT(*)::INTEGER FROM chat_messages m WHERE m.conversation_id = c.id) as message_count,
        (SELECT MAX(created_at) FROM chat_messages m WHERE m.conversation_id = c.id) as last_message_at
      FROM chat_conversations c
      WHERE c.user_id = $1
      ORDER BY c.updated_at DESC
      `,
      [userId]
    );
    return res.rows;
  },

  async findConversation(dbOrClient, conversationId, userId) {
    const res = await dbOrClient.query(
      `
      SELECT *
      FROM chat_conversations
      WHERE id = $1 AND user_id = $2
      LIMIT 1
      `,
      [conversationId, userId]
    );
    return res.rows[0] ?? null;
  },

  async deleteConversation(dbOrClient, conversationId, userId) {
    const res = await dbOrClient.query(
      `
      DELETE FROM chat_conversations
      WHERE id = $1 AND user_id = $2
      RETURNING id
      `,
      [conversationId, userId]
    );
    return res.rowCount > 0;
  },

  async addMessage(dbOrClient, { id, conversationId, userId, role, content, metadata = {} }) {
    const res = await dbOrClient.query(
      `
      INSERT INTO chat_messages (id, conversation_id, user_id, role, content, metadata)
      VALUES (COALESCE($1, gen_random_uuid()::TEXT), $2, $3, $4, $5, $6)
      RETURNING *
      `,
      [id || null, conversationId, userId, role, content, JSON.stringify(metadata)]
    );
    // Update conversation timestamp
    await dbOrClient.query(`UPDATE chat_conversations SET updated_at = NOW() WHERE id = $1`, [
      conversationId
    ]);
    return res.rows[0] ?? null;
  },

  async listMessages(dbOrClient, conversationId, userId) {
    const res = await dbOrClient.query(
      `
      SELECT m.*
      FROM chat_messages m
      JOIN chat_conversations c ON c.id = m.conversation_id
      WHERE m.conversation_id = $1 AND c.user_id = $2
      ORDER BY m.created_at ASC
      `,
      [conversationId, userId]
    );
    return res.rows;
  }
});
