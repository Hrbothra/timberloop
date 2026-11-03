-- Complete schema for integration testing across all domain modules.
-- This must match 06-DATABASE/Migrations/001_initial_schema.sql

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Users
CREATE TABLE users (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
    email TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    username TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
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

CREATE UNIQUE INDEX users_email_unique_idx ON users (email);
CREATE INDEX users_created_at_idx ON users (created_at DESC);

-- Authentication Sessions
CREATE TABLE sessions (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
    user_id TEXT NOT NULL,
    token_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    last_seen_at TIMESTAMPTZ NOT NULL,
    idle_expires_at TIMESTAMPTZ NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    CONSTRAINT sessions_user_id_fk FOREIGN KEY (user_id)
        REFERENCES users (id)
        ON DELETE CASCADE,
    CONSTRAINT sessions_token_hash_ck CHECK (token_hash ~ '^[0-9a-f]{64}$'),
    CONSTRAINT sessions_expiration_ck CHECK (
        expires_at > created_at
        AND idle_expires_at > created_at
    )
);

CREATE UNIQUE INDEX sessions_token_hash_unique_idx ON sessions (token_hash);
CREATE INDEX sessions_user_id_idx ON sessions (user_id);
CREATE INDEX sessions_expires_at_idx ON sessions (expires_at);
CREATE INDEX sessions_idle_expires_at_idx ON sessions (idle_expires_at);
CREATE INDEX sessions_active_user_idx ON sessions (user_id)
    WHERE revoked_at IS NULL;

-- Tasks
CREATE TABLE tasks (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
    user_id TEXT NOT NULL,
    title TEXT NOT NULL,
    project_id TEXT,
    parent_id TEXT,
    labels TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
    priority TEXT NOT NULL DEFAULT 'medium',
    due_at TIMESTAMPTZ,
    timezone TEXT NOT NULL DEFAULT 'UTC',
    estimate_minutes INTEGER,
    tracked_minutes NUMERIC(12, 2) NOT NULL DEFAULT 0,
    notes TEXT NOT NULL DEFAULT '',
    recurrence_template_id TEXT,
    order_key TEXT NOT NULL DEFAULT 'a0',
    status TEXT NOT NULL DEFAULT 'inbox',
    completed_at TIMESTAMPTZ,
    archived_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    schema_version INTEGER NOT NULL DEFAULT 1,
    CONSTRAINT tasks_user_id_fk FOREIGN KEY (user_id)
        REFERENCES users (id)
        ON DELETE CASCADE,
    CONSTRAINT tasks_parent_id_fk FOREIGN KEY (parent_id)
        REFERENCES tasks (id)
        ON DELETE SET NULL,
    CONSTRAINT tasks_parent_not_self_ck CHECK (parent_id IS NULL OR parent_id <> id),
    CONSTRAINT tasks_title_not_empty_ck CHECK (title = BTRIM(title) AND title <> ''),
    CONSTRAINT tasks_priority_ck CHECK (priority IN ('low', 'medium', 'high')),
    CONSTRAINT tasks_timezone_not_empty_ck CHECK (timezone = BTRIM(timezone) AND timezone <> ''),
    CONSTRAINT tasks_estimate_minutes_ck CHECK (
        estimate_minutes IS NULL
        OR estimate_minutes > 0
    ),
    CONSTRAINT tasks_tracked_minutes_ck CHECK (tracked_minutes >= 0),
    CONSTRAINT tasks_order_key_not_empty_ck CHECK (order_key <> ''),
    CONSTRAINT tasks_status_ck CHECK (
        status IN ('inbox', 'planned', 'in_progress', 'completed', 'archived')
    ),
    CONSTRAINT tasks_schema_version_ck CHECK (schema_version > 0)
);

CREATE INDEX tasks_user_status_idx ON tasks (user_id, status);
CREATE INDEX tasks_user_due_at_idx ON tasks (user_id, due_at);
CREATE INDEX tasks_user_updated_at_idx ON tasks (user_id, updated_at DESC);
CREATE INDEX tasks_parent_id_idx ON tasks (parent_id);

-- Focus Sessions
CREATE TABLE focus_sessions (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
    user_id TEXT NOT NULL,
    task_id TEXT NOT NULL,
    mode TEXT NOT NULL DEFAULT 'pomodoro',
    phase TEXT NOT NULL DEFAULT 'focus',
    status TEXT NOT NULL DEFAULT 'running',
    outcome TEXT,
    failure_reason TEXT,
    started_at TIMESTAMPTZ NOT NULL,
    ended_at TIMESTAMPTZ,
    last_active_at TIMESTAMPTZ NOT NULL,
    paused_at TIMESTAMPTZ,
    active_focus_seconds BIGINT NOT NULL DEFAULT 0,
    paused_seconds BIGINT NOT NULL DEFAULT 0,
    pause_count INTEGER NOT NULL DEFAULT 0,
    requested_focus_seconds INTEGER NOT NULL,
    timer JSONB NOT NULL,
    policy JSONB NOT NULL,
    reward_eligible BOOLEAN NOT NULL DEFAULT FALSE,
    server_authoritative BOOLEAN NOT NULL DEFAULT TRUE,
    schema_version INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT focus_sessions_user_id_fk FOREIGN KEY (user_id)
        REFERENCES users (id)
        ON DELETE CASCADE,
    CONSTRAINT focus_sessions_task_id_fk FOREIGN KEY (task_id)
        REFERENCES tasks (id)
        ON DELETE RESTRICT,
    CONSTRAINT focus_sessions_status_ck CHECK (
        status IN ('running', 'paused', 'completed', 'failed')
    ),
    CONSTRAINT focus_sessions_active_focus_seconds_ck CHECK (active_focus_seconds >= 0),
    CONSTRAINT focus_sessions_paused_seconds_ck CHECK (paused_seconds >= 0),
    CONSTRAINT focus_sessions_pause_count_ck CHECK (pause_count >= 0),
    CONSTRAINT focus_sessions_requested_focus_seconds_ck CHECK (
        requested_focus_seconds > 0
    ),
    CONSTRAINT focus_sessions_timer_object_ck CHECK (jsonb_typeof(timer) = 'object'),
    CONSTRAINT focus_sessions_policy_object_ck CHECK (jsonb_typeof(policy) = 'object'),
    CONSTRAINT focus_sessions_schema_version_ck CHECK (schema_version > 0)
);

CREATE INDEX focus_sessions_user_status_idx ON focus_sessions (user_id, status);
CREATE INDEX focus_sessions_user_started_at_idx ON focus_sessions (user_id, started_at DESC);
CREATE INDEX focus_sessions_task_id_idx ON focus_sessions (task_id);
CREATE INDEX focus_sessions_active_idx ON focus_sessions (user_id, started_at)
    WHERE status IN ('running', 'paused');

-- Forest Trees (Saplings) - complete schema with all columns
CREATE TABLE saplings (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
    focus_session_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    species_id TEXT NOT NULL DEFAULT 'oak',
    stage TEXT NOT NULL DEFAULT 'sapling',
    position_x NUMERIC(10, 4) NOT NULL DEFAULT 0,
    position_y NUMERIC(10, 4) NOT NULL DEFAULT 0,
    position_z NUMERIC(10, 4) NOT NULL DEFAULT 0,
    rotation_y NUMERIC(10, 4) NOT NULL DEFAULT 0,
    scale NUMERIC(10, 4) NOT NULL DEFAULT 1.0,
    seed INTEGER NOT NULL DEFAULT 1,
    alive BOOLEAN NOT NULL DEFAULT TRUE,
    focus_minutes INTEGER NOT NULL DEFAULT 0,
    planted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    schema_version INTEGER NOT NULL DEFAULT 1,
    CONSTRAINT saplings_focus_session_id_fk FOREIGN KEY (focus_session_id)
        REFERENCES focus_sessions (id)
        ON DELETE CASCADE,
    CONSTRAINT saplings_focus_session_id_unique UNIQUE (focus_session_id),
    CONSTRAINT saplings_user_id_fk FOREIGN KEY (user_id)
        REFERENCES users (id)
        ON DELETE CASCADE,
    CONSTRAINT saplings_stage_ck CHECK (
        stage IN ('sapling', 'bush', 'shrub', 'small', 'mature')
    ),
    CONSTRAINT saplings_schema_version_ck CHECK (schema_version > 0)
);

CREATE INDEX saplings_user_id_idx ON saplings (user_id);
CREATE INDEX saplings_user_planted_idx ON saplings (user_id, planted_at DESC);
CREATE INDEX saplings_stage_idx ON saplings (stage);
CREATE INDEX saplings_species_idx ON saplings (species_id);

-- Tree Progression History
CREATE TABLE tree_progression_history (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
    tree_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    from_stage TEXT NOT NULL,
    to_stage TEXT NOT NULL,
    reason TEXT NOT NULL DEFAULT 'focus_completion',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT tree_progression_tree_id_fk FOREIGN KEY (tree_id)
        REFERENCES saplings (id) ON DELETE CASCADE,
    CONSTRAINT tree_progression_user_id_fk FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT tree_progression_from_stage_ck CHECK (
        from_stage IN ('sapling', 'bush', 'shrub', 'small', 'mature')
    ),
    CONSTRAINT tree_progression_to_stage_ck CHECK (
        to_stage IN ('sapling', 'bush', 'shrub', 'small', 'mature')
    )
);

CREATE INDEX tree_progression_tree_id_idx ON tree_progression_history (tree_id);
CREATE INDEX tree_progression_user_created_idx ON tree_progression_history (user_id, created_at DESC);

-- User Balances (XP, Cosmetics, Wither)
CREATE TABLE user_balances (
    user_id TEXT PRIMARY KEY,
    xp INTEGER NOT NULL DEFAULT 0,
    cosmetic_currency INTEGER NOT NULL DEFAULT 0,
    wither INTEGER NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT user_balances_user_id_fk FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT user_balances_xp_ck CHECK (xp >= 0),
    CONSTRAINT user_balances_cosmetics_ck CHECK (cosmetic_currency >= 0),
    CONSTRAINT user_balances_wither_ck CHECK (wither >= 0 AND wither <= 100)
);

CREATE INDEX user_balances_xp_idx ON user_balances (xp DESC);

-- Species Catalog
CREATE TABLE species_catalog (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL DEFAULT '',
    cost INTEGER NOT NULL DEFAULT 0,
    currency TEXT NOT NULL DEFAULT 'xp',
    rarity TEXT NOT NULL DEFAULT 'starter',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT species_catalog_cost_ck CHECK (cost >= 0),
    CONSTRAINT species_catalog_currency_ck CHECK (currency IN ('xp', 'cosmetics')),
    CONSTRAINT species_catalog_rarity_ck CHECK (rarity IN ('starter', 'rare', 'legendary'))
);

INSERT INTO species_catalog (id, name, description, cost, currency, rarity)
VALUES
    ('oak', 'English Oak', 'The steadfast classic — your first companion.', 0, 'xp', 'starter'),
    ('cherry', 'Spring Cherry', 'Heads of pale blossom that drift in the wind.', 180, 'xp', 'rare'),
    ('pine', 'Noble Pine', 'A patient evergreen that towers above the rest.', 260, 'xp', 'legendary')
ON CONFLICT (id) DO NOTHING;

-- User Unlocked Species (Ownership)
CREATE TABLE user_unlocked_species (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
    user_id TEXT NOT NULL,
    species_id TEXT NOT NULL,
    unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT user_unlocked_species_user_id_fk FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT user_unlocked_species_species_id_fk FOREIGN KEY (species_id)
        REFERENCES species_catalog (id) ON DELETE CASCADE,
    CONSTRAINT user_unlocked_species_unique UNIQUE (user_id, species_id)
);

CREATE INDEX user_unlocked_species_user_idx ON user_unlocked_species (user_id);

-- Purchases & Purchase History
CREATE TABLE purchases (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
    user_id TEXT NOT NULL,
    item_id TEXT NOT NULL,
    cost INTEGER NOT NULL,
    currency TEXT NOT NULL,
    idempotency_key TEXT UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT purchases_user_id_fk FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT purchases_item_id_fk FOREIGN KEY (item_id)
        REFERENCES species_catalog (id) ON DELETE CASCADE,
    CONSTRAINT purchases_cost_ck CHECK (cost >= 0),
    CONSTRAINT purchases_currency_ck CHECK (currency IN ('xp', 'cosmetics'))
);

CREATE INDEX purchases_user_created_idx ON purchases (user_id, created_at DESC);

-- Currency Transactions Audit Log
CREATE TABLE currency_transactions (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
    user_id TEXT NOT NULL,
    currency TEXT NOT NULL,
    amount INTEGER NOT NULL,
    balance_after INTEGER NOT NULL,
    source TEXT NOT NULL,
    reference_id TEXT,
    idempotency_key TEXT UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT currency_tx_user_id_fk FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT currency_tx_currency_ck CHECK (currency IN ('xp', 'cosmetics')),
    CONSTRAINT currency_tx_balance_after_ck CHECK (balance_after >= 0)
);

CREATE INDEX currency_tx_user_created_idx ON currency_transactions (user_id, created_at DESC);
CREATE INDEX currency_tx_reference_idx ON currency_transactions (reference_id);

-- Domain Events Store
CREATE TABLE domain_events (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    aggregate_type TEXT NOT NULL,
    aggregate_id TEXT NOT NULL,
    user_id TEXT NOT NULL,
    occurred_at TIMESTAMPTZ NOT NULL,
    idempotency_key TEXT NOT NULL UNIQUE,
    payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    schema_version INTEGER NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT domain_events_user_id_fk FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT domain_events_type_ck CHECK (type <> ''),
    CONSTRAINT domain_events_aggregate_ck CHECK (aggregate_type <> '' AND aggregate_id <> '')
);

CREATE INDEX domain_events_user_occurred_idx ON domain_events (user_id, occurred_at DESC);
CREATE INDEX domain_events_aggregate_idx ON domain_events (aggregate_type, aggregate_id);
CREATE INDEX domain_events_type_idx ON domain_events (type);

-- Offline Synchronization Logs
CREATE TABLE offline_sync_logs (
    id TEXT PRIMARY KEY DEFAULT gen_random_uuid()::TEXT,
    user_id TEXT NOT NULL,
    idempotency_key TEXT NOT NULL UNIQUE,
    client_session_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'processed',
    response_payload JSONB NOT NULL DEFAULT '{}'::jsonb,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT offline_sync_user_id_fk FOREIGN KEY (user_id)
        REFERENCES users (id) ON DELETE CASCADE,
    CONSTRAINT offline_sync_status_ck CHECK (status IN ('processed', 'conflict', 'rejected'))
);

CREATE INDEX offline_sync_user_idx ON offline_sync_logs (user_id);