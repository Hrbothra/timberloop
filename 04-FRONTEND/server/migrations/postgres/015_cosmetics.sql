-- =============================================================================
-- Migration 015: Cosmetic titles (spend cosmetic_currency)
-- =============================================================================

BEGIN;

ALTER TABLE accounts ADD COLUMN IF NOT EXISTS equipped_cosmetic TEXT;

CREATE TABLE IF NOT EXISTS cosmetic_purchases (
    id         TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    item_id    TEXT NOT NULL,
    item_name  TEXT NOT NULL,
    cost       INTEGER NOT NULL CHECK (cost >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT cosmetic_purchases_unique UNIQUE (user_id, item_id)
);

CREATE INDEX IF NOT EXISTS idx_cosmetic_purchases_user ON cosmetic_purchases (user_id, created_at DESC);

COMMIT;
