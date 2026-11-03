-- =============================================================================
-- Migration 001: Identity + focus economy (users, accounts)
-- =============================================================================

BEGIN;

CREATE TABLE IF NOT EXISTS users (
    id            TEXT PRIMARY KEY,
    email         TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    username      TEXT NOT NULL,
    created_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT users_email_normalized_ck CHECK (
        email = LOWER(email)
        AND email <> ''
        AND CHAR_LENGTH(email) <= 254
    ),
    CONSTRAINT users_password_hash_not_empty_ck CHECK (password_hash <> ''),
    CONSTRAINT users_username_not_empty_ck CHECK (
        username = BTRIM(username)
        AND username <> ''
    )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON users (email);
CREATE INDEX IF NOT EXISTS idx_users_created_at ON users (created_at DESC);

CREATE TABLE IF NOT EXISTS accounts (
    id                TEXT PRIMARY KEY,
    user_id           TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    email             TEXT NOT NULL,
    username          TEXT NOT NULL,
    xp                INTEGER NOT NULL DEFAULT 0 CHECK (xp >= 0),
    cosmetic_currency INTEGER NOT NULL DEFAULT 0 CHECK (cosmetic_currency >= 0),
    wither            INTEGER NOT NULL DEFAULT 0 CHECK (wither >= 0 AND wither <= 100),
    daily_xp          INTEGER NOT NULL DEFAULT 0 CHECK (daily_xp >= 0),
    created_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at        TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT accounts_user_id_unique UNIQUE (user_id)
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_accounts_email ON accounts (email);
CREATE INDEX IF NOT EXISTS idx_accounts_xp ON accounts (xp DESC);

COMMIT;