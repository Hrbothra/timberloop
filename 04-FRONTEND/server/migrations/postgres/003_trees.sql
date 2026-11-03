-- =============================================================================
-- Migration 003: Forest trees
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS trees (
    id             TEXT PRIMARY KEY,
    session_id     TEXT REFERENCES focus_sessions(id) ON DELETE SET NULL,
    user_id        TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    species_id     TEXT NOT NULL DEFAULT 'oak',
    stage          TEXT NOT NULL DEFAULT 'sapling',
    position_x     DOUBLE PRECISION NOT NULL DEFAULT 0,
    position_y     DOUBLE PRECISION NOT NULL DEFAULT 0,
    position_z     DOUBLE PRECISION NOT NULL DEFAULT 0,
    rotation_y     DOUBLE PRECISION NOT NULL DEFAULT 0,
    scale          DOUBLE PRECISION NOT NULL DEFAULT 1,
    seed           INTEGER NOT NULL DEFAULT 1,
    alive          BOOLEAN NOT NULL DEFAULT TRUE,
    focus_minutes  INTEGER NOT NULL DEFAULT 0,
    planted_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT trees_stage_ck CHECK (
        stage IN ('sapling', 'bush', 'shrub', 'small', 'mature')
    )
);

CREATE INDEX IF NOT EXISTS idx_trees_user_planted ON trees (user_id, planted_at DESC);
CREATE INDEX IF NOT EXISTS idx_trees_user_session ON trees (user_id, session_id);
CREATE INDEX IF NOT EXISTS idx_trees_stage ON trees (stage);
CREATE INDEX IF NOT EXISTS idx_trees_species ON trees (species_id);

COMMIT;