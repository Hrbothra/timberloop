-- =============================================================================
-- Migration 002: Integrity Events, User Integrations, and Chatbot Persistence
-- =============================================================================

BEGIN;

-- 1. Focus Integrity Events Table (Structured, privacy-first observations)
CREATE TABLE IF NOT EXISTS focus_integrity_events (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
    session_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    event_type TEXT NOT NULL,
    confidence NUMERIC(4, 3) NOT NULL DEFAULT 1.000,
    duration_seconds NUMERIC(6, 2) NOT NULL DEFAULT 0.00,
    occurred_at TIMESTAMPTZ NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT focus_integrity_events_session_id_fk FOREIGN KEY (session_id)
        REFERENCES focus_sessions (id) ON DELETE CASCADE,
    CONSTRAINT focus_integrity_events_user_id_fk FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT focus_integrity_events_confidence_ck CHECK (confidence >= 0.000 AND confidence <= 1.000),
    CONSTRAINT focus_integrity_events_duration_ck CHECK (duration_seconds >= 0.00),
    CONSTRAINT focus_integrity_events_type_ck CHECK (event_type IN (
        'monitoring_started',
        'monitoring_stopped',
        'user_out_of_frame',
        'possible_phone',
        'possible_person',
        'possible_sleeping',
        'integrity_warning',
        'camera_temporarily_unavailable',
        'camera_restored'
    ))
);

CREATE INDEX IF NOT EXISTS focus_integrity_events_session_idx ON focus_integrity_events (session_id, occurred_at ASC);
CREATE INDEX IF NOT EXISTS focus_integrity_events_user_idx ON focus_integrity_events (user_id, occurred_at DESC);
CREATE INDEX IF NOT EXISTS focus_integrity_events_type_idx ON focus_integrity_events (event_type);

-- 2. User Integrations Table (OAuth connections like Spotify)
CREATE TABLE IF NOT EXISTS user_integrations (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
    user_id TEXT NOT NULL,
    provider TEXT NOT NULL,
    provider_account_id TEXT NOT NULL,
    display_name TEXT NOT NULL DEFAULT '',
    access_token TEXT NOT NULL,
    refresh_token TEXT,
    scope TEXT NOT NULL DEFAULT '',
    expires_at TIMESTAMPTZ,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT user_integrations_user_id_fk FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT user_integrations_provider_ck CHECK (provider IN ('spotify')),
    CONSTRAINT user_integrations_user_provider_unique UNIQUE (user_id, provider)
);

CREATE INDEX IF NOT EXISTS user_integrations_user_idx ON user_integrations (user_id);

-- 3. Chatbot Conversations Table
CREATE TABLE IF NOT EXISTS chat_conversations (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
    user_id TEXT NOT NULL,
    title TEXT NOT NULL DEFAULT 'Focus Chat',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chat_conversations_user_id_fk FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT chat_conversations_title_ck CHECK (title <> '')
);

CREATE INDEX IF NOT EXISTS chat_conversations_user_idx ON chat_conversations (user_id, updated_at DESC);

-- 4. Chatbot Messages Table
CREATE TABLE IF NOT EXISTS chat_messages (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
    conversation_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    role TEXT NOT NULL,
    content TEXT NOT NULL,
    metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chat_messages_conversation_id_fk FOREIGN KEY (conversation_id)
        REFERENCES chat_conversations (id) ON DELETE CASCADE,
    CONSTRAINT chat_messages_user_id_fk FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT chat_messages_role_ck CHECK (role IN ('user', 'assistant', 'system')),
    CONSTRAINT chat_messages_content_ck CHECK (content <> '')
);

CREATE INDEX IF NOT EXISTS chat_messages_conversation_idx ON chat_messages (conversation_id, created_at ASC);
CREATE INDEX IF NOT EXISTS chat_messages_user_idx ON chat_messages (user_id);

COMMIT;
