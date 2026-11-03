BEGIN;

-- Users table
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
CREATE POLICY users_isolation ON users
 USING (id = current_setting('app.user_id')::text);

-- Authentication Sessions
ALTER TABLE sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY sessions_isolation ON sessions
 USING (user_id = current_setting('app.user_id')::text);

-- Tasks table
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
CREATE POLICY tasks_isolation ON tasks
 USING (user_id = current_setting('app.user_id')::text);

-- Focus Sessions table
ALTER TABLE focus_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY focus_sessions_isolation ON focus_sessions
 USING (user_id = current_setting('app.user_id')::text);

-- Saplings table
ALTER TABLE saplings ENABLE ROW LEVEL SECURITY;
CREATE POLICY saplings_isolation ON saplings
 USING (user_id = current_setting('app.user_id')::text);

-- Tree Progression History table
ALTER TABLE tree_progression_history ENABLE ROW LEVEL SECURITY;
CREATE POLICY tree_progression_history_isolation ON tree_progression_history
 USING (user_id = current_setting('app.user_id')::text);

-- User Balances table
ALTER TABLE user_balances ENABLE ROW LEVEL SECURITY;
CREATE POLICY user_balances_isolation ON user_balances
 USING (user_id = current_setting('app.user_id')::text);

-- User Unlocked Species table
ALTER TABLE user_unlocked_species ENABLE ROW LEVEL SECURITY;
CREATE POLICY user_unlocked_species_isolation ON user_unlocked_species
 USING (user_id = current_setting('app.user_id')::text);

-- Purchases table
ALTER TABLE purchases ENABLE ROW LEVEL SECURITY;
CREATE POLICY purchases_isolation ON purchases
 USING (user_id = current_setting('app.user_id')::text);

-- Currency Transactions table
ALTER TABLE currency_transactions ENABLE ROW LEVEL SECURITY;
CREATE POLICY currency_transactions_isolation ON currency_transactions
 USING (user_id = current_setting('app.user_id')::text);

-- Domain Events table
ALTER TABLE domain_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY domain_events_isolation ON domain_events
 USING (user_id = current_setting('app.user_id')::text);

-- Offline Sync Logs table
ALTER TABLE offline_sync_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY offline_sync_logs_isolation ON offline_sync_logs
 USING (user_id = current_setting('app.user_id')::text);

-- Focus Integrity Events table
ALTER TABLE focus_integrity_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY focus_integrity_events_isolation ON focus_integrity_events
 USING (user_id = current_setting('app.user_id')::text);

-- User Integrations table
ALTER TABLE user_integrations ENABLE ROW LEVEL SECURITY;
CREATE POLICY user_integrations_isolation ON user_integrations
 USING (user_id = current_setting('app.user_id')::text);

-- Chat Conversations table
ALTER TABLE chat_conversations ENABLE ROW LEVEL SECURITY;
CREATE POLICY chat_conversations_isolation ON chat_conversations
 USING (user_id = current_setting('app.user_id')::text);

-- Chat Messages table
ALTER TABLE chat_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY chat_messages_isolation ON chat_messages
 USING (user_id = current_setting('app.user_id')::text);

-- Monk Mode Configs table
ALTER TABLE monk_mode_configs ENABLE ROW LEVEL SECURITY;
CREATE POLICY monk_mode_configs_isolation ON monk_mode_configs
 USING (user_id = current_setting('app.user_id')::text);

-- Ranked Matches table (participant-based access)
ALTER TABLE ranked_matches ENABLE ROW LEVEL SECURITY;
CREATE POLICY ranked_matches_participant ON ranked_matches
 USING (player1_id = current_setting('app.user_id')::text 
 OR player2_id = current_setting('app.user_id')::text);

-- Ranked Match Notes table
ALTER TABLE ranked_match_notes ENABLE ROW LEVEL SECURITY;
CREATE POLICY ranked_match_notes_isolation ON ranked_match_notes
 USING (user_id = current_setting('app.user_id')::text);

-- Ranked Match Answers table
ALTER TABLE ranked_match_answers ENABLE ROW LEVEL SECURITY;
CREATE POLICY ranked_match_answers_isolation ON ranked_match_answers
 USING (user_id = current_setting('app.user_id')::text);