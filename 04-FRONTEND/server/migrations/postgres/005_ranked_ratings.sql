-- =============================================================================
-- Migration 005: Ranked matches + ELO ratings
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS ranked_matches (
    id            TEXT PRIMARY KEY,
    user_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    opponent_id   TEXT,
    outcome       TEXT NOT NULL,
    xp_delta      INTEGER NOT NULL DEFAULT 0,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ranked_matches_outcome_ck CHECK (outcome IN ('win', 'loss', 'draw'))
);

CREATE INDEX IF NOT EXISTS idx_ranked_matches_user ON ranked_matches (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS ratings (
    user_id    TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    rating     INTEGER NOT NULL DEFAULT 1000,
    wins       INTEGER NOT NULL DEFAULT 0,
    losses     INTEGER NOT NULL DEFAULT 0,
    draws      INTEGER NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT ratings_rating_nonneg CHECK (rating >= 0)
);

COMMIT;