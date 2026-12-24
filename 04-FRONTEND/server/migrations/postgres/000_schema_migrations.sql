-- =============================================================================
-- Migration 011: Schema migrations tracking table
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS schema_migrations (
    version   INTEGER PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMIT;