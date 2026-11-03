-- =============================================================================
-- Migration 002: Sessions + focus sessions
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS sessions (
    id          TEXT PRIMARY KEY,
    user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash  TEXT NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    expires_at  TIMESTAMPTZ NOT NULL,
    revoked_at  TIMESTAMPTZ,
    CONSTRAINT sessions_token_hash_ck CHECK (token_hash ~ '^[0-9a-f]{64}$'),
    CONSTRAINT sessions_expiration_ck CHECK (
        expires_at > created_at
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions (token_hash);
CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions (user_id);
CREATE INDEX IF NOT EXISTS idx_sessions_expires_at ON sessions (expires_at);
CREATE INDEX IF NOT EXISTS idx_sessions_active_user ON sessions (user_id) WHERE revoked_at IS NULL;

CREATE TABLE IF NOT EXISTS focus_sessions (
    id                     TEXT PRIMARY KEY,
    user_id                TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    mode                   TEXT NOT NULL DEFAULT 'pomodoro',
    phase                  TEXT NOT NULL DEFAULT 'focus',
    status                 TEXT NOT NULL DEFAULT 'running',
    outcome                TEXT,
    failure_reason         TEXT,
    started_at             TIMESTAMPTZ NOT NULL,
    ended_at               TIMESTAMPTZ,
    last_active_at         TIMESTAMPTZ NOT NULL,
    paused_at              TIMESTAMPTZ,
    active_focus_seconds   BIGINT NOT NULL DEFAULT 0,
    paused_seconds         BIGINT NOT NULL DEFAULT 0,
    pause_count            INTEGER NOT NULL DEFAULT 0,
    requested_focus_seconds INTEGER NOT NULL,
    timer                  JSONB NOT NULL DEFAULT '{}'::jsonb,
    policy                 JSONB NOT NULL DEFAULT '{}'::jsonb,
    reward_eligible        BOOLEAN NOT NULL DEFAULT FALSE,
    server_authoritative   BOOLEAN NOT NULL DEFAULT TRUE,
    schema_version         INTEGER NOT NULL DEFAULT 1,
    xp_awarded             INTEGER NOT NULL DEFAULT 0 CHECK (xp_awarded >= 0),
    cosmetic_awarded       INTEGER NOT NULL DEFAULT 0 CHECK (cosmetic_awarded >= 0),
    created_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at             TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT focus_sessions_status_ck CHECK (
        status IN ('running', 'paused', 'completed', 'failed')
    ),
    CONSTRAINT focus_sessions_active_focus_seconds_ck CHECK (active_focus_seconds >= 0),
    CONSTRAINT focus_sessions_paused_seconds_ck CHECK (paused_seconds >= 0),
    CONSTRAINT focus_sessions_pause_count_ck CHECK (pause_count >= 0),
    CONSTRAINT focus_sessions_requested_focus_seconds_ck CHECK (requested_focus_seconds > 0),
    CONSTRAINT focus_sessions_timer_object_ck CHECK (jsonb_typeof(timer) = 'object'),
    CONSTRAINT focus_sessions_policy_object_ck CHECK (jsonb_typeof(policy) = 'object'),
    CONSTRAINT focus_sessions_schema_version_ck CHECK (schema_version > 0)
);

CREATE INDEX IF NOT EXISTS idx_focus_sessions_user_status ON focus_sessions (user_id, status);
CREATE INDEX IF NOT EXISTS idx_focus_sessions_user_started ON focus_sessions (user_id, started_at DESC);
CREATE INDEX IF NOT EXISTS idx_focus_sessions_active ON focus_sessions (user_id, started_at) WHERE status IN ('running', 'paused');

COMMIT;