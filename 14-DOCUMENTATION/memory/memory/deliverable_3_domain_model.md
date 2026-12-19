# Deliverable 3: Domain Model

## Overview
The domain model captures the core business concepts of TIMBERLOOP, independent of persistence or UI concerns. It emphasizes the primary loop: Goals → Roadmap → Focus Session → Verified Outcome → Progress (Points, Forest, Achievements, Ranked) → AI Guidance → Improved Next Session.

## Core Entities

### 1. User
- **Attributes**:
  - `id`: UUID
  - `email`: string (unique)
  - `username`: string (unique, display name)
  - `password_hash`: string (bcrypt/argon2id)
  - `created_at`: timestamp
  - `updated_at`: timestamp
  - `preferences`: JSON (optional: theme, notifications, audio environment, etc.)
- **Relationships**:
  - One-to-One: Account (holds Points and cosmetic currency)
  - One-to-Many: Goals
  - One-to-Many: Sessions
  - One-to-Many: Achievements (through UserAchievement)
  - One-to-Many: Roadmaps
  - One-to-Many: Forest (trees planted)
  - One-to-Many: Ranked entries (if separate table)
  - One-to-Many: Shop purchases

### 2. Account
- **Attributes**:
  - `id`: UUID
  - `user_id`: UUID (FK to User)
  - `points`: integer (non-negative, server‑authoritative)
  - `cosmetic_currency`: integer (non‑negative, earned via achievements or separate rewards? Spec: Achievements grant +5 Points; cosmetic currency is separate shop currency, possibly earned via Points spending? We'll define cosmetic currency as earned solely through Points spending in shop, not via achievements. Achievements give Points only.)
  - `wither`: integer (0‑100, optional visual penalty for failed sessions? Spec mentions wither in current code; we may keep as optional visual feedback but not core progression.)
  - `created_at`: timestamp
  - `updated_at`: timestamp
- **Notes**: Points are the sole progression currency; cosmetic currency is used only in Shop for visual unlocks (tree variants, forest cosmetics). Both are non‑negative and cannot go negative.

### 3. Goal
- **Attributes**:
  - `id`: UUID
  - `user_id`: UUID (FK)
  - `title`: string
  - `description`: text (optional)
  - `category`: string (optional, e.g., "Career", "Learning", "Health")
  - `target_date`: date (optional)
  - `priority`: enum (low, medium, high) or integer
  - `status`: enum (not_started, in_progress, completed, paused, abandoned)
  - `created_at`: timestamp
  - `updated_at`: timestamp
- **Relationships**:
  - One-to-Many: Roadmap nodes (a goal may have one roadmap; alternatively, a goal zero‑or‑one roadmap)
  - Zero-or-One: Roadmap (a goal has at most one active roadmap)
  - Many-to-Many: Learning resources (notes, PDFs) via GoalResource

### 4. Roadmap
- **Attributes**:
  - `id`: UUID
  - `goal_id`: UUID (FK, unique – one roadmap per goal)
  - `version`: integer (incremental, for audit)
  - `generated_by`: enum (user, ai) – indicates who created the latest version
  - `is_approved`: boolean (user must approve AI proposals before they become active)
  - `created_at`: timestamp
  - `updated_at`: timestamp
- **Relationships**:
  - One-to-Many: RoadmapNodes
  - One-to-One: Goal

### 5. RoadmapNode
- **Attributes**:
  - `id`: UUID
  - `roadmap_id`: UUID (FK)
  - `title`: string
  - `description`: text (optional)
  - `order`: integer (position in hierarchy)
  - `parent_id`: UUID (self‑referencing FK for hierarchy, nullable for top‑level)
  - `status`: enum (not_started, in_progress, completed, blocked)
  - `estimated_effort_minutes`: integer (optional)
  - `actual_effort_minutes`: integer (optional, summed from sessions)
  - `prerequisite_ids`: array of UUIDs (optional, could be separate table)
  - `created_at`: timestamp
  - `updated_at`: timestamp
- **Relationships**:
  - Many-to-One: Roadmap
  - Many-to-One: Parent RoadmapNode (for hierarchy)
  - Many-to-Many: Sessions (a session can be associated with a node; a node can have many sessions)
  - Many-to-Many: Learning resources (NodeResource)

### 6. FocusSession
- **Attributes**:
  - `id`: UUID
  - `user_id`: UUID (FK)
  - `roadmap_node_id`: UUID (FK, nullable – session may be tied to a node or just goal)
  - `goal_id`: UUID (FK, denormalized for convenience)
  - `mode`: enum (pomodoro, monk, free) – monk mode enables stricter rules
  - `requested_duration_minutes`: integer (1‑120)
  - `started_at`: timestamp
  - `ended_at`: timestamp (nullable while running)
  - `active_focus_seconds`: integer (non‑negative, server‑calculated from start/end minus pauses/violations)
  - `status`: enum (created, ready, running, paused, completed, failed, cancelled)
  - `outcome`: enum (null while running, completed, partial, failed, cancelled) – derived from active seconds vs requested
  - `failure_reason`: text (optional, e.g., "tab_switch", "monk_mode_violation", "abandoned")
  - `points_awarded`: integer (non‑null on terminal state, computed as floor(active_focus_seconds / 60))
  - `cosmetic_currency_awarded`: integer (always 0 – cosmetic currency only via shop)
  - `created_at`: timestamp
  - `updated_at`: timestamp
- **Relationships**:
  - Many-to-One: User
  - Many-to-One: Goal (denormalized for quick lookup)
  - Many-to-One: RoadmapNode (optional)
  - One-to-One: SessionTree (or link to Forest via tree_id)
  - Many-to-Many: SessionViolationEvents (if we want fine‑grained audit)

### 7. SessionTree (or directly Forest Tree)
Instead of a separate table, we can store tree planting as part of Forest entry. But we need to link session to tree for audit.
- **Attributes** (if separate):
  - `id`: UUID
  - `session_id`: UUID (FK)
  - `tree_id`: UUID (FK to ForestTree)
- Or we embed session_id in ForestTree.

### 8. ForestTree (planted tree)
- **Attributes**:
  - `id`: UUID
  - `user_id`: UUID (FK)
  - `session_id`: UUID (FK to FocusSession, nullable if tree planted outside session? All trees come from sessions.)
  - `species_id`: UUID (FK to TreeSpecies)
  - `life_stage`: enum (seed, sapling, bush, small, mature) – or integer stage 1‑5
  - `position_x`: real (for grid placement)
  - `position_y`: real
  - `position_z`: real
  - `rotation_y`: real (0‑2π)
  - `scale`: real (0.8‑1.2)
  - `seed`: integer (for procedural variance)
  - `alive`: boolean (dead if session failed?)
  - `focus_minutes`: integer (derived from session)
  - `planted_at`: timestamp
  - `created_at`: timestamp
  - `updated_at`: timestamp
- **Relationships**:
  - Many-to-One: User
  - Many-to-One: Session (source session)
  - Many-to-One: TreeSpecies

### 9. TreeSpecies
- **Attributes**:
  - `id`: UUID (or short string like "oak", "birch")
  - `name`: string (display name)
  - `rarity`: enum (common, uncommon, rare, epic, legendary) – influences unlock curve
  - `unlock_requirement`: integer (total Points needed to unlock) – calculated from curve, not stored per species? Could store base cost and formula.
  - `blurb`: string (short description)
  - `asset_stage_1`: string (path or identifier)
  - `asset_stage_2`: string
  - `asset_stage_3`: string
  - `asset_stage_4`: string
  - `asset_stage_5`: string
  - `animation_metadata`: JSON (optional)
  - `created_at`: timestamp
- **Notes**: The unlock curve is a function `f(rarity, index)` that yields Points required. We may store `base_cost` and `rarity_multiplier`.

### 10. Achievement
- **Attributes**:
  - `id`: UUID
  - `user_id`: UUID (FK)
  - `achievement_definition_id`: UUID (FK to AchievementDefinition) – allows reuse of definitions
  - `unlocked_at`: timestamp
  - `points_awarded`: integer (always +5 per spec, but could vary)
- **Relationships**:
  - Many-to-One: User
  - Many-to-One: AchievementDefinition

### 11. AchievementDefinition
- **Attributes**:
  - `id`: UUID
  - `code`: string (unique, e.g., "first_session", "streak_7", "points_100")
  - `title`: string
  - `description`: text
  - `criteria`: JSON (defines condition, e.g., `{type: "session_count", threshold: 1}` or `{type: "streak", days: 7}`)
  - `points_reward`: integer (default +5)
  - `is_active`: boolean
  - `created_at`: timestamp
- **Notes**: Criteria are evaluated by Achievement Service listening to relevant events.

### 12. RankedEntry (or Leaderboard view)
We can compute leaderboard on demand from session aggregates, but for performance we may store a materialized view.
- **Attributes** (if stored):
  - `id`: UUID
  - `user_id`: UUID (FK)
  - `successful_sessions`: integer
  - `unsuccessful_sessions`: integer
  - `successful_focus_minutes`: integer (optional)
  - `rank`: integer (computed, or store rating)
  - `rating`: integer (ELO‑style if we keep 1v1, but spec wants simple leaderboard; we can store score = successful_sessions - unsuccessful_sessions*weight)
  - `updated_at`: timestamp
- **Relationships**:
  - Many-to-One: User
- **Spec**: Ranked period resets weekly/monthly; we may have a RankedPeriod table and entries per period.

### 13. RankedPeriod
- **Attributes**:
  - `id`: UUID
  - `start_date`: timestamp
  - `end_date`: timestamp
  - `type`: enum (weekly, monthly, custom)
  - `is_active`: boolean
- **Relationships**:
  - One-to-Many: RankedPeriodEntry (user stats for that period)

### 14. RankedPeriodEntry
- **Attributes**:
  - `id`: UUID
  - `period_id`: UUID (FK)
  - `user_id`: UUID (FK)
  - `successful_sessions`: integer
  - `unsuccessful_sessions`: integer
  - `successful_focus_minutes`: integer
  - `score`: integer (derived formula)
  - `rank`: integer (computed per period)
  - `updated_at`: timestamp
- **Relationships**:
  - Many-to-One: RankedPeriod
  - Many-to-One: User

### 15. ShopItem (cosmetic variants)
- **Attributes**:
  - `id`: UUID
  - `species_id`: UUID (FK to TreeSpecies, nullable if item is forest cosmetic like ground texture)
  - `name`: string
  - `description`: text
  - `cost_points`: integer (Points required to purchase)
  - `currency`: enum (points) – only Points used for shop per spec? Spec says Forest resources separate from Points unless explicit decision; we keep shop currency = Points.
  - `is_purchased_by_user`: boolean (computed via join)
  - `created_at`: timestamp
- **Relationships**:
  - Many-to-One: TreeSpecies (optional)
  - Many-to-Many: User (via ShopPurchase)

### 16. ShopPurchase
- **Attributes**:
  - `id`: UUID
  - `user_id`: UUID (FK)
  - `shop_item_id`: UUID (FK)
  - `purchased_at`: timestamp
- **Relationships**:
  - Many-to-One: User
  - Many-to-One: ShopItem

### 17. LearningResource (notes, PDFs, etc.)
- **Attributes**:
  - `id`: UUID
  - `user_id`: UUID (FK)
  - `title`: string
  - `type`: enum (pdf, text, video, audio, link)
  - `url_or_path`: string (storage reference)
  - `uploaded_at`: timestamp
  - `processed_at`: timestamp (optional, for extracted concepts)
- **Relationships**:
  - Many-to-One: User
  - Many-to-Many: Goal (via GoalResource)
  - Many-to-Many: RoadmapNode (via NodeResource)

### 18. GoalResource (junction)
- **Attributes**:
  - `goal_id`: UUID (FK)
  - `resource_id`: UUID (FK)
  - `added_at`: timestamp

### 19. NodeResource (junction)
- **Attributes**:
  - `roadmap_node_id`: UUID (FK)
  - `resource_id`: UUID (FK)
  - `added_at`: timestamp

### 20. SessionViolationEvent (for Monk Mode, page visibility, etc.)
- **Attributes**:
  - `id`: UUID
  - `session_id`: UUID (FK)
  - `type`: enum (tab_switch, fullscreen_exit, page_hidden, monk_mode_violation, paired_device_disconnected, explicit_exit)
  - `occurred_at`: timestamp
  - `details`: JSON (optional)
- **Relationships**:
  - Many-to-One: Session

### 21. AI Coach Interaction (log of suggestions, not commands)
- **Attributes**:
  - `id`: UUID
  - `user_id`: UUID (FK)
  - `context`: JSON (goals, roadmap, recent sessions, etc.)
  - `suggestion_type`: enum (goal_clarification, roadmap_generation, session_recommendation, learning_advice, focus_environment)
  - `suggestion_text`: text
  - `created_at`: timestamp
  - `user_approved`: boolean (nullable – if user acts on it)
  - `applied_at`: timestamp (nullable)
- **Notes**: AI never mutates state directly; only logs suggestions.

## Aggregates & Read Models (Projected from Events)
- **UserProgress**: points, cosmetic_currency, achievement count, streak, rank (derived from events)
- **ForestView**: list of trees with species and stage for 3D rendering
- **Leaderboard**: ranked entries per period (materialized view updated via RankedService)
- **GoalProgress**: completion percentage of goal based on roadmap nodes
- **RoadmapProgress**: completion percentage of roadmap

## Domain Events (Emitted by Services)
- `USER_REGISTERED`
- `USER_LOGGED_IN`
- `SESSION_CREATED`
- `SESSION_STARTED`
- `SESSION_PAUSED`
- `SESSION_RESUMED`
- `SESSION_COMPLETED` (with active_focus_seconds, outcome)
- `SESSION_FAILED` (with reason)
- `SESSION_CANCELLED`
- `POINTS_AWARDED` (user_id, points, reason: session_completion or achievement)
- `ACHIEVEMENT_UNLOCKED` (user_id, achievement_id, points_awarded)
- `TREE_PLANTED` (user_id, session_id, tree_id, species_id, stage)
- `FOREST_UPDATED` (user_id) – optional, could be inferred from tree planted
- `GOAL_CREATED`
- `GOAL_UPDATED`
- `ROADMAP_GENERATED` (AI proposal)
- `ROADMAP_APPROVED` (user approval)
- `ROADMAP_NODE_COMPLETED`
- `SHOP_ITEM_PURCHASED`
- `RANKED_PERIOD_STARTED`
- `RANKED_PERIOD_ENDED`
- `RANKED_ENTRY_UPDATED` (after session)
- `AI_SUGGESTION_PROVIDED`
- `USER_PREFERENCES_UPDATED`

These events are published to an in‑memory broker (or Redis) and consumed by services to update projections, trigger side effects (e.g., award Points for achievement), and maintain audit trails.

## Invariants & Constraints
- Points ≥ 0; can only increase via POINTS_AWARDED events (session completion or achievement).
- Cosmetic currency ≥ 0; only decreases via shop purchases (if we decide to charge Points for cosmetics) – actually spec says Forest resources separate from Points unless explicit decision; we may keep cosmetic currency as Points spent in shop, so it decreases when buying shop items.
- A user’s Points balance = sum of all POINTS_AWARDED events for that user (no direct setting).
- Achievement unlock always awards exactly +5 Points (or as defined in AchievementDefinition).
- Session outcome determined server‑side: outcome = 'completed' if active_focus_seconds >= requested_duration_seconds; 'partial' if active_focus_seconds >= MIN_PARTIAL_SECONDS (8 min) but < requested; else 'failed'. Spec says Points = valid completed focus minutes / 10 → floor(active_focus_seconds / 60). We'll adopt that.
- A session can only terminalize once (status moves to terminal state).
- Tree planting only occurs on session completion with outcome != 'failed' (spec: completed → small tree, partial → bush, failed → no tree? Spec: first meaningful tree should be difficult; we'll align with current: completed → small, partial → bush, failed → none.)
- Ranked entry updates only on terminal session status.
- AI suggestions never modify Goals, Roadmap, Points, Rank, or Achievement state directly; they are logged and may be acted upon by user via explicit API calls.

## Visualization
(Conceptual diagram omitted; see artifact-diagramming skill if needed.)

---
*This domain model serves as the single source of truth for business logic. All services, API controllers, and event handlers must adhere to these definitions.*