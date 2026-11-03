-- =============================================================================
-- Migration 005: Ranked Match Foundation
-- =============================================================================

BEGIN;

-- Ranked Matches Table
CREATE TABLE IF NOT EXISTS ranked_matches (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
    player1_id TEXT NOT NULL,
    player2_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'waiting_for_player1_notes', -- waiting_for_player1_notes, waiting_for_player2_notes, in_preparation, in_question_phase, completed
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    started_at TIMESTAMPTZ, -- when both players have uploaded notes and the common timer starts (preparation starts)
    preparation_started_at TIMESTAMPTZ, -- when the preparation phase starts
    preparation_ended_at TIMESTAMPTZ, -- when the preparation phase ends and question phase starts
    question_phase_started_at TIMESTAMPTZ,
    question_phase_ended_at TIMESTAMPTZ,
    completed_at TIMESTAMPTZ,
    winner_id TEXT, -- user_id of the winner
    loser_id TEXT, -- user_id of the loser
    match_metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    CONSTRAINT ranked_matches_player1_id_fk FOREIGN KEY (player1_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT ranked_matches_player2_id_fk FOREIGN KEY (player2_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT ranked_matches_winner_id_fk FOREIGN KEY (winner_id)
        REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT ranked_matches_loser_id_fk FOREIGN KEY (loser_id)
        REFERENCES users (id) ON DELETE SET NULL,
    CONSTRAINT ranked_matches_players_not_equal CHECK (player1_id <> player2_id),
    CONSTRAINT ranked_matches_winner_loser_not_equal CHECK (winner_id IS NULL OR loser_id IS NULL OR winner_id <> loser_id),
    CONSTRAINT ranked_matches_status_ck CHECK (
        status IN (
            'waiting_for_player1_notes',
            'waiting_for_player2_notes',
            'in_preparation',
            'in_question_phase',
            'completed'
        )
    )
);

CREATE INDEX IF NOT EXISTS ranked_matches_player1_id_idx ON ranked_matches (player1_id);
CREATE INDEX IF NOT EXISTS ranked_matches_player2_id_idx ON ranked_matches (player2_id);
CREATE INDEX IF NOT EXISTS ranked_matches_winner_id_idx ON ranked_matches (winner_id);
CREATE INDEX IF NOT EXISTS ranked_matches_loser_id_idx ON ranked_matches (loser_id);
CREATE INDEX IF NOT EXISTS ranked_matches_status_idx ON ranked_matches (status);
CREATE INDEX IF NOT EXISTS ranked_matches_created_at_idx ON ranked_matches (created_at DESC);

-- Ranked Match Notes Table
CREATE TABLE IF NOT EXISTS ranked_match_notes (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
    match_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    notes TEXT NOT NULL,
    uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ranked_match_notes_match_id_fk FOREIGN KEY (match_id)
        REFERENCES ranked_matches (id) ON DELETE CASCADE,
    CONSTRAINT ranked_match_notes_user_id_fk FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT ranked_match_notes_match_user_unique UNIQUE (match_id, user_id)
);

CREATE INDEX IF NOT EXISTS ranked_match_notes_match_id_idx ON ranked_match_notes (match_id);
CREATE INDEX IF NOT EXISTS ranked_match_notes_user_id_idx ON ranked_match_notes (user_id);
CREATE INDEX IF NOT EXISTS ranked_match_notes_uploaded_at_idx ON ranked_match_notes (uploaded_at DESC);

-- Ranked Match Answers Table
CREATE TABLE IF NOT EXISTS ranked_match_answers (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
    match_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    question_text TEXT NOT NULL,
    answer_text TEXT NOT NULL,
    answer_score INTEGER NOT NULL DEFAULT 0,
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ranked_match_answers_match_id_fk FOREIGN KEY (match_id)
        REFERENCES ranked_matches (id) ON DELETE CASCADE,
    CONSTRAINT ranked_match_answers_user_id_fk FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT ranked_match_answers_match_user_unique UNIQUE (match_id, user_id)
);

CREATE INDEX IF NOT EXISTS ranked_match_answers_match_id_idx ON ranked_match_answers (match_id);
CREATE INDEX IF NOT EXISTS ranked_match_answers_user_id_idx ON ranked_match_answers (user_id);
CREATE INDEX IF NOT EXISTS ranked_match_answers_submitted_at_idx ON ranked_match_answers (submitted_at DESC);

COMMIT;