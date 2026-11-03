# Database Data Dictionary & Constraint Register

**Database Engine**: SQLite 3 via Node.js `node:sqlite` (`DatabaseSync`)  
**Pragmas Configured**: `journal_mode=WAL`, `foreign_keys=ON`, `busy_timeout=5000`, `synchronous=NORMAL`, `cache_size=-64000` (64 MiB), `mmap_size=268435456` (256 MiB), `temp_store=MEMORY`  
**Total Tables**: 22 (21 application domain tables + 1 migration tracking table)

---

## 1. Table-by-Table Data Dictionary

### 1.1 `users`
Core identity table representing registered user accounts.
| Column | Type | Nullable | Default | Constraints | Description |
|---|---|---|---|---|---|
| `id` | TEXT | No | — | PRIMARY KEY | Unique user UUID |
| `email` | TEXT | No | — | UNIQUE | Normalized user email |
| `password_hash` | TEXT | No | — | — | bcrypt hash (cost 12) |
| `username` | TEXT | No | — | — | Public display name |
| `created_at` | TEXT | No | ISO timestamp | — | Account creation timestamp |
| `updated_at` | TEXT | No | ISO timestamp | — | Last update timestamp |

- **Indexes**: `idx_users_email` (UNIQUE on `email`), `idx_users_created_at` (on `created_at`).
- **Deletion Rules**: Root identity entity. Cascades to accounts, sessions, trees, goals, etc.

---

### 1.2 `accounts`
Gamification economics profile storing currencies and stats for each user.
| Column | Type | Nullable | Default | Constraints | Description |
|---|---|---|---|---|---|
| `id` | TEXT | No | — | PRIMARY KEY | Account UUID |
| `user_id` | TEXT | No | — | FK -> users(id) ON DELETE CASCADE | Owner user reference |
| `email` | TEXT | No | — | UNIQUE | Synchronized email |
| `username` | TEXT | No | — | — | Synchronized username |
| `xp` | INTEGER | No | 0 | CHECK (xp >= 0) | Accumulated experience points |
| `cosmetic_currency` | INTEGER | No | 0 | CHECK (cosmetic_currency >= 0) | Focus points currency for shop unlocks |
| `wither` | INTEGER | No | 0 | CHECK (wither >= 0 AND wither <= 100) | Tree decay percentage |
| `daily_xp` | INTEGER | No | 0 | CHECK (daily_xp >= 0) | XP earned today |
| `created_at` | TEXT | No | ISO timestamp | — | Record creation timestamp |
| `updated_at` | TEXT | No | ISO timestamp | — | Record update timestamp |

- **Indexes**: `idx_accounts_email` (UNIQUE on `email`), `idx_accounts_xp` (on `xp DESC`).

---

### 1.3 `sessions`
Authentication session tokens supporting cookie-based session management.
| Column | Type | Nullable | Default | Constraints | Description |
|---|---|---|---|---|---|
| `id` | TEXT | No | — | PRIMARY KEY | Session UUID |
| `user_id` | TEXT | No | — | FK -> users(id) ON DELETE CASCADE | Authenticated user |
| `token_hash` | TEXT | No | — | UNIQUE | SHA-256 hash of session secret |
| `created_at` | TEXT | No | ISO timestamp | — | Session issue timestamp |
| `expires_at` | TEXT | No | — | — | Session expiration timestamp |
| `revoked_at` | TEXT | Yes | NULL | — | Explicit logout timestamp |

- **Indexes**: `idx_sessions_token_hash` (UNIQUE on `token_hash`), `idx_sessions_user_id` (on `user_id`).

---

### 1.4 `focus_sessions`
Focus and productivity session logs (pomodoro, stopwatch, monk mode).
| Column | Type | Nullable | Default | Constraints | Description |
|---|---|---|---|---|---|
| `id` | TEXT | No | — | PRIMARY KEY | Session UUID |
| `user_id` | TEXT | No | — | FK -> users(id) ON DELETE CASCADE | User reference |
| `mode` | TEXT | No | 'pomodoro' | — | Session type |
| `status` | TEXT | No | 'running' | — | 'running', 'completed', 'failed', 'paused' |
| `outcome` | TEXT | Yes | NULL | — | 'completed', 'failed', 'partial' |
| `failure_reason` | TEXT | Yes | NULL | — | Distraction / interruption reason |
| `started_at` | TEXT | No | — | — | Start ISO timestamp |
| `ended_at` | TEXT | Yes | NULL | — | Completion/abandonment ISO timestamp |
| `active_focus_seconds` | INTEGER | No | 0 | — | Actual active elapsed focus time |
| `requested_focus_seconds` | INTEGER | No | — | — | Target session duration |
| `reward_eligible` | INTEGER | No | 0 | 0 or 1 | Anti-cheat reward eligibility flag |
| `xp_awarded` | INTEGER | No | 0 | CHECK (xp_awarded >= 0) | XP rewarded |
| `cosmetic_awarded` | INTEGER | No | 0 | CHECK (cosmetic_awarded >= 0) | Focus points rewarded |
| `created_at` | TEXT | No | ISO timestamp | — | Timestamp |
| `updated_at` | TEXT | No | ISO timestamp | — | Timestamp |

- **Indexes**: `idx_focus_sessions_user_status` (`user_id, status`), `idx_focus_sessions_user_started` (`user_id, started_at`).

---

### 1.5 `trees`
3D Forest tree instances planted upon session completion.
| Column | Type | Nullable | Default | Constraints | Description |
|---|---|---|---|---|---|
| `id` | TEXT | No | — | PRIMARY KEY | Tree UUID |
| `session_id` | TEXT | Yes | NULL | FK -> focus_sessions(id) ON DELETE SET NULL | Focus session that grew the tree |
| `user_id` | TEXT | No | — | FK -> users(id) ON DELETE CASCADE | Owner user |
| `species_id` | TEXT | No | 'oak' | — | Catalog species identifier |
| `stage` | TEXT | No | 'sapling' | — | Growth stage |
| `position_x` | REAL | No | 0 | — | 3D coordinate X |
| `position_y` | REAL | No | 0 | — | 3D coordinate Y |
| `position_z` | REAL | No | 0 | — | 3D coordinate Z |
| `rotation_y` | REAL | No | 0 | — | Y-axis rotation |
| `scale` | REAL | No | 1 | — | Relative tree scale |
| `seed` | INTEGER | No | 1 | — | Procedural foliage seed |
| `alive` | INTEGER | No | 1 | 0 or 1 | Wither state (1=alive, 0=withered) |
| `focus_minutes` | INTEGER | No | 0 | — | Focus duration credited to this tree |
| `planted_at` | TEXT | No | ISO timestamp | — | Planting timestamp |
| `created_at` | TEXT | No | ISO timestamp | — | Record creation |
| `updated_at` | TEXT | No | ISO timestamp | — | Record update |

- **Indexes**: `idx_trees_user_planted` (`user_id, planted_at`), `idx_trees_user_session` (`user_id, session_id`).

---

### 1.6 `shop_purchases`
Tree species cosmetic unlock ledger.
| Column | Type | Nullable | Default | Constraints | Description |
|---|---|---|---|---|---|
| `id` | TEXT | No | — | PRIMARY KEY | Purchase UUID |
| `user_id` | TEXT | No | — | FK -> users(id) ON DELETE CASCADE | Purchaser |
| `item_id` | TEXT | No | — | — | Species or item id |
| `item_name` | TEXT | No | — | — | Display item name |
| `cost` | INTEGER | No | — | CHECK (cost >= 0) | Focus points spent |
| `currency` | TEXT | No | 'xp' | — | Currency denomination |
| `idempotency_key` | TEXT | Yes | NULL | UNIQUE | Prevents double purchasing |
| `created_at` | TEXT | No | ISO timestamp | — | Purchase timestamp |

- **Indexes**: `idx_shop_purchases_user` (`user_id, created_at`).

---

### 1.7 `ranked_matches`
Competitive 1v1 match outcome records.
| Column | Type | Nullable | Default | Constraints | Description |
|---|---|---|---|---|---|
| `id` | TEXT | No | — | PRIMARY KEY | Match UUID |
| `user_id` | TEXT | No | — | FK -> users(id) ON DELETE CASCADE | Player reference |
| `opponent_id` | TEXT | Yes | NULL | — | Opponent reference |
| `outcome` | TEXT | No | — | — | 'win', 'loss', 'draw' |
| `xp_delta` | INTEGER | No | 0 | — | Rating change |
| `created_at` | TEXT | No | ISO timestamp | — | Match timestamp |

- **Indexes**: `idx_ranked_matches_user` (`user_id, created_at`).

---

### 1.8 `ratings`
Competitive Elo ratings for ranked mode.
| Column | Type | Nullable | Default | Constraints | Description |
|---|---|---|---|---|---|
| `user_id` | TEXT | No | — | PRIMARY KEY, FK -> users(id) ON DELETE CASCADE | User rating |
| `rating` | INTEGER | No | 1000 | — | Elo rating points |
| `wins` | INTEGER | No | 0 | — | Wins count |
| `losses` | INTEGER | No | 0 | — | Losses count |
| `draws` | INTEGER | No | 0 | — | Draws count |
| `updated_at` | TEXT | No | ISO timestamp | — | Last rated timestamp |

---

### 1.9 `chat_conversations`
AI Coach conversation threads.
| Column | Type | Nullable | Default | Constraints | Description |
|---|---|---|---|---|---|
| `id` | TEXT | No | — | PRIMARY KEY | Thread UUID |
| `user_id` | TEXT | No | — | FK -> users(id) ON DELETE CASCADE | Thread owner |
| `title` | TEXT | No | 'New conversation' | — | Thread title |
| `created_at` | TEXT | No | ISO timestamp | — | Creation timestamp |
| `updated_at` | TEXT | No | ISO timestamp | — | Update timestamp |

- **Indexes**: `idx_chat_conversations_user` (`user_id, updated_at`).

---

### 1.10 `chat_messages`
Individual messages within an AI Coach conversation thread.
| Column | Type | Nullable | Default | Constraints | Description |
|---|---|---|---|---|---|
| `id` | TEXT | No | — | PRIMARY KEY | Message UUID |
| `conversation_id` | TEXT | No | — | FK -> chat_conversations(id) ON DELETE CASCADE | Conversation reference |
| `user_id` | TEXT | No | — | FK -> users(id) ON DELETE CASCADE | User reference |
| `role` | TEXT | No | — | — | 'user', 'assistant', 'system' |
| `content` | TEXT | No | — | — | Message text content |
| `model` | TEXT | Yes | NULL | — | Model/generator name |
| `created_at` | TEXT | No | ISO timestamp | — | Timestamp |

- **Indexes**: `idx_chat_messages_conversation` (`conversation_id, created_at`).

---

### 1.11 `auth_attempts`
Brute-force security monitoring and lockout tracking.
| Column | Type | Nullable | Default | Constraints | Description |
|---|---|---|---|---|---|
| `id` | TEXT | No | — | PRIMARY KEY | Attempt UUID |
| `email` | TEXT | No | — | — | Attempted email |
| `ip` | TEXT | No | — | — | Origin IP address |
| `success` | INTEGER | No | 0 | 0 or 1 | Login outcome |
| `created_at` | TEXT | No | ISO timestamp | — | Timestamp |

- **Indexes**: `idx_auth_attempts_email` (`email, created_at`), `idx_auth_attempts_ip` (`ip, created_at`).

---

### 1.12 `offline_sync_logs`
Queued offline focus session sync replay ledger.
| Column | Type | Nullable | Default | Constraints | Description |
|---|---|---|---|---|---|
| `id` | TEXT | No | — | PRIMARY KEY | Log UUID |
| `user_id` | TEXT | No | — | FK -> users(id) ON DELETE CASCADE | User reference |
| `idempotency_key` | TEXT | No | — | UNIQUE | Client deduplication key |
| `client_session_id` | TEXT | Yes | NULL | — | Client-side ID |
| `status` | TEXT | No | 'pending' | — | Sync status |
| `payload` | TEXT | No | '{}' | — | Serialized JSON payload |
| `response_payload` | TEXT | Yes | NULL | — | Serialized result |
| `created_at` | TEXT | No | ISO timestamp | — | Timestamp |

- **Indexes**: `idx_offline_sync_logs_user` (`user_id, created_at`).

---

### 1.13 `monk_mode_configs`
Monk mode distraction-blocking settings.
| Column | Type | Nullable | Default | Constraints | Description |
|---|---|---|---|---|---|
| `user_id` | TEXT | No | — | PRIMARY KEY, FK -> users(id) ON DELETE CASCADE | Owner user |
| `enabled` | INTEGER | No | 0 | 0 or 1 | Mode active flag |
| `blocked_domains` | TEXT | No | '[]' | JSON array | List of blocked domains |
| `focus_session_id` | TEXT | Yes | NULL | — | Associated running session |
| `created_at` | TEXT | No | ISO timestamp | — | Timestamp |
| `updated_at` | TEXT | No | ISO timestamp | — | Timestamp |

---

### 1.14 `audit_events`
Security audit trail for sensitive administrative and account events.
| Column | Type | Nullable | Default | Constraints | Description |
|---|---|---|---|---|---|
| `id` | TEXT | No | — | PRIMARY KEY | Event UUID |
| `user_id` | TEXT | Yes | NULL | — | Target/actor user |
| `event_type` | TEXT | No | — | — | e.g. login, password_change, purchase |
| `ip` | TEXT | Yes | NULL | — | Client IP address |
| `meta` | TEXT | No | '{}' | JSON string | Event context metadata |
| `created_at` | TEXT | No | ISO timestamp | — | Timestamp |

- **Indexes**: `idx_audit_events_user` (`user_id, created_at`).

---

### 1.15 `integrity_events`
Anti-cheat and anomaly detection event logs.
| Column | Type | Nullable | Default | Constraints | Description |
|---|---|---|---|---|---|
| `id` | TEXT | No | — | PRIMARY KEY | Event UUID |
| `user_id` | TEXT | Yes | NULL | — | Suspicious user account |
| `session_id` | TEXT | Yes | NULL | — | Focus session flagged |
| `event_type` | TEXT | No | — | — | Flag reason |
| `detail` | TEXT | No | '{}' | JSON string | Technical diagnostics |
| `created_at` | TEXT | No | ISO timestamp | — | Timestamp |

- **Indexes**: `idx_integrity_events_user` (`user_id, created_at`).

---

### 1.16 `knowledge_embeddings`
Knowledge base documentation and semantic vectors.
| Column | Type | Nullable | Default | Constraints | Description |
|---|---|---|---|---|---|
| `id` | TEXT | No | — | PRIMARY KEY | Document UUID |
| `content` | TEXT | No | — | — | Raw productivity/study text snippet |
| `embedding` | TEXT | Yes | NULL | — | JSON float array (384 dimensions) |
| `metadata` | TEXT | No | '{}' | JSON string | Source and tags metadata |
| `created_at` | TEXT | No | ISO timestamp | — | Index timestamp |

---

### 1.17 `goals`
Long-term user productivity objectives.
| Column | Type | Nullable | Default | Constraints | Description |
|---|---|---|---|---|---|
| `id` | TEXT | No | — | PRIMARY KEY | Goal UUID |
| `user_id` | TEXT | No | — | FK -> users(id) ON DELETE CASCADE | Goal owner |
| `title` | TEXT | No | — | — | Title (1–120 chars) |
| `description` | TEXT | Yes | NULL | — | Optional notes (<=2000 chars) |
| `category` | TEXT | Yes | NULL | — | Category tag (<=40 chars) |
| `target_date` | TEXT | Yes | NULL | — | YYYY-MM-DD completion target |
| `priority` | INTEGER | No | 1 | CHECK (priority IN (1,2,3)) | Priority tier (1=low, 2=med, 3=high) |
| `status` | TEXT | No | 'active' | CHECK (status IN ('active','paused','completed','abandoned')) | Lifecycle state |
| `created_at` | TEXT | No | ISO timestamp | — | Timestamp |
| `updated_at` | TEXT | No | ISO timestamp | — | Timestamp |

- **Indexes**: `idx_goals_user_status` (`user_id, status`), `idx_goals_user_created` (`user_id, created_at`).

---

### 1.18 `roadmaps`
Actionable step map for a specific goal (1:1 relationship).
| Column | Type | Nullable | Default | Constraints | Description |
|---|---|---|---|---|---|
| `id` | TEXT | No | — | PRIMARY KEY | Roadmap UUID |
| `goal_id` | TEXT | No | — | UNIQUE, FK -> goals(id) ON DELETE CASCADE | Associated goal |
| `version` | INTEGER | No | 1 | — | Incrementing structural version counter |
| `created_at` | TEXT | No | ISO timestamp | — | Timestamp |
| `updated_at` | TEXT | No | ISO timestamp | — | Timestamp |

- **Indexes**: `idx_roadmaps_goal` (UNIQUE on `goal_id`).

---

### 1.19 `roadmap_nodes`
Individual hierarchical steps and tasks within a roadmap.
| Column | Type | Nullable | Default | Constraints | Description |
|---|---|---|---|---|---|
| `id` | TEXT | No | — | PRIMARY KEY | Node UUID |
| `roadmap_id` | TEXT | No | — | FK -> roadmaps(id) ON DELETE CASCADE | Roadmap reference |
| `parent_id` | TEXT | Yes | NULL | FK -> roadmap_nodes(id) ON DELETE SET NULL | Parent node for hierarchical nesting |
| `title` | TEXT | No | — | — | Step title (1–120 chars) |
| `description` | TEXT | Yes | NULL | — | Step details |
| `sort_order` | INTEGER | No | 0 | — | Ordering within siblings |
| `status` | TEXT | No | 'not_started' | CHECK (status IN ('not_started','in_progress','completed','blocked')) | Step completion status |
| `estimated_effort_minutes` | INTEGER | Yes | NULL | CHECK (estimated_effort_minutes IS NULL OR (estimated_effort_minutes >= 0 AND estimated_effort_minutes <= 10080)) | Effort estimate |
| `completed_at` | TEXT | Yes | NULL | — | Completion timestamp |
| `created_at` | TEXT | No | ISO timestamp | — | Timestamp |
| `updated_at` | TEXT | No | ISO timestamp | — | Timestamp |

- **Indexes**: `idx_roadmap_nodes_roadmap` (`roadmap_id, sort_order`), `idx_roadmap_nodes_parent` (`parent_id`).

---

### 1.20 `roadmap_dependencies`
Prerequisite dependency edges between roadmap nodes (DAG directed edges).
| Column | Type | Nullable | Default | Constraints | Description |
|---|---|---|---|---|---|
| `id` | TEXT | No | — | PRIMARY KEY | Dependency UUID |
| `node_id` | TEXT | No | — | FK -> roadmap_nodes(id) ON DELETE CASCADE | Dependent node |
| `depends_on_node_id` | TEXT | No | — | FK -> roadmap_nodes(id) ON DELETE CASCADE | Prerequisite node |
| `created_at` | TEXT | No | ISO timestamp | — | Creation timestamp |

- **Constraints**: `UNIQUE(node_id, depends_on_node_id)`, `CHECK(node_id != depends_on_node_id)` (prevents self-dependencies).
- **Indexes**: `idx_roadmap_deps_node` (`node_id`), `idx_roadmap_deps_depends_on` (`depends_on_node_id`).

---

### 1.21 `milestones`
Target milestones along a roadmap anchored to specific nodes.
| Column | Type | Nullable | Default | Constraints | Description |
|---|---|---|---|---|---|
| `id` | TEXT | No | — | PRIMARY KEY | Milestone UUID |
| `roadmap_id` | TEXT | No | — | FK -> roadmaps(id) ON DELETE CASCADE | Roadmap reference |
| `title` | TEXT | No | — | — | Milestone title |
| `node_id` | TEXT | Yes | NULL | FK -> roadmap_nodes(id) ON DELETE SET NULL | Anchor node |
| `sort_order` | INTEGER | No | 0 | — | Sequence order |
| `completed_at` | TEXT | Yes | NULL | — | Milestone achieved timestamp |
| `created_at` | TEXT | No | ISO timestamp | — | Creation timestamp |

- **Indexes**: `idx_milestones_roadmap` (`roadmap_id, sort_order`).

---

### 1.22 `schema_migrations`
Internal schema migration versioning ledger.
| Column | Type | Nullable | Default | Constraints | Description |
|---|---|---|---|---|---|
| `version` | INTEGER | No | — | PRIMARY KEY | Applied migration integer version (v1–v9) |
| `applied_at` | TEXT | No | ISO timestamp | — | Timestamp of migration application |
