-- =============================================================================
-- Migration 004: Monk Mode website-blocking configuration foundation
-- =============================================================================

BEGIN;

-- New accounts begin with the product-defined XP balance. Existing balances
-- are intentionally preserved rather than rewritten.
ALTER TABLE user_balances ALTER COLUMN xp SET DEFAULT 250;

CREATE TABLE IF NOT EXISTS monk_mode_configs (
    user_id TEXT PRIMARY KEY,
    enabled BOOLEAN NOT NULL DEFAULT FALSE,
    blocked_domains TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    focus_session_id TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT monk_mode_user_id_fk FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT monk_mode_focus_session_fk FOREIGN KEY (focus_session_id)
        REFERENCES focus_sessions (id) ON DELETE SET NULL,
    CONSTRAINT monk_mode_domains_count_ck CHECK (CARDINALITY(blocked_domains) <= 100)
);

CREATE INDEX IF NOT EXISTS monk_mode_focus_session_idx
    ON monk_mode_configs (focus_session_id)
    WHERE focus_session_id IS NOT NULL;

COMMIT;
