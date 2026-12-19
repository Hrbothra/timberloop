# Deliverable 5: Event Model

## Overview
TIMBERLOOP adopts an event‑driven architecture where domain services emit structured events upon state changes. Other services, read‑model projectors, and side‑effect handlers subscribe to these events to maintain consistency without duplicating business logic.

This document defines the canonical events, their attributes, and the services that typically emit and consume them. Events are immutable facts; they are never altered or deleted. Corrections are represented by new events (e.g., `POINTS_REVERSED`).

## Event Publication
- Services publish events via a lightweight in‑memory broker (or Redis for horizontal scaling).
- Each event includes:
  - `event_id`: UUID (unique identifier)
  - `occurred_at`: TIMESTAMPTZ (when the event was generated)
  - `version`: integer (schema version of the event payload)
  - `payload`: JSONB (the event‑specific data)
- Events are persisted to an event store (append‑only table) for audit and replay capability.

## Core Events

### 1. User Lifecycle
#### `USER_REGISTERED`
- **Emitted by**: Auth Service (after successful registration)
- **Payload**:
  ```json
  {
    "user_id": "uuid",
    "email": "string",
    "username": "string",
    "created_at": "timestamp"
  }
  ```
- **Consumed by**:
  - Accounts Service (create initial account record)
  - Achievement Service (check for starter achievements)
  - Audit Service (log registration)

#### `USER_LOGGED_IN`
- **Emitted by**: Auth Service (after successful login)
- **Payload**:
  ```json
  {
    "user_id": "uuid",
    "session_id": "uuid", // auth session
    "logged_in_at": "timestamp"
  }
  ```
- **Consumed by**:
  - Audit Service
  - Activity Services (update last login)

### 2. Focus Session Lifecycle
#### `SESSION_CREATED`
- **Emitted by**: Session Service (when a session is initialized but not yet started)
- **Payload**:
  ```json
  {
    "session_id": "uuid",
    "user_id": "uuid",
    "goal_id": "uuid", // nullable
    "roadmap_node_id": "uuid", // nullable
    "mode": "pomodoro|monk|free",
    "requested_duration_minutes": "integer",
    "created_at": "timestamp"
  }
  ```
- **Consumed by**:
  - Session Violation Monitor (start listening for tab visibility, etc.)
  - Analytics (session initiation)

#### `SESSION_STARTED`
- **Emitted by**: Session Service (when session transitions to running)
- **Payload**:
  ```json
  {
    "session_id": "uuid",
    "started_at": "timestamp"
  }
  ```
- **Consumed by**:
  - Session Timer (backend tick or delegate to frontend heartbeat)
  - Monk Mode Enforcer (if monk mode, start monitoring)

#### `SESSION_PAUSED`
- **Emitted by**: Session Service (when session is paused)
- **Payload**:
  ```json
  {
    "session_id": "uuid",
    "paused_at": "timestamp"
  }
  ```
- **Consumed by**:
  - Session Timer (pause backend tick)
  - Monk Mode Enforcer (pause monitoring)

#### `SESSION_RESUMED`
- **Emitted by**: Session Service (when session resumes from pause)
- **Payload**:
  ```json
  {
    "session_id": "uuid",
    "resumed_at": "timestamp"
  }
  ```
- **Consumed by**:
  - Session Timer (resume backend tick)
  - Monk Mode Enforcer (resume monitoring)

#### `SESSION_COMPLETED`
- **Emitted by**: Session Service (when session ends with sufficient active focus)
- **Payload**:
  ```json
  {
    "session_id": "uuid",
    "user_id": "uuid",
    "goal_id": "uuid",
    "roadmap_node_id": "uuid", // nullable
    "active_focus_seconds": "integer",
    "requested_duration_seconds": "integer",
    "outcome": "completed",
    "completed_at": "timestamp",
    "points_awarded": "integer", // floor(active_focus_seconds / 60)
    "cosmetic_currency_awarded": "integer" // 0 in V1
  }
  ```
- **Consumed by**:
  - Points Service (award points, apply daily cap)
  - Achievement Service (check session‑based achievements)
  - Forest Service (plant tree with stage based on outcome)
  - Ranked Service (increment successful sessions)
  - Stats Service (update history)
  - Audit Service (log completion)

#### `SESSION_FAILED`
- **Emitted by**: Session Service (when session ends insufficiently or due to violation)
- **Payload**:
  ```json
  {
    "session_id": "uuid",
    "user_id": "uuid",
    "goal_id": "uuid",
    "roadmap_node_id": "uuid", // nullable
    "active_focus_seconds": "integer",
    "requested_duration_seconds": "integer",
    "outcome": "failed",
    "failed_at": "timestamp",
    "failure_reason": "tab_switch|monk_mode_violation|page_hidden|paired_device_disconnected|explicit_exit|abandoned",
    "points_awarded": "integer", // 0
    "cosmetic_currency_awarded": "integer" // 0
  }
  ```
- **Consumed by**:
  - Points Service (no points awarded, but may apply negative adjustment? Spec says invalid sessions may cause negative adjustment per ranking/progression rules; we’ll let Points Service handle any reversal if needed.)
  - Achievement Service (check for negative achievements? Not specified.)
  - Forest Service (no tree planted)
  - Ranked Service (increment unsuccessful sessions)
  - Stats Service (update history)
  - Audit Service (log failure)

#### `SESSION_CANCELLED`
- **Emitted by**: Session Service (when user cancels before completion)
- **Payload**:
  ```json
  {
    "session_id": "uuid",
    "cancelled_at": "timestamp"
  }
  ```
- **Consumed by**:
  - Session Timer (stop)
  - Monk Mode Enforcer (stop)
  - Stats Service (maybe record as cancelled?)

### 3. Points and Economy
#### `POINTS_AWARDED`
- **Emitted by**: Points Service (after calculating points from session or achievement)
- **Payload**:
  ```json
  {
    "user_id": "uuid",
    "points": "integer", // amount added
    "reason": "session_completion|achievement_unlock|adjustment",
    "related_id": "uuid", // session_id or achievement_id
    "awarded_at": "timestamp"
  }
  ```
- **Consumed by**:
  - Accounts Service (increment points balance)
  - Audit Service (log points change)
  - Ranked Service? (if ranked uses points, but spec says ranked uses session counts; we’ll not consume)

#### `POINTS_REVERSED`
- **Emitted by**: Points Service (when points are removed, e.g., daily cap exceeded or anti‑cheat reversal)
- **Payload**:
  ```json
  {
    "user_id": "uuid",
    "points": "integer", // amount removed (positive)
    "reason": "daily_cap|anti_cheat|adjustment",
    "related_id": "uuid",
    "reversed_at": "timestamp"
  }
  ```
- **Consumed by**:
  - Accounts Service (decrement points balance)
  - Audit Service (log reversal)

### 4. Achievements
#### `ACHIEVEMENT_UNLOCKED`
- **Emitted by**: Achievement Service (when criteria are met)
- **Payload**:
  ```json
  {
    "user_id": "uuid",
    "achievement_definition_id": "uuid",
    "achievement_code": "string", // denormalized for convenience
    "unlocked_at": "timestamp",
    "points_awarded": "integer" // typically +5
  }
  ```
- **Consumed by**:
  - Points Service (award the points)
  - Accounts Service (optional, if points awarded via Points Service; but we can have Points Service emit POINTS_AWARDED and Accounts listen to that)
  - Audit Service (log unlock)
  - Notification Service (show toast/badge)

### 5. Forest
#### `TREE_PLANTED`
- **Emitted by**: Forest Service (when a tree is persisted after a session)
- **Payload**:
  ```json
  {
    "tree_id": "uuid",
    "user_id": "uuid",
    "session_id": "uuid", // nullable if tree planted outside session? All trees from sessions.
    "species_id": "uuid",
    "life_stage": "integer", // 1-5
    "focus_minutes": "integer",
    "planted_at": "timestamp",
    "position": [ "real", "real", "real" ], // x,y,z
    "rotation_y": "real",
    "scale": "real",
    "seed": "integer"
  }
  ```
- **Consumed by**:
  - Audit Service (log planting)
  - Stats Service (update forest count)
  - Frontend projector (update 3D forest view)

#### `FOREST_UPDATED`
- **Emitted by**: Forest Service (optional, when forest metadata changes)
- **Payload**:
  ```json
  {
    "user_id": "uuid",
    "updated_at": "timestamp"
  }
  ```
- **Consumed by**:
  - Frontend projector (trigger refresh of forest list)

### 6. Goals and Roadmap
#### `GOAL_CREATED`
- **Emitted by**: Goals Service (after user creates a goal)
- **Payload**:
  ```json
  {
    "goal_id": "uuid",
    "user_id": "uuid",
    "title": "string",
    "description": "string",
    "category": "string",
    "target_date": "date",
    "priority": "integer",
    "created_at": "timestamp"
  }
  ```

#### `GOAL_UPDATED`
- **Emitted by**: Goals Service (when goal fields change)
- **Payload**:
  ```json
  {
    "goal_id": "uuid",
    "changes": { /* partial fields */ },
    "updated_at": "timestamp"
  }
  ```

#### `ROADMAP_GENERATED`
- **Emitted by**: Roadmap Service (when AI proposes a roadmap)
- **Payload**:
  ```json
  {
    "roadmap_id": "uuid",
    "goal_id": "uuid",
    "version": "integer",
    "generated_by": "ai",
    "is_approved": false,
    "nodes": [ { "id": "uuid", "title": "string", "order": "integer", ... } ],
    "generated_at": "timestamp"
  }
  ```
- **Consumed by**:
  - Notification Service (alert user to review)
  - Audit Service (log AI proposal)

#### `ROADMAP_APPROVED`
- **Emitted by**: Roadmap Service (when user approves AI proposal or creates own)
- **Payload**:
  ```json
  {
    "roadmap_id": "uuid",
    "version": "integer",
    "approved_at": "timestamp"
  }
  ```

#### `ROADMAP_NODE_COMPLETED`
- **Emitted by**: Roadmap Service (when a node’s effort satisfies criteria)
- **Payload**:
  ```json
  {
    "roadmap_node_id": "uuid",
    "roadmap_id": "uuid",
    "completed_at": "timestamp"
  }
  ```
- **Consumed by**:
  - Achievement Service (check roadmap‑based achievements)
  - Stats Service (update progress)

### 7. Shop
#### `SHOP_ITEM_PURCHASED`
- **Emitted by**: Shop Service (after successful purchase)
- **Payload**:
  ```json
  {
    "purchase_id": "uuid",
    "user_id": "uuid",
    "shop_item_id": "uuid",
    "item_name": "string",
    "cost_points": "integer",
    "purchased_at": "timestamp"
  }
  ```
- **Consumed by**:
  - Points Service (deduct points from user’s balance via POINTS_REVERSED or direct deduction? We’ll have Points Service emit POINTS_REVERSED for spends.)
  - Accounts Service ***?*** Actually we’ll have Shop Service call Points Service to deduct points, which emits POINTS_REVERSED; Accounts listens to that.
  - Audit Service (log purchase)
  - Inventory Service (if we track stock, but cosmetics are unlimited)

### 8. Ranked
#### `RANKED_ENTRY_UPDATED`
- **Emitted by**: Ranked Service (after processing a session outcome)
- **Payload**:
  ```json
  {
    "user_id": "uuid",
    "period_id": "uuid",
    "successful_sessions": "integer",
    "unsuccessful_sessions": "integer",
    "successful_focus_minutes": "integer",
    "score": "integer",
    "rank": "integer",
    "updated_at": "timestamp"
  }
  ```
- **Consumed by**:
  - Audit Service (log ranked change)
  - Frontend projector (update leaderboard display)

#### `RANKED_PERIOD_STARTED`
- **Emitted by**: Ranked Service (when a new period begins)
- **Payload**:
  ```json
  {
    "period_id": "uuid",
    "type": "weekly|monthly|custom",
    "start_date": "timestamp",
    "end_date": "timestamp",
    "started_at": "timestamp"
  }
  ```

#### `RANKED_PERIOD_ENDED`
- **Emitted by**: Ranked Service (when period ends)
- **Payload**:
  ```json
  {
    "period_id": "uuid",
    "ended_at": "timestamp"
  }
  ```

### 9. AI Coach
#### `AI_SUGGESTION_PROVIDED`
- **Emitted by**: AI Coach Service (after generating a suggestion)
- **Payload**:
  ```json
  {
    "interaction_id": "uuid",
    "user_id": "uuid",
    "context": { /* goals, roadmap, recent sessions, etc. */ },
    "suggestion_type": "goal_clarification|roadmap_generation|session_recommendation|learning_advice|focus_environment",
    "suggestion_text": "string",
    "created_at": "timestamp"
  }
  ```
- **Consumed by**:
  - Audit Service (log AI interaction)
  - Frontend (display suggestion in chat)
  - Notification Service (optional nudge)

### 10. Violations and Integrity
#### `SESSION_VIOLATION_OCCURRED`
- **Emitted by**: Session Violation Monitor (backend or frontend via heartbeat)
- **Payload**:
  ```json
  {
    "violation_id": "uuid",
    "session_id": "uuid",
    "type": "tab_switch|fullscreen_exit|page_hidden|monk_mode_violation|paired_device_disconnected|explicit_exit",
    "occurred_at": "timestamp",
    "details": { /* optional */ }
  }
  ```
- **Consumed by**:
  - Session Service (may transition session to failed based on policy)
  - Integrity Service (log integrity event)
  - Audit Service

### 11. Administrative / Audit
#### `AUDIT_EVENT_LOGGED`
- **Emitted by**: Audit Service (after persisting an audit record)
- **Payload**:
  ```json
  {
    "audit_id": "uuid",
    "user_id": "uuid", // nullable
    "event_type": "string",
    "ip": "string",
    "meta": { /* arbitrary */ },
    "logged_at": "timestamp"
  }
  ```
- **Consumed by**: (typically none; used for replay)

#### `INTEGRITY_EVENT_LOGGED`
- **Emitted by**: Integrity Service
- **Payload**:
  ```json
  {
    "integrity_id": "uuid",
    "user_id": "uuid",
    "session_id": "uuid",
    "event_type": "string",
    "detail": { /* arbitrary */ },
    "logged_at": "timestamp"
  }
  ```

## Event Schema Versioning
- Each event type includes a `version` field in the envelope.
- When the payload structure changes, increment the version.
- Consumers should check the version and handle known versions; ignore unknown versions or log warnings.

## Replay and Read Models
- Events are stored in an `event_store` table (append‑only).
- Read‑model projectors (e.g., for leaderboard, forest view, achievement progress) subscribe to relevant events and update projection tables.
- On service startup, projectors can rebuild state by replaying events from the beginning or from a snapshot.

## Example Flow: Session Completion
1. Frontend sends `/api/session/complete` with claimed active seconds.
2. Session Service validates, computes authoritative active seconds, determines outcome.
3. Session Service updates `focus_sessions` row and emits `SESSION_COMPLETED`.
4. Points Service receives event, calculates points (floor(active_focus_seconds/60)), applies daily cap, emits `POINTS_AWARDED`.
5. Accounts Service receives `POINTS_AWARDED`, increments user’s points balance.
6. Achievement Service receives `SESSION_COMPLETED`, checks criteria, if met emits `ACHIEVEMENT_UNLOCKED`.
7. Points Service receives `ACHIEVEMENT_UNLOCKED`, emits `POINTS_AWARDED` (+5).
8. Forest Service receives `SESSION_COMPLETED`, determines tree stage (completed→small, partial→bush, failed→none), emits `TREE_PLANTED`.
9. Ranked Service receives `SESSION_COMPLETED` or `SESSION_FAILED`, updates successful/unsuccessful counts, emits `RANKED_ENTRY_UPDATED`.
10. Stats Service receives session events, updates history.
11. Audit Service receives all events, logs to audit table.
12. Frontend projectors listen to points, forest, ranked, etc., events to update UI optimistically.

## Implementation Notes
- Use a lightweight Pub/Sub library (e.g., `tiny-emitter`, `events` Node core, or Redis `PUB/SUB`).
- Ensure event handlers are idempotent (same event processed multiple times yields same result).
- Dead‑letter queues for failed handlers.
- Monitor event lag (time between event emission and processing by slowest consumer).

---
*This event model defines the backbone of TIMBERLOOP’s domain‑driven, event‑sourced architecture.*