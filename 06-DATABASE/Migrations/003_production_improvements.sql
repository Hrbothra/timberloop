-- =============================================================================
-- Migration 003: Production-Ready Database Improvements
-- =============================================================================
-- This migration adds production-ready improvements to make the database
-- genuinely ready for production use, including:
-- - Enhanced constraints for data integrity
-- - Improved indexes for query performance
-- - Better transaction safety
-- - Production-ready idempotency handling
-- - Enhanced concurrency protection (only where actually used)

BEGIN;

-- =============================================================================
-- Enhance focus_sessions table with better constraints
-- =============================================================================

-- Add constraint to ensure active focus seconds doesn't exceed requested focus seconds
ALTER TABLE focus_sessions
ADD CONSTRAINT focus_sessions_active_focus_limited_ck 
CHECK (active_focus_seconds <= requested_focus_seconds);

-- A time-relative paused-seconds check would require NOW(), which PostgreSQL
-- rejects in immutable CHECK constraints and would make active rows unstable.
-- The focus state machine validates paused-time accounting transactionally.

-- Add constraint to ensure pause count is reasonable
ALTER TABLE focus_sessions
ADD CONSTRAINT focus_sessions_pause_count_reasonable_ck 
CHECK (pause_count <= 10); -- Reasonable upper limit for pause count

-- Add constraint to ensure outcome is only set when status is completed or failed
ALTER TABLE focus_sessions
ADD CONSTRAINT focus_sessions_outcome_consistency_ck 
CHECK (
    (outcome IS NULL AND status IN ('running', 'paused')) OR
    (outcome IS NOT NULL AND status IN ('completed', 'failed'))
);

-- Add constraint to ensure failure_reason is only set when status is failed
ALTER TABLE focus_sessions
ADD CONSTRAINT focus_sessions_failure_reason_consistency_ck 
CHECK (
    (failure_reason IS NULL AND status <> 'failed') OR
    (failure_reason IS NOT NULL AND status = 'failed')
);

-- Add constraint to ensure reward_eligible is only true when status is completed
ALTER TABLE focus_sessions
ADD CONSTRAINT focus_sessions_reward_eligible_consistency_ck 
CHECK (
    (reward_eligible = FALSE) OR
    (reward_eligible = TRUE AND status = 'completed')
);

-- =============================================================================
-- Enhance saplings table with better constraints
-- =============================================================================

-- Add constraint to ensure alive flag is consistent with stage
-- (Mature trees must be alive; non-mature trees can be alive or dead)
ALTER TABLE saplings
ADD CONSTRAINT saplings_alive_consistency_ck 
CHECK (
    (stage = 'mature' AND alive = TRUE) OR
    (stage <> 'mature')
);

-- Add constraint to ensure focus_minutes is non-negative
ALTER TABLE saplings
ADD CONSTRAINT saplings_focus_minutes_nonneg_ck 
CHECK (focus_minutes >= 0);

-- Add constraint to ensure scale is positive
ALTER TABLE saplings
ADD CONSTRAINT saplings_scale_positive_ck 
CHECK (scale > 0);

-- =============================================================================
-- Enhance user_balances table with better constraints
-- =============================================================================

-- Add constraint to ensure XP and cosmetic currency are reasonable
-- These limits prevent overflow and unreasonable values
ALTER TABLE user_balances
ADD CONSTRAINT user_balances_xp_reasonable_ck 
CHECK (xp <= 1000000); -- Reasonable upper limit for XP

ALTER TABLE user_balances
ADD CONSTRAINT user_balances_cosmetics_reasonable_ck 
CHECK (cosmetic_currency <= 100000); -- Reasonable upper limit for cosmetic currency

-- =============================================================================
-- Enhance purchases table with better constraints
-- =============================================================================

-- Add constraint to ensure purchase cost is non-negative
ALTER TABLE purchases
ADD CONSTRAINT purchases_cost_nonneg_ck 
CHECK (cost >= 0);

-- =============================================================================
-- Enhance currency_transactions table with better constraints
-- =============================================================================

-- Add constraint to ensure balance_after is non-negative
ALTER TABLE currency_transactions
ADD CONSTRAINT currency_transactions_balance_nonneg_ck 
CHECK (balance_after >= 0);

-- Add constraint to ensure transaction amounts are reasonable
-- Prevents extremely large transactions that might indicate errors
ALTER TABLE currency_transactions
ADD CONSTRAINT currency_transactions_amount_reasonable_ck 
CHECK (
    (currency = 'xp' AND amount BETWEEN -1000 AND 1000) OR
    (currency = 'cosmetics' AND amount BETWEEN -1000 AND 1000)
);

-- =============================================================================
-- Enhance offline_sync_logs table with better constraints
-- =============================================================================

-- Add constraint to ensure valid status transitions
ALTER TABLE offline_sync_logs
ADD CONSTRAINT offline_sync_status_valid_ck 
CHECK (status IN ('processed', 'conflict', 'rejected'));

-- =============================================================================
-- Add missing indexes for better query performance
-- =============================================================================

-- Index for focus_sessions queries by user and status (used in sessionQueries.js)
CREATE INDEX IF NOT EXISTS focus_sessions_user_status_started_idx 
ON focus_sessions (user_id, status, started_at DESC);

-- Index for focus_sessions queries by task (used in sessionQueries.js)
CREATE INDEX IF NOT EXISTS focus_sessions_task_id_idx 
ON focus_sessions (task_id);

-- Index for saplings queries by user and planted time (used in forestQueries.js)
CREATE INDEX IF NOT EXISTS saplings_user_planted_idx 
ON saplings (user_id, planted_at DESC);

-- Index for saplings queries by species (used in forestQueries.js)
CREATE INDEX IF NOT EXISTS saplings_species_stage_idx 
ON saplings (species_id, stage);

-- Index for tree_progression_history queries by tree and time (used in forestQueries.js)
CREATE INDEX IF NOT EXISTS tree_progression_tree_created_idx 
ON tree_progression_history (tree_id, created_at DESC);

-- Index for user_balances queries by XP (used for leaderboards)
CREATE INDEX IF NOT EXISTS user_balances_xp_desc_idx 
ON user_balances (xp DESC);

-- Index for currency_transactions queries by user and time (used for audit trails)
CREATE INDEX IF NOT EXISTS currency_tx_user_created_idx 
ON currency_transactions (user_id, created_at DESC);

-- Index for focus_integrity_events queries by session and time (used in integrityQueries.js)
CREATE INDEX IF NOT EXISTS focus_integrity_events_session_occurred_idx 
ON focus_integrity_events (session_id, occurred_at ASC);

-- Index for focus_integrity_events queries by user and time (used in integrityQueries.js)
CREATE INDEX IF NOT EXISTS focus_integrity_events_user_occurred_idx 
ON focus_integrity_events (user_id, occurred_at DESC);

-- Index for domain_events queries by user and time (used in eventQueries.js)
CREATE INDEX IF NOT EXISTS domain_events_user_occurred_idx 
ON domain_events (user_id, occurred_at DESC);

-- Index for domain_events queries by aggregate type and ID (used in eventQueries.js)
CREATE INDEX IF NOT EXISTS domain_events_aggregate_idx 
ON domain_events (aggregate_type, aggregate_id);

-- Index for offline_sync_logs queries by user and time (used in syncQueries.js)
CREATE INDEX IF NOT EXISTS offline_sync_user_created_idx 
ON offline_sync_logs (user_id, created_at DESC);

-- Index for chat_messages queries by conversation and time (used in chatQueries.js)
CREATE INDEX IF NOT EXISTS chat_messages_conversation_created_idx 
ON chat_messages (conversation_id, created_at ASC);

-- =============================================================================
-- Add advisory lock helper functions for concurrency control (only where used)
-- =============================================================================

-- Function to acquire advisory lock for offline sync operations
-- This is actually used by offlineSyncService.lockIdempotencyKey
CREATE OR REPLACE FUNCTION lock_offline_sync_operation(idempotency_key TEXT)
RETURNS BOOLEAN AS $$
BEGIN
    -- Use advisory lock to prevent concurrent processing of the same offline sync
    PERFORM pg_advisory_xact_lock(hashtext('offline_sync_' || idempotency_key));
    RETURN TRUE;
EXCEPTION WHEN OTHERS THEN
    RETURN FALSE;
END;
$$ LANGUAGE plpgsql;

COMMIT;
