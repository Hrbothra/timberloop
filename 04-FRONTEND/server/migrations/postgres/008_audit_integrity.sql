-- =============================================================================
-- Migration 008: Audit events + integrity events
-- =============================================================================

BEGIN;

-- Audit trail for sensitive actions (login, rewards, purchases, ranked).
CREATE TABLE IF NOT EXISTS audit_events (
    id         TEXT PRIMARY KEY,
    user_id    TEXT,
    event_type TEXT NOT NULL,
    ip         TEXT,
    meta       TEXT NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit_events_user ON audit_events (user_id, created_at);

-- Focus-integrity / anti-cheat events (e.g., suspicious reward claims).
CREATE TABLE IF NOT EXISTS integrity_events (
    id         TEXT PRIMARY KEY,
    user_id    TEXT,
    session_id TEXT,
    event_type TEXT NOT NULL,
    detail     TEXT NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_integrity_events_user ON integrity_events (user_id, created_at);

COMMIT;