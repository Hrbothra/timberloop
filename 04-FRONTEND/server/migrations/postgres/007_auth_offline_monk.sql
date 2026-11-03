-- =============================================================================
-- Migration 007: Auth attempts, offline sync, monk mode
-- =============================================================================

BEGIN;

-- Auth brute-force / lockout tracking.
CREATE TABLE IF NOT EXISTS auth_attempts (
    id            TEXT PRIMARY KEY,
    email         TEXT NOT NULL,
    ip            TEXT NOT NULL,
    success       INTEGER NOT NULL DEFAULT 0 CHECK (success IN (0, 1)),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_auth_attempts_email ON auth_attempts (email, created_at);
CREATE INDEX IF NOT EXISTS idx_auth_attempts_ip ON auth_attempts (ip, created_at);

-- Offline sync log (idempotency-keyed replay of queued client writes).
CREATE TABLE IF NOT EXISTS offline_sync_logs (
    id               TEXT PRIMARY KEY,
    user_id          TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    idempotency_key  TEXT UNIQUE NOT NULL,
    client_session_id TEXT,
    status           TEXT NOT NULL DEFAULT 'pending',
    payload          TEXT NOT NULL DEFAULT '{}',
    response_payload TEXT,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT offline_sync_status_ck CHECK (status IN ('pending', 'processed', 'conflict', 'rejected'))
);
CREATE INDEX IF NOT EXISTS idx_offline_sync_logs_user ON offline_sync_logs (user_id, created_at);

-- Monk mode configuration (website-blocking intent).
CREATE TABLE IF NOT EXISTS monk_mode_configs (
    user_id          TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    enabled          BOOLEAN NOT NULL DEFAULT FALSE,
    blocked_domains  TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    focus_session_id TEXT,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT monk_mode_domains_count_ck CHECK (CARDINALITY(blocked_domains) <= 100)
);

COMMIT;