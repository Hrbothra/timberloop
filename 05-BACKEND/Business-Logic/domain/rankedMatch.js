/**
 * Focus Forge — Ranked Match Domain Logic
 *
 * Responsibilities:
 * - Validate ranked match transitions and state
 * - Enforce ranked match rules (1v1, individual notes, common timer)
 * - Validate ranked match notes ownership and access
 * - Compute ranked match results and scoring (placeholder for policy)
 */

// We'll define the statuses and transitions
export const RANKED_MATCH_STATUSES = Object.freeze([
  'waiting_for_player1_notes',
  'waiting_for_player2_notes',
  'in_preparation',
  'in_question_phase',
  'completed'
]);

/**
 * Validate a ranked match transition.
 * Returns true if the transition is valid, throws an error otherwise.
 */
export function validateRankedMatchTransition(currentStatus, nextStatus) {
  const validTransitions = {
    'waiting_for_player1_notes': ['waiting_for_player2_notes'],
    'waiting_for_player2_notes': ['in_preparation'],
    'in_preparation': ['in_question_phase'],
    'in_question_phase': ['completed'],
    'completed': [] // terminal state
  };

  const validNext = validTransitions[currentStatus];
  if (!validNext || !validNext.includes(nextStatus)) {
    const error = new Error(`Invalid ranked match transition from ${currentStatus} to ${nextStatus}`);
    error.code = "INVALID_RANKED_MATCH_TRANSITION";
    error.statusCode = 409;
    throw error;
  }
}

/**
 * Validate that a user is a participant in a ranked match.
 */
export function validateRankedMatchParticipant(match, userId) {
  if (match.player1_id !== userId && match.player2_id !== userId) {
    const error = new Error("User is not a participant in this ranked match");
    error.code = "NOT_RANKED_MATCH_PARTICIPANT";
    error.statusCode = 403;
    throw error;
  }
}

/**
 * Validate that a user can upload notes for a ranked match.
 * Only the player whose turn it is can upload notes.
 */
export function validateNoteUploadPermission(match, userId) {
  validateRankedMatchParticipant(match, userId);

  if (match.status === 'waiting_for_player1_notes' && match.player1_id !== userId) {
    const error = new Error("It is not your turn to upload notes");
    error.code = "NOT_YOUR_TURN_TO_UPLOAD_NOTES";
    error.statusCode = 409;
    throw error;
  }

  if (match.status === 'waiting_for_player2_notes' && match.player2_id !== userId) {
    const error = new Error("It is not your turn to upload notes");
    error.code = "NOT_YOUR_TURN_TO_UPLOAD_NOTES";
    error.statusCode = 409;
    throw error;
  }

  // If the match is already past the note upload phase, disallow
  if (match.status !== 'waiting_for_player1_notes' && match.status !== 'waiting_for_player2_notes') {
    const error = new Error("Note upload phase has passed");
    error.code = "NOTE_UPLOAD_PHASE_PASSED";
    error.statusCode = 409;
    throw error;
  }
}

/**
 * Validate that a user can start the preparation phase.
 * Both players must have uploaded notes.
 */
export function validateStartPreparation(match, note1Exists, note2Exists) {
  if (match.status !== 'waiting_for_player2_notes') {
    const error = new Error("Match is not ready to start preparation");
    error.code = "MATCH_NOT_READY_FOR_PREPARATION";
    error.statusCode = 409;
    throw error;
  }

  if (!note1Exists || !note2Exists) {
    const error = new Error("Both players must upload notes before starting preparation");
    error.code = "MISSING_PLAYER_NOTES";
    error.statusCode = 409;
    throw error;
  }
}

/**
 * Validate that a user can start the question phase.
 * The preparation phase must have ended.
 */
export function validateStartQuestionPhase(match) {
  if (match.status !== 'in_preparation') {
    const error = new Error("Match is not in preparation phase");
    error.code = "MATCH_NOT_IN_PREPARATION";
    error.statusCode = 409;
    throw error;
  }

  // We assume that the preparation has ended when we are trying to start the question phase
  // In the service, we will set the preparation_ended_at when starting the question phase.
}

/**
 * Validate that a user can submit an answer.
 * The match must be in the question phase.
 */
export function validateAnswerSubmission(match) {
  if (match.status !== 'in_question_phase') {
    const error = new Error("Match is not in the question phase");
    error.code = "MATCH_NOT_IN_QUESTION_PHASE";
    error.statusCode = 409;
    throw error;
  }
}

/**
 * Validate that a user can complete the match.
 * The question phase must have ended.
 */
export function validateMatchCompletion(match) {
  if (match.status !== 'in_question_phase') {
    const error = new Error("Match is not in the question phase");
    error.code = "MATCH_NOT_IN_QUESTION_PHASE";
    error.statusCode = 409;
    throw error;
  }

  // We assume that the question phase has ended when we are trying to complete the match
  // In the service, we will set the question_phase_ended_at when completing the match.
}

/**
 * Placeholder for ranked match scoring policy.
 * This function should be replaced with the actual scoring logic when it becomes available.
 * For now, it returns a simple win/loss based on some criteria (to be defined).
 */
export function calculateRankedMatchResult({ match, player1AnswerScore, player2AnswerScore }) {
  // This is a placeholder. The actual scoring logic will depend on the question/answer phase.
  // We are persisting the raw data (answers, scores, etc.) so that the scoring can be computed later.
  // We will not implement the scoring logic here until it is defined.

  // For now, we will assume that the higher answer score wins.
  // In a real implementation, this would be more complex and based on the questions and answers.

  if (player1AnswerScore > player2AnswerScore) {
    return {
      winnerId: match.player1_id,
      loserId: match.player2_id,
      player1Score: player1AnswerScore,
      player2Score: player2AnswerScore
    };
  } else if (player2AnswerScore > player1AnswerScore) {
    return {
      winnerId: match.player2_id,
      loserId: match.player1_id,
      player1Score: player1AnswerScore,
      player2Score: player2AnswerScore
    };
  } else {
    // Draw? We'll treat as no winner for now, but the product may have a tie-breaker.
    return {
      winnerId: null,
      loserId: null,
      player1Score: player1AnswerScore,
      player2Score: player2AnswerScore
    };
  }
}

/**
 * Validate ranked match notes.
 * We can add validation for note length, content, etc. if needed.
 */
export function validateRankedMatchNotes(notes) {
  if (typeof notes !== 'string' || notes.trim() === '') {
    const error = new Error("Notes must be a non-empty string");
    error.code = "INVALID_RANKED_MATCH_NOTES";
    error.statusCode = 400;
    throw error;
  }

  // Optional: limit the length of notes
  const MAX_NOTES_LENGTH = 10000; // 10KB
  if (notes.length > MAX_NOTES_LENGTH) {
    const error = new Error(`Notes must not exceed ${MAX_NOTES_LENGTH} characters`);
    error.code = "RANKED_MATCH_NOTES_TOO_LONG";
    error.statusCode = 400;
    throw error;
  }
}