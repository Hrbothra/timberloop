import { db, withTransaction } from './db.js'

// SQLite-adapted schema. Source of truth: 06-DATABASE/Migrations/001_initial_schema.sql
// (Postgres) — re-expressed here for SQLite (TEXT PKs, REAL coords, no gen_random_uuid,
// CHECK constraints instead of enum types).
const MIGRATIONS = [
  // ── v1: identity + focus economy ────────────────────────────────────────
  `
  CREATE TABLE IF NOT EXISTS users (
    id            TEXT PRIMARY KEY,
    email         TEXT NOT NULL,
    password_hash TEXT NOT NULL,
    username      TEXT NOT NULL,
    created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );
  CREATE UNIQUE INDEX IF NOT EXISTS idx_users_email ON users (email);
  CREATE INDEX IF NOT EXISTS idx_users_created_at ON users (created_at);

  CREATE TABLE IF NOT EXISTS accounts (
    id             TEXT PRIMARY KEY,
    user_id        TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    email          TEXT NOT NULL,
    username       TEXT NOT NULL,
    xp             INTEGER NOT NULL DEFAULT 0 CHECK (xp >= 0),
    cosmetic_currency INTEGER NOT NULL DEFAULT 0 CHECK (cosmetic_currency >= 0),
    wither         INTEGER NOT NULL DEFAULT 0 CHECK (wither >= 0 AND wither <= 100),
    daily_xp       INTEGER NOT NULL DEFAULT 0 CHECK (daily_xp >= 0),
    created_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at     TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );
  CREATE UNIQUE INDEX IF NOT EXISTS idx_accounts_email ON accounts (email);
  CREATE INDEX IF NOT EXISTS idx_accounts_xp ON accounts (xp DESC);
  `,

  // ── v2: sessions ───────────────────────────────────────────────────────
  `
  CREATE TABLE IF NOT EXISTS sessions (
    id              TEXT PRIMARY KEY,
    user_id         TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash      TEXT NOT NULL,
    created_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    expires_at      TEXT NOT NULL,
    revoked_at      TEXT
  );
  CREATE UNIQUE INDEX IF NOT EXISTS idx_sessions_token_hash ON sessions (token_hash);
  CREATE INDEX IF NOT EXISTS idx_sessions_user_id ON sessions (user_id);

  CREATE TABLE IF NOT EXISTS focus_sessions (
    id                     TEXT PRIMARY KEY,
    user_id                TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    mode                   TEXT NOT NULL DEFAULT 'pomodoro',
    status                 TEXT NOT NULL DEFAULT 'running',
    outcome                TEXT,
    failure_reason         TEXT,
    started_at             TEXT NOT NULL,
    ended_at               TEXT,
    active_focus_seconds   INTEGER NOT NULL DEFAULT 0,
    requested_focus_seconds INTEGER NOT NULL,
    reward_eligible        INTEGER NOT NULL DEFAULT 0,
    xp_awarded             INTEGER NOT NULL DEFAULT 0 CHECK (xp_awarded >= 0),
    cosmetic_awarded       INTEGER NOT NULL DEFAULT 0 CHECK (cosmetic_awarded >= 0),
    created_at             TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at             TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );
  CREATE INDEX IF NOT EXISTS idx_focus_sessions_user_status ON focus_sessions (user_id, status);
  CREATE INDEX IF NOT EXISTS idx_focus_sessions_user_started ON focus_sessions (user_id, started_at);
  `,

  // ── v3: forest ─────────────────────────────────────────────────────────
  `
  CREATE TABLE IF NOT EXISTS trees (
    id            TEXT PRIMARY KEY,
    session_id    TEXT REFERENCES focus_sessions(id) ON DELETE SET NULL,
    user_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    species_id    TEXT NOT NULL DEFAULT 'oak',
    stage         TEXT NOT NULL DEFAULT 'sapling',
    position_x    REAL NOT NULL DEFAULT 0,
    position_y    REAL NOT NULL DEFAULT 0,
    position_z    REAL NOT NULL DEFAULT 0,
    rotation_y    REAL NOT NULL DEFAULT 0,
    scale         REAL NOT NULL DEFAULT 1,
    seed          INTEGER NOT NULL DEFAULT 1,
    alive         INTEGER NOT NULL DEFAULT 1,
    focus_minutes INTEGER NOT NULL DEFAULT 0,
    planted_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );
  CREATE INDEX IF NOT EXISTS idx_trees_user_planted ON trees (user_id, planted_at);
  CREATE INDEX IF NOT EXISTS idx_trees_user_session ON trees (user_id, session_id);
  `,

  // ── v4: shop ───────────────────────────────────────────────────────────
  `
  CREATE TABLE IF NOT EXISTS shop_purchases (
    id               TEXT PRIMARY KEY,
    user_id          TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    item_id          TEXT NOT NULL,
    item_name        TEXT NOT NULL,
    cost             INTEGER NOT NULL CHECK (cost >= 0),
    currency         TEXT NOT NULL DEFAULT 'xp',
    idempotency_key  TEXT UNIQUE,
    created_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );
  CREATE INDEX IF NOT EXISTS idx_shop_purchases_user ON shop_purchases (user_id, created_at);
  `,

  // ── v5: ranked ─────────────────────────────────────────────────────────
  `
  CREATE TABLE IF NOT EXISTS ranked_matches (
    id            TEXT PRIMARY KEY,
    user_id       TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    opponent_id   TEXT,
    outcome       TEXT NOT NULL,
    xp_delta      INTEGER NOT NULL DEFAULT 0,
    created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );
  CREATE INDEX IF NOT EXISTS idx_ranked_matches_user ON ranked_matches (user_id, created_at);
  `,

  // ── v6: chat (conversations + messages) ────────────────────────────────
  `
  CREATE TABLE IF NOT EXISTS chat_conversations (
    id          TEXT PRIMARY KEY,
    user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title       TEXT NOT NULL DEFAULT 'New conversation',
    created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );
  CREATE INDEX IF NOT EXISTS idx_chat_conversations_user ON chat_conversations (user_id, updated_at);

  CREATE TABLE IF NOT EXISTS chat_messages (
    id              TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL REFERENCES chat_conversations(id) ON DELETE CASCADE,
    user_id         TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    role            TEXT NOT NULL,
    content         TEXT NOT NULL,
    model           TEXT,
    created_at      TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );
  CREATE INDEX IF NOT EXISTS idx_chat_messages_conversation ON chat_messages (conversation_id, created_at);
  `,

  // ── v7: security + backend features ───────────────────────────────────
  `
  -- Auth brute-force / lockout tracking.
  CREATE TABLE IF NOT EXISTS auth_attempts (
    id            TEXT PRIMARY KEY,
    email         TEXT NOT NULL,
    ip            TEXT NOT NULL,
    success       INTEGER NOT NULL DEFAULT 0,
    created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );
  CREATE INDEX IF NOT EXISTS idx_auth_attempts_email ON auth_attempts (email, created_at);
  CREATE INDEX IF NOT EXISTS idx_auth_attempts_ip ON auth_attempts (ip, created_at);

  -- ELO ratings per user for ranked mode.
  CREATE TABLE IF NOT EXISTS ratings (
    user_id    TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    rating     INTEGER NOT NULL DEFAULT 1000,
    wins       INTEGER NOT NULL DEFAULT 0,
    losses     INTEGER NOT NULL DEFAULT 0,
    draws      INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );

  -- Offline sync log (idempotency-keyed replay of queued client writes).
  CREATE TABLE IF NOT EXISTS offline_sync_logs (
    id               TEXT PRIMARY KEY,
    user_id          TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    idempotency_key  TEXT UNIQUE NOT NULL,
    client_session_id TEXT,
    status           TEXT NOT NULL DEFAULT 'pending',
    payload          TEXT NOT NULL DEFAULT '{}',
    response_payload TEXT,
    created_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );
  CREATE INDEX IF NOT EXISTS idx_offline_sync_logs_user ON offline_sync_logs (user_id, created_at);

  -- Monk mode configuration (website-blocking intent).
  CREATE TABLE IF NOT EXISTS monk_mode_configs (
    user_id          TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    enabled          INTEGER NOT NULL DEFAULT 0,
    blocked_domains  TEXT NOT NULL DEFAULT '[]',
    focus_session_id TEXT,
    created_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at       TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );

  -- Audit trail for sensitive actions (login, rewards, purchases, ranked).
  CREATE TABLE IF NOT EXISTS audit_events (
    id         TEXT PRIMARY KEY,
    user_id    TEXT,
    event_type TEXT NOT NULL,
    ip         TEXT,
    meta       TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );
  CREATE INDEX IF NOT EXISTS idx_audit_events_user ON audit_events (user_id, created_at);

  -- Focus-integrity / anti-cheat events (e.g., suspicious reward claims).
  CREATE TABLE IF NOT EXISTS integrity_events (
    id         TEXT PRIMARY KEY,
    user_id    TEXT,
    session_id TEXT,
    event_type TEXT NOT NULL,
    detail     TEXT NOT NULL DEFAULT '{}',
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );
  CREATE INDEX IF NOT EXISTS idx_integrity_events_user ON integrity_events (user_id, created_at);
  `,

  // ── v8: knowledge embeddings ───────────────────────────────────────────────
  `
  CREATE TABLE IF NOT EXISTS knowledge_embeddings (
    id            TEXT PRIMARY KEY,
    content       TEXT NOT NULL,
    embedding     TEXT, -- JSON array of floats
    metadata      TEXT NOT NULL DEFAULT '{}', -- JSON string
    created_at    TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );
  `,

  // ── v9: goals + roadmaps + milestones ───────────────────────────────────────
  `
  CREATE TABLE IF NOT EXISTS goals (
    id          TEXT PRIMARY KEY,
    user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title       TEXT NOT NULL,
    description TEXT,
    category    TEXT,
    target_date TEXT,
    priority    INTEGER NOT NULL DEFAULT 1 CHECK (priority IN (1,2,3)),
    status      TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','completed','abandoned')),
    created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );
  CREATE INDEX IF NOT EXISTS idx_goals_user_status ON goals (user_id, status);
  CREATE INDEX IF NOT EXISTS idx_goals_user_created ON goals (user_id, created_at);

  CREATE TABLE IF NOT EXISTS roadmaps (
    id         TEXT PRIMARY KEY,
    goal_id    TEXT NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
    version    INTEGER NOT NULL DEFAULT 1,
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );
  CREATE UNIQUE INDEX IF NOT EXISTS idx_roadmaps_goal ON roadmaps (goal_id);

  CREATE TABLE IF NOT EXISTS roadmap_nodes (
    id                       TEXT PRIMARY KEY,
    roadmap_id               TEXT NOT NULL REFERENCES roadmaps(id) ON DELETE CASCADE,
    parent_id                TEXT REFERENCES roadmap_nodes(id) ON DELETE SET NULL,
    title                    TEXT NOT NULL,
    description              TEXT,
    sort_order               INTEGER NOT NULL DEFAULT 0,
    status                   TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started','in_progress','completed','blocked')),
    estimated_effort_minutes INTEGER CHECK (estimated_effort_minutes IS NULL OR (estimated_effort_minutes >= 0 AND estimated_effort_minutes <= 10080)),
    completed_at             TEXT,
    created_at               TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    updated_at               TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );
  CREATE INDEX IF NOT EXISTS idx_roadmap_nodes_roadmap ON roadmap_nodes (roadmap_id, sort_order);
  CREATE INDEX IF NOT EXISTS idx_roadmap_nodes_parent ON roadmap_nodes (parent_id);

  CREATE TABLE IF NOT EXISTS roadmap_dependencies (
    id                 TEXT PRIMARY KEY,
    node_id            TEXT NOT NULL REFERENCES roadmap_nodes(id) ON DELETE CASCADE,
    depends_on_node_id TEXT NOT NULL REFERENCES roadmap_nodes(id) ON DELETE CASCADE,
    created_at         TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    UNIQUE(node_id, depends_on_node_id),
    CHECK(node_id != depends_on_node_id)
  );
  CREATE INDEX IF NOT EXISTS idx_roadmap_deps_node ON roadmap_dependencies (node_id);
  CREATE INDEX IF NOT EXISTS idx_roadmap_deps_depends_on ON roadmap_dependencies (depends_on_node_id);

  CREATE TABLE IF NOT EXISTS milestones (
    id           TEXT PRIMARY KEY,
    roadmap_id   TEXT NOT NULL REFERENCES roadmaps(id) ON DELETE CASCADE,
    title        TEXT NOT NULL,
    node_id      TEXT REFERENCES roadmap_nodes(id) ON DELETE SET NULL,
    sort_order   INTEGER NOT NULL DEFAULT 0,
    completed_at TEXT,
    created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );
  CREATE INDEX IF NOT EXISTS idx_milestones_roadmap ON milestones (roadmap_id, sort_order);
  `,

  // ── v10: verified accounts and single-use auth tokens ───────────────────
  `
  ALTER TABLE users ADD COLUMN email_verified_at TEXT;
  UPDATE users SET email_verified_at = created_at WHERE email_verified_at IS NULL;

  CREATE TABLE IF NOT EXISTS auth_tokens (
    id          TEXT PRIMARY KEY,
    user_id     TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    purpose     TEXT NOT NULL CHECK (purpose IN ('email_verification', 'password_reset')),
    token_hash  TEXT NOT NULL UNIQUE CHECK (length(token_hash) = 64),
    expires_at  TEXT NOT NULL,
    consumed_at TEXT,
    created_at  TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );
  CREATE INDEX IF NOT EXISTS idx_auth_tokens_user_purpose ON auth_tokens (user_id, purpose, created_at);
  CREATE INDEX IF NOT EXISTS idx_auth_tokens_expiry ON auth_tokens (expires_at) WHERE consumed_at IS NULL;
  `,

  // ── v11: session activity timestamp used by server-side integrity checks ─
  `
  ALTER TABLE focus_sessions ADD COLUMN last_active_at TEXT;
  UPDATE focus_sessions SET last_active_at = COALESCE(updated_at, started_at) WHERE last_active_at IS NULL;
  `,

  // ── v12: admin role + per-session focus intent ───────────────────────────
  `
  ALTER TABLE users ADD COLUMN role TEXT NOT NULL DEFAULT 'user';
  ALTER TABLE focus_sessions ADD COLUMN intent TEXT;
  CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);
  `,

  // ── v13: shared rate-limit counters (FF_RATE_LIMIT_STORE=postgres) ───────
  `
  CREATE TABLE IF NOT EXISTS rate_limit_counters (
    bucket_key   TEXT NOT NULL,
    window_start INTEGER NOT NULL,
    count        INTEGER NOT NULL DEFAULT 0,
    PRIMARY KEY (bucket_key, window_start)
  );
  CREATE INDEX IF NOT EXISTS idx_rate_limit_counters_window ON rate_limit_counters (window_start);
  `,

  // ── v14: cosmetic titles (spend cosmetic_currency) ──────────────────────
  `
  ALTER TABLE accounts ADD COLUMN equipped_cosmetic TEXT;
  CREATE TABLE IF NOT EXISTS cosmetic_purchases (
    id         TEXT PRIMARY KEY,
    user_id    TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    item_id    TEXT NOT NULL,
    item_name  TEXT NOT NULL,
    cost       INTEGER NOT NULL CHECK (cost >= 0),
    created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now')),
    UNIQUE(user_id, item_id)
  );
  CREATE INDEX IF NOT EXISTS idx_cosmetic_purchases_user ON cosmetic_purchases (user_id, created_at);
  `,

  // ── v15: two-factor auth (TOTP) + phone OTP verification ────────────────
  `
  CREATE TABLE IF NOT EXISTS user_mfa (
    user_id             TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    totp_secret         TEXT,
    totp_pending_secret TEXT,
    totp_enabled        INTEGER NOT NULL DEFAULT 0,
    backup_codes_json   TEXT NOT NULL DEFAULT '[]',
    phone_number        TEXT,
    phone_verified_at   TEXT,
    updated_at          TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );

  CREATE TABLE IF NOT EXISTS phone_otps (
    id           TEXT PRIMARY KEY,
    user_id      TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    phone_number TEXT NOT NULL,
    otp_hash     TEXT NOT NULL,
    attempts     INTEGER NOT NULL DEFAULT 0,
    expires_at   TEXT NOT NULL,
    consumed_at  TEXT,
    created_at   TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );
  CREATE INDEX IF NOT EXISTS idx_phone_otps_user_created ON phone_otps (user_id, created_at DESC);
  CREATE INDEX IF NOT EXISTS idx_phone_otps_expiry ON phone_otps (expires_at) WHERE consumed_at IS NULL;
  `,
]

// Tracks applied versions so the schema can migrate incrementally on startup.
export function migrate(database = db, transaction = withTransaction) {
  database.exec(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version INTEGER PRIMARY KEY,
    applied_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
  );`)

  const row = database.prepare(`SELECT COALESCE(MAX(version), 0) AS v FROM schema_migrations`).get()
  let current = row.v

  const applyTile = () => {
    for (let v = current + 1; v <= MIGRATIONS.length; v++) {
      database.exec(MIGRATIONS[v - 1])
      database.prepare(`INSERT INTO schema_migrations (version) VALUES (?)`).run(v)
      console.log(`[migrate] applied schema v${v}`)
    }
  }

  transaction(applyTile)
  current = database.prepare(`SELECT COALESCE(MAX(version), 0) AS v FROM schema_migrations`).get().v
  return current
}
