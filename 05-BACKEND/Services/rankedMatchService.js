/**
 * Focus Forge — Ranked Match Service
 *
 * Responsibilities:
 * - Create ranked 1v1 matches
 * - Handle note uploads for each player
 * - Manage match phases (preparation, question, completion)
 * - Process answer submissions
 * - Determine match winner and update rankings
 * - Ensure concurrency protection and idempotency where applicable
 */

import crypto from "node:crypto";
import { withTransaction } from "../../06-DATABASE/Seed-Data/db.js";
import { rankedMatchQueries } from "../../06-DATABASE/Queries/rankedMatches.js";
import { rankedMatchNotesQueries } from "../../06-DATABASE/Queries/rankedMatchNotes.js";
import { rankedMatchAnswersQueries } from "../../06-DATABASE/Queries/rankedMatchAnswers.js";
import {
  validateRankedMatchParticipant,
  validateNoteUploadPermission,
  validateStartPreparation,
  validateStartQuestionPhase,
  validateAnswerSubmission,
  validateRankedMatchNotes,
  calculateRankedMatchResult
} from "../Business-Logic/domain/rankedMatch.js";
import { domainEventBus } from "./domainEventsService.js";
import { eventForRankedMatchCompleted } from "../Business-Logic/domain/events.js";

function createServiceError(code, message, statusCode = 400) {
  const error = new Error(message);
  error.code = code;
  error.statusCode = statusCode;
  return error;
}

export const rankedMatchService = Object.freeze({
  /**
   * Create a new ranked match between two players.
   * The match starts in 'waiting_for_player1_notes' state.
   * The first player to upload notes is the one who created the match? Or we need to decide.
   * For simplicity, we let the creator be player1 and the opponent be player2.
   * The match creation does not require notes yet.
   */
  async createMatch({ userId, opponentId }) {
    if (!userId) throw createServiceError("UNAUTHORIZED", "User authentication is required.", 401);
    if (!opponentId) throw createServiceError("INVALID_OPPONENT_ID", "Opponent ID is required.", 400);
    if (userId === opponentId) throw createServiceError("INVALID_OPPONENT_ID", "User cannot play against themselves.", 400);

    // Verify that both users exist (optional, but we can do it in the query or here)
    // We'll rely on the foreign key constraint in the database.

    return withTransaction(async (client) => {
      const matchId = crypto.randomUUID();
      const match = {
        id: matchId,
        player1Id: userId,
        player2Id: opponentId,
        status: 'waiting_for_player1_notes',
        createdAt: new Date().toISOString(),
        startedAt: null,
        preparationStartedAt: null,
        preparationEndedAt: null,
        questionPhaseStartedAt: null,
        questionPhaseEndedAt: null,
        completedAt: null,
        winnerId: null,
        loserId: null,
        matchMetadata: {}
      };

      const createdMatch = await rankedMatchQueries.createMatch(client, match);

      // Emit a domain event for match creation if needed
      // We'll skip for now to keep it simple.

      return { match: createdMatch };
    });
  },

  /**
   * Upload notes for a player in a ranked match.
   * The user must be the one whose turn it is to upload notes.
   */
  async uploadNotes({ matchId, userId, notes }) {
    if (!userId) throw createServiceError("UNAUTHORIZED", "User authentication is required.", 401);
    if (!matchId) throw createServiceError("INVALID_MATCH_ID", "Match ID is required.", 400);
    if (!notes) throw createServiceError("INVALID_NOTES", "Notes are required.", 400);

    return withTransaction(async (client) => {
      // 1. Get the match
      const match = await rankedMatchQueries.findMatchByIdWithPlayer(client, matchId, userId);
      if (!match) {
        throw createServiceError("MATCH_NOT_FOUND", "Match not found or access denied.", 404);
      }

      // 2. Validate that the user can upload notes at this time
      validateNoteUploadPermission(match, userId);
      validateRankedMatchNotes(notes);

      // 3. Check if notes already exist for this user in this match (should not happen due to unique constraint, but we check)
      const existingNote = await rankedMatchNotesQueries.findMatchNoteByMatchAndUser(client, matchId, userId);
      if (existingNote) {
        throw createServiceError("NOTES_ALREADY_UPLOADED", "You have already uploaded notes for this match.", 409);
      }

      // 4. Create the notes
      const noteId = crypto.randomUUID();
      const note = {
        id: noteId,
        matchId,
        userId,
        notes,
        uploadedAt: new Date().toISOString()
      };

      const createdNote = await rankedMatchNotesQueries.createMatchNote(client, note);

      // 5. Update the match status if both players have now uploaded notes
      const note1Exists = await rankedMatchNotesQueries.findMatchNoteByMatchAndUser(client, matchId, match.player1_id);
      const note2Exists = await rankedMatchNotesQueries.findMatchNoteByMatchAndUser(client, matchId, match.player2_id);

      let newStatus = match.status;
      if (note1Exists && note2Exists) {
        // Both players have uploaded notes, so we can start the preparation phase
        newStatus = 'in_preparation';
        // We will set the preparation_started_at when the service is called to start preparation?
        // Actually, we can start the preparation automatically here, or we can wait for a explicit start.
        // According to the flow, after both players upload notes, the common timer starts (preparation starts).
        // So we will set the status to 'in_preparation' and set the started_at (which is the preparation start).
        // We'll update the match accordingly.
      }

      // If we are changing the status, update the match
      if (newStatus !== match.status) {
        await rankedMatchQueries.updateMatch(client, matchId, {
          status: newStatus,
          startedAt: newStatus === 'in_preparation' ? new Date().toISOString() : null
        });
      }

      // 6. Fetch the updated match
      const updatedMatch = await rankedMatchQueries.findMatchById(client, matchId);

      // 7. Emit domain events if needed
      // We'll skip for now.

      return { match: updatedMatch, note: createdNote };
    });
  },

  /**
   * Start the preparation phase.
   * This is called after both players have uploaded notes.
   * In our current flow, we automatically start the preparation when both notes are uploaded.
   * We can keep this method for explicit control if needed.
   */
  async startPreparation({ matchId, userId }) {
    if (!userId) throw createServiceError("UNAUTHORIZED", "User authentication is required.", 401);
    if (!matchId) throw createServiceError("INVALID_MATCH_ID", "Match ID is required.", 400);

    return withTransaction(async (client) => {
      const match = await rankedMatchQueries.findMatchByIdWithPlayer(client, matchId, userId);
      if (!match) {
        throw createServiceError("MATCH_NOT_FOUND", "Match not found or access denied.", 404);
      }

      // Validate that the user is a participant
      validateRankedMatchParticipant(match, userId);

      // Validate that we can start preparation
      const note1Exists = await rankedMatchNotesQueries.findMatchNoteByMatchAndUser(client, matchId, match.player1_id);
      const note2Exists = await rankedMatchNotesQueries.findMatchNoteByMatchAndUser(client, matchId, match.player2_id);
      validateStartPreparation(match, !!note1Exists, !!note2Exists);

      // Update the match to set the preparation_started_at (if not already set) and status
      // Note: In our uploadNotes, we already set the status to 'in_preparation' and startedAt when both notes are uploaded.
      // So we might not need to do anything here, but we'll update the preparationStartedAt if it's not set.
      const updates = {};
      if (!match.preparation_started_at) {
        updates.preparationStartedAt = new Date().toISOString();
      }
      // We don't change the status because it's already 'in_preparation' from uploadNotes.

      if (Object.keys(updates).length > 0) {
        await rankedMatchQueries.updateMatch(client, matchId, updates);
      }

      const updatedMatch = await rankedMatchQueries.findMatchById(client, matchId);
      return { match: updatedMatch };
    });
  },

  /**
   * Start the question phase.
   * This is called after the preparation phase has ended.
   */
  async startQuestionPhase({ matchId, userId }) {
    if (!userId) throw createServiceError("UNAUTHORIZED", "User authentication is required.", 401);
    if (!matchId) throw createServiceError("INVALID_MATCH_ID", "Match ID is required.", 400);

    return withTransaction(async (client) => {
      const match = await rankedMatchQueries.findMatchByIdWithPlayer(client, matchId, userId);
      if (!match) {
        throw createServiceError("MATCH_NOT_FOUND", "Match not found or access denied.", 404);
      }

      // Validate that the user is a participant
      validateRankedMatchParticipant(match, userId);

      // Validate that we can start the question phase
      validateStartQuestionPhase(match);

      // Update the match to set the question_phase_started_at and status
      const updates = {
        status: 'in_question_phase',
        questionPhaseStartedAt: new Date().toISOString()
      };

      await rankedMatchQueries.updateMatch(client, matchId, updates);

      const updatedMatch = await rankedMatchQueries.findMatchById(client, matchId);
      return { match: updatedMatch };
    });
  },

  /**
   * Submit an answer for a player in the question phase.
   * We store the answer text, the question text (which we assume is provided by the caller),
   * and the answer score (which we assume is provided by the caller, to be determined by the question system).
   */
  async submitAnswer({ matchId, userId, questionText, answerText, answerScore }) {
    if (!userId) throw createServiceError("UNAUTHORIZED", "User authentication is required.", 401);
    if (!matchId) throw createServiceError("INVALID_MATCH_ID", "Match ID is required.", 400);
    if (!questionText) throw createServiceError("INVALID_QUESTION_TEXT", "Question text is required.", 400);
    if (!answerText) throw createServiceError("INVALID_ANSWER_TEXT", "Answer text is required.", 400);
    if (typeof answerScore !== 'number') throw createServiceError("INVALID_ANSWER_SCORE", "Answer score must be a number.", 400);

    return withTransaction(async (client) => {
      // 1. Get the match
      const match = await rankedMatchQueries.findMatchByIdWithPlayer(client, matchId, userId);
      if (!match) {
        throw createServiceError("MATCH_NOT_FOUND", "Match not found or access denied.", 404);
      }

      // 2. Validate that the user can submit an answer at this time
      validateAnswerSubmission(match);

      // 3. Check if the user has already submitted an answer for this match (should not happen due to unique constraint)
      const existingAnswer = await rankedMatchAnswersQueries.findAnswerByMatchAndUser(client, matchId, userId);
      if (existingAnswer) {
        throw createServiceError("ANSWER_ALREADY_SUBMITTED", "You have already submitted an answer for this match.", 409);
      }

      // 4. Create the answer
      const answerId = crypto.randomUUID();
      const answer = {
        id: answerId,
        matchId,
        userId,
        questionText,
        answerText,
        answerScore,
        submittedAt: new Date().toISOString()
      };

      const createdAnswer = await rankedMatchAnswersQueries.createAnswer(client, answer);

      // 5. Check if both players have submitted their answers
      const answer1 = await rankedMatchAnswersQueries.findAnswerByMatchAndUser(client, matchId, match.player1_id);
      const answer2 = await rankedMatchAnswersQueries.findAnswerByMatchAndUser(client, matchId, match.player2_id);

      if (answer1 && answer2) {
        // Both players have submitted answers, we can end the question phase and complete the match
        const newStatus = 'completed';
        // We will set the completed_at and determine the winner based on the answers.
        // We'll do that in a separate step to keep the transaction atomic? We can do it here.
        // We'll calculate the match result using the domain logic.
        // We need to get the full answers for both players to compute the result.
        // We'll fetch the answers again (we already have them in answer1 and answer2, but we need to make sure they are not null).
        // We'll use the domain logic to calculate the result.
        const matchResult = calculateRankedMatchResult({
          match,
          player1AnswerScore: answer1.answer_score,
          player2AnswerScore: answer2.answer_score
        });

        // Update the match to set the winner, loser, completed_at, and status
        await rankedMatchQueries.updateMatch(client, matchId, {
          status: newStatus,
          completedAt: new Date().toISOString(),
          winnerId: matchResult.winnerId,
          loserId: matchResult.loserId
          // We are not storing the answer scores in the match table, but we have them in the answers table.
          // We can store them in the match metadata if needed, but we are not required to.
          // We'll leave it to the answers table.
        });
      }

      // 6. Fetch the updated match
      const updatedMatch = await rankedMatchQueries.findMatchById(client, matchId);

      // 7. Emit domain events if needed
      // If the match is completed, we emit a domain event.
      if (updatedMatch && updatedMatch.status === 'completed') {
        const matchEvent = eventForRankedMatchCompleted({
          match: updatedMatch,
          answer1,
          answer2
        });
        await domainEventBus.recordAndDispatch(client, matchEvent);
      }

      return { match: updatedMatch, answer: createdAnswer };
    });
  },

  /**
   * Get a ranked match by ID.
   */
  async getMatch({ matchId, userId }) {
    if (!userId) throw createServiceError("UNAUTHORIZED", "User authentication is required.", 401);
    if (!matchId) throw createServiceError("INVALID_MATCH_ID", "Match ID is required.", 400);

    return withTransaction(async (client) => {
      const match = await rankedMatchQueries.findMatchByIdWithPlayer(client, matchId, userId);
      if (!match) {
        throw createServiceError("MATCH_NOT_FOUND", "Match not found or access denied.", 404);
      }
      return { match };
    });
  },

  /**
   * List ranked matches for a user.
   */
  async listMatches({ userId, options = {} }) {
    if (!userId) throw createServiceError("UNAUTHORIZED", "User authentication is required.", 401);

    return withTransaction(async (client) => {
      const matches = await rankedMatchQueries.listMatchesByUser(client, userId, options);
      return { matches };
    });
  }
});