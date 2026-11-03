-- =============================================================================
-- Migration 004: Shop purchases
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS shop_purchases (
    id               TEXT PRIMARY KEY,
    user_id          TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    item_id          TEXT NOT NULL,
    item_name        TEXT NOT NULL,
    cost             INTEGER NOT NULL CHECK (cost >= 0),
    currency         TEXT NOT NULL DEFAULT 'xp',
    idempotency_key  TEXT UNIQUE,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT purchases_currency_ck CHECK (currency IN ('xp', 'cosmetics'))
);

CREATE INDEX IF NOT EXISTS idx_shop_purchases_user ON shop_purchases (user_id, created_at DESC);

COMMIT;