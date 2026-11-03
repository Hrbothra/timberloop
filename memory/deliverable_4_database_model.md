# Deliverable 4: Database Model

## Overview
This document defines the PostgreSQL schema for TIMBERLOOP, translating the domain model into relational tables. The design prioritizes data integrity, clear relationships, and efficient querying for the core loops (goals → roadmap → focus → progression). All tables use `UUID` primary keys (generated via `uuid_generate_v4()`) and include `created_at`/`updated_at` timestamps with time zone. Soft deletes are not required; instead, status fields (e.g., `status`, `is_active`) control visibility.

## Extensions
```sql
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
```

## Tables

### 1. users
```sql
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    email TEXT NOT NULL UNIQUE,
    username TEXT NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```
- **Indexes**:
  - `idx_users_email` (unique)
  - `idx_users_username` (unique)
  - `idx_users_created_at`

### 2. accounts
```sql
CREATE TABLE accounts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    points INTEGER NOT NULL DEFAULT 0 CHECK (points >= 0),
    cosmetic_currency INTEGER NOT NULL DEFAULT 0 CHECK (cosmetic_currency >= 0),
    wither INTEGER NOT NULL DEFAULT 0 CHECK (wither >= 0 AND wither <= 100),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id)
);
```
- **Indexes**:
  - `idx_accounts_user_id` (unique)
  - `idx_accounts_points` (for leaderboard)

### 3. goals
```sql
CREATE TABLE goals (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT,
    category TEXT,
    target_date DATE,
    priority INTEGER NOT NULL DEFAULT 1 CHECK (priority >= 1 AND priority <= 3), -- 1=low,2=medium,3=high
    status TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'completed', 'paused', 'abandoned')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```
- **Indexes**:
  - `idx_goals_user_id`
  - `idx_goals_status`
  - `idx_goals_target_date`

### 4. roadmaps
```sql
CREATE TABLE roadmaps (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    goal_id UUID NOT NULL UNIQUE REFERENCES goals(id) ON DELETE CASCADE,
    version INTEGER NOT NULL DEFAULT 1,
    generated_by TEXT NOT NULL DEFAULT 'user' CHECK (generated_by IN ('user', 'ai')),
    is_approved BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```
- **Indexes**:
  - `idx_roadmaps_goal_id` (unique)
  - `idx_roadmaps_is_approved`

### 5. roadmap_nodes
```sql
CREATE TABLE roadmap_nodes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    roadmap_id UUID NOT NULL REFERENCES roadmaps(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    description TEXT,
    "order" INTEGER NOT NULL,
    parent_id UUID REFERENCES roadmap_nodes(id) ON DELETE SET NULL, -- for hierarchy
    status TEXT NOT NULL DEFAULT 'not_started' CHECK (status IN ('not_started', 'in_progress', 'completed', 'blocked')),
    estimated_effort_minutes INTEGER,
    actual_effort_minutes INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```
- **Indexes**:
  - `idx_roadmap_nodes_roadmap_id`
  - `idx_roadmap_nodes_order` (for sorting)
  - `idx_roadmap_nodes_parent_id`
  - `idx_roadmap_nodes_status`

### 6. focus_sessions
```sql
CREATE TABLE focus_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    roadmap_node_id UUID REFERENCES roadmap_nodes(id) ON DELETE SET NULL, -- nullable
    goal_id UUID NOT NULL REFERENCES goals(id) ON DELETE CASCADE, -- denormalized for quick lookup
    mode TEXT NOT NULL DEFAULT 'pomodoro' CHECK (mode IN ('pomodoro', 'monk', 'free')),
    requested_duration_minutes INTEGER NOT NULL CHECK (requested_duration_minutes >= 1 AND requested_duration_minutes <= 120),
    started_at TIMESTAMPTZ NOT NULL,
    ended_at TIMESTAMPTZ,
    active_focus_seconds INTEGER NOT NULL DEFAULT 0 CHECK (active_focus_seconds >= 0),
    status TEXT NOT NULL DEFAULT 'created' CHECK (status IN ('created', 'ready', 'running', 'paused', 'completed', 'failed', 'cancelled')),
    outcome TEXT CHECK (outcome IN ('completed', 'partial', 'failed', 'cancelled')), -- NULL while running
    failure_reason TEXT,
    points_awarded INTEGER NOT NULL DEFAULT 0 CHECK (points_awarded >= 0),
    cosmetic_currency_awarded INTEGER NOT NULL DEFAULT 0 CHECK (cosmetic_currency_awarded >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```
- **Indexes**:
  - `idx_focus_sessions_user_id`
  - `idx_focus_sessions_user_status` (user_id, status)
  - `idx_focus_sessions_user_started` (user_id, started_at)
  - `idx_focus_sessions_roadmap_node_id`
  - `idx_focus_sessions_outcome`

### 7. tree_species
```sql
CREATE TABLE tree_species (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name TEXT NOT NULL,
    rarity TEXT NOT NULL DEFAULT 'common' CHECK (rarity IN ('common', 'uncommon', 'rare', 'epic', 'legendary')),
    unlock_requirement INTEGER NOT NULL CHECK (unlock_requirement >= 0), -- total points required to unlock
    blurb TEXT,
    asset_stage_1 TEXT,
    asset_stage_2 TEXT,
    asset_stage_3 TEXT,
    asset_stage_4 TEXT,
    asset_stage_5 TEXT,
    animation_metadata JSONB,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```
- **Indexes**:
  - `idx_tree_species_name`
  - `idx_tree_species_rarity`
  - `idx_tree_species_unlock_requirement`

### 8. forest_trees
```sql
CREATE TABLE forest_trees (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    session_id UUID REFERENCES focus_sessions(id) ON DELETE SET NULL, -- link to source session
    species_id UUID NOT NULL REFERENCES tree_species(id) ON DELETE RESTRICT,
    life_stage INTEGER NOT NULL DEFAULT 1 CHECK (life_stage >= 1 AND life_stage <= 5), -- 1=seed,2=sapling,3=bush,4=small,5=mature
    position_x REAL NOT NULL,
    position_y REAL NOT NULL,
    position_z REAL NOT NULL,
    rotation_y REAL NOT NULL DEFAULT 0,
    scale REAL NOT NULL DEFAULT 1,
    seed INTEGER NOT NULL DEFAULT 1,
    alive BOOLEAN NOT NULL DEFAULT TRUE,
    focus_minutes INTEGER NOT NULL DEFAULT 0,
    planted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```
- **Indexes**:
  - `idx_forest_trees_user_id`
  - `idx_forest_trees_session_id`
  - `idx_forest_trees_species_id`
  - `idx_forest_trees_planted_at`

### 9. achievement_definitions
```sql
CREATE TABLE achievement_definitions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    description TEXT,
    criteria JSONB NOT NULL, -- e.g., {"type": "session_count", "threshold": 1}
    points_reward INTEGER NOT NULL DEFAULT 5 CHECK (points_reward > 0),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```
- **Indexes**:
  - `idx_achievement_definitions_code` (unique)
  - `idx_achievement_definitions_is_active`

### 10. user_achievements
```sql
CREATE TABLE user_achievements (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    achievement_definition_id UUID NOT NULL REFERENCES achievement_definitions(id) ON DELETE CASCADE,
    unlocked_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    points_awarded INTEGER NOT NULL DEFAULT 5 CHECK (points_awarded > 0),
    UNIQUE (user_id, achievement_definition_id) -- prevent duplicate unlocks
);
```
- **Indexes**:
  - `idx_user_achievements_user_id`
  - `idx_user_achievements_achievement_definition_id`
  - `idx_user_achievements_unlocked_at`

### 11. ranked_periods
```sql
CREATE TABLE ranked_periods (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    start_date TIMESTAMPTZ NOT NULL,
    end_date TIMESTAMPTZ NOT NULL,
    type TEXT NOT NULL DEFAULT 'weekly' CHECK (type IN ('weekly', 'monthly', 'custom')),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```
- **Indexes**:
  - `idx_ranked_periods_dates` (start_date, end_date)
  - `idx_ranked_periods_is_active`

### 12. ranked_period_entries
```sql
CREATE TABLE ranked_period_entries (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    period_id UUID NOT NULL REFERENCES ranked_periods(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    successful_sessions INTEGER NOT NULL DEFAULT 0 CHECK (successful_sessions >= 0),
    unsuccessful_sessions INTEGER NOT NULL DEFAULT 0 CHECK (unsuccessful_sessions >= 0),
    successful_focus_minutes INTEGER NOT NULL DEFAULT 0 CHECK (successful_focus_minutes >= 0),
    score INTEGER NOT NULL DEFAULT 0, -- e.g., successful_sessions - unsuccessful_sessions (or weighted)
    rank INTEGER,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (period_id, user_id)
);
```
- **Indexes**:
  - `idx_ranked_period_entries_period_id`
  - `idx_ranked_period_entries_user_id`
  - `idx_ranked_period_entries_score` (for leaderboard)
  - `idx_ranked_period_entries_rank`

### 13. shop_items
```sql
CREATE TABLE shop_items (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    species_id UUID REFERENCES tree_species(id) ON DELETE SET NULL, -- nullable for forest cosmetics
    name TEXT NOT NULL,
    description TEXT,
    cost_points INTEGER NOT NULL CHECK (cost_points >= 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```
- **Indexes**:
  - `idx_shop_items_species_id`
  - `idx_shop_items_cost_points`

### 14. shop_purchases
```sql
CREATE TABLE shop_purchases (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    shop_item_id UUID NOT NULL REFERENCES shop_items(id) ON DELETE CASCADE,
    purchased_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, shop_item_id) -- prevent duplicate purchases of same item
);
```
- **Indexes**:
  - `idx_shop_purchases_user_id`
  - `idx_shop_purchases_shop_item_id`
  - `idx_shop_purchases_purchased_at`

### 15. learning_resources
```sql
CREATE TABLE learning_resources (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    type TEXT NOT NULL CHECK (type IN ('pdf', 'text', 'video', 'audio', 'link')),
    url_or_path TEXT NOT NULL,
    uploaded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    processed_at TIMESTAMPTZ -- nullable, for extracted concepts
);
```
- **Indexes**:
  - `idx_learning_resources_user_id`
  - `idx_learning_resources_type`

### 16. goal_resources (junction)
```sql
CREATE TABLE goal_resources (
    goal_id UUID NOT NULL REFERENCES goals(id) ON DELETE CASCADE,
    resource_id UUID NOT NULL REFERENCES learning_resources(id) ON DELETE CASCADE,
    added_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (goal_id, resource_id)
);
```
- **Indexes**: (implicit from PK)

### 17. node_resources (junction)
```sql
CREATE TABLE node_resources (
    roadmap_node_id UUID NOT NULL REFERENCES roadmap_nodes(id) ON DELETE CASCADE,
    resource_id UUID NOT NULL REFERENCES learning_resources(id) ON DELETE CASCADE,
    added_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (roadmap_node_id, resource_id)
);
```
- **Indexes**: (implicit from PK)

### 18. session_violation_events
```sql
CREATE TABLE session_violation_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    session_id UUID NOT NULL REFERENCES focus_sessions(id) ON DELETE CASCADE,
    type TEXT NOT NULL CHECK (type IN ('tab_switch', 'fullscreen_exit', 'page_hidden', 'monk_mode_violation', 'paired_device_disconnected', 'explicit_exit')),
    occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    details JSONB
);
```
- **Indexes**:
  - `idx_session_violation_events_session_id`
  - `idx_session_violation_events_type`
  - `idx_session_violation_events_occurred_at`

### 19. ai_coach_interactions
```sql
CREATE TABLE ai_coach_interactions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    context JSONB NOT NULL, -- goals, roadmap, recent sessions, etc.
    suggestion_type TEXT NOT NULL CHECK (suggestion_type IN ('goal_clarification', 'roadmap_generation', 'session_recommendation', 'learning_advice', 'focus_environment')),
    suggestion_text TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    user_approved BOOLEAN, -- NULL = not acted on yet
    applied_at TIMESTAMPTZ -- NULL if not applied
);
```
- **Indexes**:
  - `idx_ai_coach_interactions_user_id`
  - `idx_ai_coach_interactions_created_at`
  - `idx_ai_coach_interactions_suggestion_type`

### 20. audit_events (from current code, keep for sensitive actions)
```sql
CREATE TABLE audit_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE SET NULL, -- nullable for system events
    event_type TEXT NOT NULL,
    ip INET,
    meta JSONB NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```
- **Indexes**:
  - `idx_audit_events_user_id`
  - `idx_audit_events_event_type`
  - `idx_audit_events_created_at`

### 21. integrity_events (from current code, keep for anti-cheat)
```sql
CREATE TABLE integrity_events (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    session_id UUID REFERENCES focus_sessions(id) ON DELETE SET NULL,
    event_type TEXT NOT NULL,
    detail JSONB NOT NULL DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```
- **Indexes**:
  - `idx_integrity_events_user_id`
  - `idx_integrity_events_session_id`
  - `idx_integrity_events_event_type`
  - `idx_integrity_events_created_at`

### 22. ratings (for ELO if we keep 1v1 ranked matches; optional per spec)
```sql
CREATE TABLE ratings (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    rating INTEGER NOT NULL DEFAULT 1000,
    wins INTEGER NOT NULL DEFAULT 0 CHECK (wins >= 0),
    losses INTEGER NOT NULL DEFAULT 0 CHECK (losses >= 0),
    draws INTEGER NOT NULL DEFAULT 0 CHECK (draws >= 0),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```
- **Indexes**: (implicit from PK)

### 23. ranked_matches (if we keep 1v1 matches; optional per spec)
```sql
CREATE TABLE ranked_matches (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    opponent_id UUID, -- nullable for vs. AI or anonymous
    outcome TEXT NOT NULL CHECK (outcome IN ('win', 'loss', 'draw')),
    xp_delta INTEGER NOT NULL DEFAULT 0, -- note: we may rename to points_delta, but spec avoids XP; we can use for cosmetic currency or discard
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
```
- **Indexes**:
  - `idx_ranked_matches_user_id`
  - `idx_ranked_matches_opponent_id`
  - `idx_ranked_matches_created_at`

## Relationships Summary
- `users` 1:1 `accounts`
- `users` 1:N `goals`, `focus_sessions`, `forest_trees`, `user_achievements`, `shop_purchases`, `learning_resources`, `ai_coach_interactions`, `audit_events`, `integrity_events`
- `goals` 1:1 `roadmaps` (optional, but one roadmap per goal)
- `roadmaps` 1:N `roadmap_nodes`
- `roadmap_nodes` N:M `learning_resources` (via `node_resources`)
- `goals` N:M `learning_resources` (via `goal_resources`)
- `focus_sessions` 1:1 `forest_trees` (optional, only on non‑failed outcomes)
- `focus_sessions` N:M `session_violation_events`
- `tree_species` 1:N `forest_trees`
- `achievement_definitions` 1:N `user_achievements`
- `ranked_periods` 1:N `ranked_period_entries`
- `users` 1:N `ranked_period_entries`
- `shop_items` 1:N `shop_purchases`
- `users` 1:N `shop_purchases`
- `ranked_matches` (optional) 2: `users` (user_id and opponent_id)

## Notes
- All `TEXT` fields that store enum-like values use `CHECK` constraints to enforce allowed values.
- `JSONB` is used for flexible, structured data (criteria, context, details, metadata).
- Indexes are added for common query patterns (lookups by user, status, dates, etc.).
- The schema avoids circular dependencies by making some relationships nullable (e.g., `focus_sessions.roadmap_node_id`).
- Unlock requirements for tree species are stored as absolute Points totals; the curve can be applied in the Forest Service when determining which species are unlocked for a user’s current Points.
- The `points_awarded` in `focus_sessions` is computed as `floor(active_focus_seconds / 60)` (spec: valid completed focus minutes / 10).
- The `cosmetic_currency_awarded` in `focus_sessions` is always 0; cosmetic currency is only earned via shop purchases (if we decide to charge Points for cosmetics) or kept separate. Per spec, Forest resources are conceptually separate from Points unless an explicit decision connects them. We’ll treat shop currency as Points (so purchasing a shop item reduces Points). Alternatively, we could introduce a separate cosmetic currency earned only via achievements? Spec says achievements grant +5 Points, not cosmetic currency. We’ll keep cosmetic currency as Points spent in shop, so the `accounts.cosmetic_currency` is actually the Points balance available for spending? Wait: we have `accounts.points` and `accounts.cosmetic_currency`. To avoid confusion, let’s rename:
  - `accounts.points` → total Points earned (progression, non‑spendable)
  - `accounts.cosmetic_currency` → Points available to spend in shop (initially 0, increased by converting Points? Or we earn cosmetic currency via achievements? Spec does not say.)
  Re-reading spec: "Achievements grant: +5 Points" and "Forest resources must remain conceptually separate from Points unless a specific design decision explicitly connects them." It does not define how cosmetic currency is earned. In the current code, cosmetic currency is earned via completed sessions (same as XP). We’ll change: completed sessions award Points (progression) and optionally cosmetic currency (for shop). But spec says Points = focus minutes / 10, and achievements give +5 Points. It does not mention cosmetic currency from sessions. To stay aligned, we’ll make cosmetic currency earnable only via achievements? That would double-count. Alternatively, we can have two separate currencies:
    - Progression Points (earned via sessions and achievements, used for ranked, unlocking roadmap nodes? Not specified.)
    - Cosmetic Points (earned via sessions? Or only via achieving milestones?) used in shop.
  However, the spec says: "Forest resources must remain conceptually separate from Points unless a specific design decision explicitly connects them." This implies we can decide to connect them (e.g., unlocking tree species requires Points spent). We’ll adopt:
    - Sessions award Progression Points (focus minutes / 10).
    - Achievements award +5 Progression Points.
    - Progression Points can be spent in the Shop to unlock tree species/variants (thus connecting Forest to Points via an explicit decision).
    - Therefore, we need a spendable Points balance. We’ll keep:
        - `accounts.total_points`: cumulative Points earned (never spent, for progression and ranked).
        - `accounts.available_points`: Points available to spend in shop (initially equal to total_points, reduced by purchases).
    But that complicates. Simpler: have one Points balance that is both progression and spendable. Then ranked uses the same Points (but spec says ranked should track successful/unsuccessful sessions, not Points). We’ll keep ranked separate.
    Let’s define:
        - `accounts.points`: total Points earned (focus minutes / 10 + achievement bonuses). This is the progression metric and also the currency used in shop.
        - Ranked uses `successful_sessions` and `unsuccessful_sessions` (not Points).
    Then, when a user buys a shop item, we subtract from `accounts.points`. This means spending Points reduces the progression total, which might affect unlocks (if unlocks depend on total Points). We’ll make unlocks depend on `total_points_earned` (lifetime) rather than current balance. So we add:
        - `accounts.lifetime_points`: cumulative Points earned, never decreases.
        - `accounts.current_points`: spendable balance (starts at 0, increased by converting lifetime_points? Or we earn points in two streams?).
    To avoid overcomplication, we’ll follow the current code’s approach but rename XP to Points and keep cosmetic currency as a separate currency earned via sessions (same rate as Points) and achievements? But spec only mentions Points for achievements.
    Given the ambiguity, we’ll stick to the domain model we wrote earlier: `accounts.points` (non‑negative, server‑authoritative) and `accounts.cosmetic_currency` (non‑negative, used only in shop). We’ll define:
        - Sessions award `points` = floor(active_focus_seconds / 60) and `cosmetic_currency` = 0 (no cosmetic from sessions).
        - Achievements award `points` = +5 (and optionally cosmetic currency? Spec doesn’t say, so we’ll not award cosmetic currency for achievements).
        - How is cosmetic currency earned? We’ll leave it as earnable only via a separate mechanism (e.g., completing certain roadmap nodes) or not earnable at all initially—only granted via admin or special events. For V1, we can set cosmetic currency to 0 and only allow purchasing starter species (cost 0). This keeps the shop working without introducing a new earning mechanism.
    Alternatively, we can earn cosmetic currency via sessions at a different rate (e.g., 1 cosmetic per 10 focus minutes) but that mirrors Points. We’ll decide later.
    For the database model, we keep the columns as defined and let the business logic decide earning rates.
- The `wither` column in `accounts` is carried over from current code (0‑100) as an optional visual penalty; we leave it to the Forest Service to interpret.

## Next Steps
Create migration scripts to apply this schema to a PostgreSQL instance. Ensure data from the current SQLite database can be migrated (if needed) via a one‑time script.

---
*This database model is the foundation for persistence in the target architecture.*