/**
 * Focus Forge — chatbot persistence routes.
 */

import { requireAuthMiddleware } from "../../Middleware/authMiddleware.js";
import { chatService } from "../../Services/chatService.js";

export function registerChatRoutes(router) {
  const create = async (req, reply) => {
    await requireAuthMiddleware(req);
    const conversation = await chatService.createConversation(req.userId, req.body?.title);
    reply.status(201).send({ conversation });
  };
  router.post("/api/chat/conversations", create);
  router.post("/api/chat/conversation", create);

  const list = async (req, reply) => {
    await requireAuthMiddleware(req);
    reply.send({ conversations: await chatService.listConversations(req.userId) });
  };
  router.get("/api/chat/conversations", list);

  const get = async (req, reply) => {
    await requireAuthMiddleware(req);
    reply.send(await chatService.getConversation(req.userId, req.params.id));
  };
  router.get("/api/chat/conversations/:id", get);
  router.get("/api/chat/conversation/:id", get);

  router.delete("/api/chat/conversations/:id", async (req, reply) => {
    await requireAuthMiddleware(req);
    reply.send(await chatService.deleteConversation(req.userId, req.params.id));
  });

  const addMessage = async (req, reply) => {
    await requireAuthMiddleware(req);
    const message = await chatService.addMessage(req.userId, req.body ?? {});
    reply.status(201).send({ message });
  };
  router.post("/api/chat/messages", addMessage);
  router.post("/api/chat/message", addMessage);
}
