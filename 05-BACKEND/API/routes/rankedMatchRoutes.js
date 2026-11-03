/**
 * Focus Forge — Ranked Match Routes
 */

import { rankedMatchService } from "../../Services/rankedMatchService.js";
import { requireAuthMiddleware } from "../../Middleware/authMiddleware.js";
import { parsePagination } from "../../Validation/validators.js";

export function registerRankedMatchRoutes(router) {
  // Create a new ranked match
  router.post("/api/ranked/matches", async (req, reply) => {
    await requireAuthMiddleware(req);
    const { opponentId } = req.body ?? {};
    const result = await rankedMatchService.createMatch({
      userId: req.userId,
      opponentId
    });
    reply.send(result);
  });

  // Upload notes for a player in a ranked match
  router.post("/api/ranked/matches/:matchId/notes", async (req, reply) => {
    await requireAuthMiddleware(req);
    const { matchId } = req.params;
    const { notes } = req.body ?? {};
    const result = await rankedMatchService.uploadNotes({
      matchId,
      userId: req.userId,
      notes
    });
    reply.send(result);
  });

  // Start the preparation phase
  router.post("/api/ranked/matches/:matchId/preparation", async (req, reply) => {
    await requireAuthMiddleware(req);
    const { matchId } = req.params;
    const result = await rankedMatchService.startPreparation({
      matchId,
      userId: req.userId
    });
    reply.send(result);
  });

  // Start the question phase
  router.post("/api/ranked/matches/:matchId/question", async (req, reply) => {
    await requireAuthMiddleware(req);
    const { matchId } = req.params;
    const result = await rankedMatchService.startQuestionPhase({
      matchId,
      userId: req.userId
    });
    reply.send(result);
  });

  // Submit an answer
  router.post("/api/ranked/matches/:matchId/answer", async (req, reply) => {
    await requireAuthMiddleware(req);
    const { matchId } = req.params;
    const { questionText, answerText, answerScore } = req.body ?? {};
    const result = await rankedMatchService.submitAnswer({
      matchId,
      userId: req.userId,
      questionText,
      answerText,
      answerScore
    });
    reply.send(result);
  });

  // Get a ranked match by ID
  router.get("/api/ranked/matches/:matchId", async (req, reply) => {
    await requireAuthMiddleware(req);
    const { matchId } = req.params;
    const result = await rankedMatchService.getMatch({
      matchId,
      userId: req.userId
    });
    reply.send(result);
  });

  // List ranked matches for a user
  router.get("/api/ranked/matches", async (req, reply) => {
    await requireAuthMiddleware(req);
    const { limit, offset, status } = parsePagination(req.query);
    const result = await rankedMatchService.listMatches({
      userId: req.userId,
      options: { limit, offset, status }
    });
    reply.send(result);
  });
}