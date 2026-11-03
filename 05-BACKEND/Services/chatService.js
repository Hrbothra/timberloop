/**
 * Focus Forge — account-scoped chatbot persistence service.
 *
 * This owns conversation/message storage only. It does not implement or
 * replace the separate Python AI generation boundary.
 */

import crypto from "node:crypto";
import { chatQueries, withTransaction } from "../../06-DATABASE/Seed-Data/db.js";
import { assertString } from "../Validation/validators.js";

function serviceError(code, message, statusCode = 400) {
  const error = new Error(message);
  error.code = code;
  error.statusCode = statusCode;
  return error;
}

export const chatService = Object.freeze({
  async createConversation(userId, title = "Focus Chat") {
    if (!userId) throw serviceError("UNAUTHORIZED", "Authentication required.", 401);
    const cleanTitle = assertString(title, "title", 1, 200);
    return withTransaction(async (client) =>
      chatQueries.createConversation(client, {
        id: crypto.randomUUID(),
        userId,
        title: cleanTitle
      })
    );
  },

  async listConversations(userId) {
    if (!userId) throw serviceError("UNAUTHORIZED", "Authentication required.", 401);
    return withTransaction((client) => chatQueries.listConversations(client, userId));
  },

  async getConversation(userId, conversationId) {
    if (!userId) throw serviceError("UNAUTHORIZED", "Authentication required.", 401);
    const id = assertString(conversationId, "conversationId", 1, 200);
    return withTransaction(async (client) => {
      const conversation = await chatQueries.findConversation(client, id, userId);
      if (!conversation)
        throw serviceError("CONVERSATION_NOT_FOUND", "Conversation not found.", 404);
      const messages = await chatQueries.listMessages(client, id, userId);
      return { conversation, messages };
    });
  },

  async deleteConversation(userId, conversationId) {
    if (!userId) throw serviceError("UNAUTHORIZED", "Authentication required.", 401);
    const id = assertString(conversationId, "conversationId", 1, 200);
    return withTransaction(async (client) => {
      const deleted = await chatQueries.deleteConversation(client, id, userId);
      if (!deleted) throw serviceError("CONVERSATION_NOT_FOUND", "Conversation not found.", 404);
      return { deleted: true };
    });
  },

  async addMessage(userId, { conversationId, content }) {
    if (!userId) throw serviceError("UNAUTHORIZED", "Authentication required.", 401);
    const id = assertString(conversationId, "conversationId", 1, 200);
    const cleanContent = assertString(content, "content", 1, 20_000);
    return withTransaction(async (client) => {
      const conversation = await chatQueries.findConversation(client, id, userId);
      if (!conversation)
        throw serviceError("CONVERSATION_NOT_FOUND", "Conversation not found.", 404);
      return chatQueries.addMessage(client, {
        id: crypto.randomUUID(),
        conversationId: id,
        userId,
        role: "user",
        content: cleanContent
      });
    });
  }
});
