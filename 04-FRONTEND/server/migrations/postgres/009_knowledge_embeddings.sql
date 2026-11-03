-- =============================================================================
-- Migration 009: Knowledge embeddings
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS knowledge_embeddings (
    id         TEXT PRIMARY KEY,
    content    TEXT NOT NULL,
    embedding  TEXT, -- JSON array of floats (stored as text for pgvector fallback)
    metadata   TEXT NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

COMMIT;