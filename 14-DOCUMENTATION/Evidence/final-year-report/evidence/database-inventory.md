# Database Inventory

## Runtime Status

**SQLite is the active runtime database** through `node:sqlite` `DatabaseSync`, configured in `04-FRONTEND/server/db.js` with WAL mode, foreign keys enabled, and a busy timeout of 5000ms. PostgreSQL migration files exist under `04-FRONTEND/server/migrations/postgres/` (001–011) and a dual-database abstraction layer exists in `databaseService.js`, but `.env` sets `USE_POSTGRES=false`, so PostgreSQL is planned/scaffold only — not the active runtime.

**Live PostgreSQL runtime validation was NOT performed** in this environment. PostgreSQL binaries (`psql`, `pg_ctl`, `postgres`, `initdb`, `pg_dump`) are not installed, and the Docker daemon is not running. See `postgresql-validation-limitation.md` for reproducible setup instructions.

---

## Migration Source-of-Truth

| File | Version | Tables |
|---|---|---|
| `migrations/postgres/001_users_accounts.sql` | 001 | `users`, `accounts` |
| `migrations/postgres/002_sessions_focus_sessions.sql` | 002 | `sessions`, `focus_sessions` |
| `migrations/postgres/003_trees.sql` | 003 | `trees` |
| `migrations/postgres/004_shop_purchases.sql` | 004 | `shop_purchases` |
| `migrations/postgres/005_ranked_ratings.sql` | 005 | `ranked_matches`, `ratings` |
| `migrations/postgres/006_chat.sql` | 006 | `chat_conversations`, `chat_messages` |
| `migrations/postgres/007_auth_offline_monk.sql` | 007 | `auth_attempts`, `offline_sync_logs`, `monk_mode_configs` |
| `migrations/postgres/008_audit_integrity.sql` | 008 | `audit_events`, `integrity_events` |
| `migrations/postgres/009_knowledge_embeddings.sql` | 009 | `knowledge_embeddings` |
| `migrations/postgres/010_goals_roadmaps.sql` | 010 | `goals`, `roadmaps`, `roadmap_nodes`, `roadmap_dependencies`, `milestones` |
| `migrations/postgres/011_schema_migrations.sql` | 011 | `schema_migrations` |

Direct schema count: **21 application tables plus `schema_migrations` = 22**. See `diagrams/er-diagram.mmd` for relationships.

---

## Table-by-Table Data Dictionary (Source-Level)

| Table | PK | Important FKs | Key Constraints | Indexes |
|---|---|---|---|---|
| `users` | `id` | — | unique email (normalized), non-empty password_hash/username | `idx_users_email`, `idx_users_created_at` |
| `accounts` | `id` | `user_id` → `users` (CASCADE) | unique user_id, non-negative XP/cosmetics/wither/daily_xp | `idx_accounts_email`, `idx_accounts_xp` |
| `sessions` | `id` | `user_id` → `users` (CASCADE) | token_hash format (64 hex), expires_at > created_at | `idx_sessions_token_hash`, `idx_sessions_user_id`, `idx_sessions_expires_at`, `idx_sessions_active_user` |
| `focus_sessions` | `id` | `user_id` → `users` (CASCADE) | status enum, non-negative seconds, JSON timer/policy | `idx_focus_sessions_user_status`, `idx_focus_sessions_user_started`, `idx_focus_sessions_active` |
| `trees` | `id` | `session_id` → `focus_sessions` (SET NULL), `user_id` → `users` (CASCADE) | stage enum, non-negative focus_minutes | `idx_trees_user_planted`, `idx_trees_user_session`, `idx_trees_stage`, `idx_trees_species` |
| `shop_purchases` | `id` | `user_id` → `users` (CASCADE) | non-negative cost, currency enum, unique idempotency_key | `idx_shop_purchases_user` |
| `ranked_matches` | `id` | `user_id` → `users` (CASCADE) | outcome enum | `idx_ranked_matches_user` |
| `ratings` | `user_id` | `user_id` → `users` (CASCADE) | non-negative rating | — |
| `chat_conversations` | `id` | `user_id` → `users` (CASCADE) | non-empty title | `idx_chat_conversations_user` |
| `chat_messages` | `id` | `conversation_id` → `chat_conversations` (CASCADE), `user_id` → `users` (CASCADE) | role enum, non-empty content | `idx_chat_messages_conversation` |
| `auth_attempts` | `id` | — | success is 0/1 | `idx_auth_attempts_email`, `idx_auth_attempts_ip` |
| `offline_sync_logs` | `id` | `user_id` → `users` (CASCADE) | unique idempotency_key, status enum | `idx_offline_sync_logs_user` |
| `monk_mode_configs` | `user_id` | `user_id` → `users` (CASCADE) | blocked_domains array ≤ 100 | — |
| `audit_events` | `id` | `user_id` → `users` | — | `idx_audit_events_user` |
| `integrity_events` | `id` | `user_id` → `users`, `session_id` → `focus_sessions` | — | `idx_integrity_events_user` |
| `knowledge_embeddings` | `id` | — | — | — |
| `goals` | `id` | `user_id` → `users` (CASCADE) | priority 1-3, status enum | `idx_goals_user_status`, `idx_goals_user_created` |
| `roadmaps` | `id` | `goal_id` → `goals` (CASCADE) | unique (goal_id, version), version ≥ 1 | `idx_roadmaps_goal_id`, `idx_roadmaps_status` |
| `roadmap_nodes` | `id` | `roadmap_id` → `roadmaps` (CASCADE), `parent_id` → `roadmap_nodes` (SET NULL) | status enum, effort 0-10080 | `idx_roadmap_nodes_roadmap`, `idx_roadmap_nodes_parent` |
| `roadmap_dependencies` | `id` | `node_id` → `roadmap_nodes` (CASCADE), `depends_on_node_id` → `roadmap_nodes` (CASCADE) | unique (node_id, depends_on_node_id), no self-reference | `idx_roadmap_deps_node`, `idx_roadmap_deps_depends_on` |
| `milestones` | `id` | `roadmap_id` → `roadmaps` (CASCADE), `node_id` → `roadmap_nodes` (SET NULL) | — | `idx_milestones_roadmap` |
| `schema_migrations` | `version` | — | — | — |

---

## Relationship Summary

| Parent | Child | Cardinality | On Delete |
|---|---|---|---|
| `users` | `accounts` | 1:1 | CASCADE |
| `users` | `sessions` | 1:N | CASCADE |
| `users` | `focus_sessions` | 1:N | CASCADE |
| `focus_sessions` | `trees` | 1:N | SET NULL |
| `users` | `trees` | 1:N | CASCADE |
| `users` | `shop_purchases` | 1:N | CASCADE |
| `users` | `ranked_matches` | 1:N | CASCADE |
| `users` | `ratings` | 1:1 | CASCADE |
| `users` | `chat_conversations` | 1:N | CASCADE |
| `chat_conversations` | `chat_messages` | 1:N | CASCADE |
| `users` | `chat_messages` | 1:N | CASCADE |
| `users` | `auth_attempts` | 1:N | — |
| `users` | `offline_sync_logs` | 1:N | CASCADE |
| `users` | `monk_mode_configs` | 1:1 | CASCADE |
| `users` | `audit_events` | 1:N | — |
| `users` | `integrity_events` | 1:N | — |
| `focus_sessions` | `integrity_events` | 1:N | — |
| `users` | `knowledge_embeddings` | 1:N | — |
| `users` | `goals` | 1:N | CASCADE |
| `goals` | `roadmaps` | 1:1 | CASCADE |
| `roadmaps` | `roadmap_nodes` | 1:N | CASCADE |
| `roadmap_nodes` | `roadmap_nodes` | 1:N (self) | SET NULL |
| `roadmap_nodes` | `roadmap_dependencies` | 1:N | CASCADE (both directions) |
| `roadmaps` | `milestones` | 1:N | CASCADE |

Standalone tables: `auth_attempts`, `knowledge_embeddings`, `schema_migrations` (no FK relationships to other application tables).
