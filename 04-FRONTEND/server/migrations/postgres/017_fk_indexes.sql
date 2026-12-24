-- =============================================================================
-- Migration 017: Missing foreign-key index for faster user deletes & lookups
-- =============================================================================

BEGIN;

CREATE INDEX IF NOT EXISTS idx_chat_messages_user_id ON chat_messages (user_id);

COMMIT;
