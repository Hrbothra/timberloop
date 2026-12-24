-- =============================================================================
-- Migration 016: Two-Factor Authentication (TOTP) & Phone OTP verification
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS user_mfa (
    user_id            TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    totp_secret        TEXT,
    totp_pending_secret TEXT,
    totp_enabled        INTEGER NOT NULL DEFAULT 0 CHECK (totp_enabled IN (0, 1)),
    backup_codes_json  TEXT NOT NULL DEFAULT '[]',
    phone_number       TEXT,
    phone_verified_at  TIMESTAMPTZ,
    updated_at         TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS phone_otps (
    id           TEXT PRIMARY KEY,
    user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    phone_number TEXT NOT NULL,
    otp_hash     TEXT NOT NULL,
    attempts     INTEGER NOT NULL DEFAULT 0,
    expires_at   TIMESTAMPTZ NOT NULL,
    consumed_at  TIMESTAMPTZ,
    created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_phone_otps_user_created ON phone_otps (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_phone_otps_expiry ON phone_otps (expires_at) WHERE consumed_at IS NULL;

COMMIT;
