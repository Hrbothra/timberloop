# Deliverable 10: Timer/Session State Machine

## Overview
The session timer is the core execution mechanism of TIMBERLOOP. This document defines the authoritative session lifecycle, including states, transitions, policies, and the data captured at each stage. All state transitions are enforced server‑side; the client may request transitions but the server validates and applies them.

## 1. Session States
A session progresses through the following discrete states:

| State | Description |
|-------|-------------|
| `created` | Session object instantiated but not yet ready to start (e.g., after `/api/session/start` but before user confirms). |
| `ready` | Session is prepared; user has pressed “Start” and the server has validated the request. Awaiting the first tick from the session timer (or heartbeat from client). |
| `running` | Session is actively counting focus time. The server (or a trusted client‑heartbeat) is tracking elapsed time and detecting violations. |
| `paused` | Session is temporarily halted (only allowed where policy permits). No focus time accumulates. |
| `completed` | Session ended successfully (met the focus requirement). |
| `failed` | Session ended unsuccessfully (did not meet focus requirement or violated rules). |
| `cancelled` | Session terminated by user before completion, without penalty. |

## 2. Session Data
Each session record includes:

| Field | Type | Description |
|-------|------|-------------|
| `id` | UUID | Unique identifier |
| `user_id` | UUID | FK to user |
| `goal_id` | UUID | FK to goal (denormalized for quick lookup) |
| `roadmap_node_id` | UUID | FK to roadmap node (optional) |
| `mode` | enum (`pomodoro`, `monk`, `free`) | Session mode; `monk` enables stricter rules |
| `requested_duration_minutes` | integer (1‑120) | User‑requested length |
| `started_at` | timestamp | When session entered `running` state |
| `ended_at` | timestamp | When session left `running` (terminal states) |
| `active_focus_seconds` | integer | Server‑validated seconds of focus (excluding pauses/violations) |
| `status` | enum (as above) | Current state |
| `outcome` | enum (`completed`, `partial`, `failed`, `cancelled`) | Derived from `active_focus_seconds` vs `requested` and any violations; `null` while non‑terminal |
| `failure_reason` | text | Optional reason for `failed` state (e.g., `tab_switch`, `monk_mode_violation`) |
| `points_awarded` | integer | Points to award (computed server‑side) |
| `cosmetic_currency_awarded` | integer | Cosmetic currency to award (0 in V1; could be same as points if we decide) |
| `reward_eligible` | boolean | Whether the session qualifies for any Points/cosmetic award (based on outcome and daily cap) |
| `created_at` | timestamp | Record creation time |
| `updated_at` timestamp | Record last update time |

## 3. State Transition Rules
Transitions are triggered by API calls (`/api/session/start`, `/api/session/complete`, `/api/session/fail`, `/api/session/cancel`, `/api/session/pause`, `/api/session/resume`) or internal events (violation detection, timer tick). The server validates each transition.

### 3.1 Allowed Transitions
```
created  → ready   (via start request validation)
ready    → running (when session timer begins)
running  → paused  (if pause allowed)
running  → completed (when timer expires and sufficient focus)
running  → failed   (when violation occurs or timer expires with insufficient focus)
running  → cancelled (user‑initiated cancel)
paused   → running  (when resumed)
paused   → cancelled (user‑initiated cancel from pause)
*        → created  (not allowed; new session must be fresh)
```
*Note: Once terminal (`completed`, `failed`, `cancelled`), no further transitions are allowed.*

### 3.2 Transition Guards
- **created → ready**:
  - User must be authenticated.
  - `requested_duration_minutes` within [1, 120].
  - If `goal_id` or `roadmap_node_id` provided, they must belong to the user.
  - If `mode = monk`, monk mode must be enabled for the user (or allowed globally).
  - No other active session in `running` or `paused` state for the user (single‑session limit; can be relaxed later).

- **ready → running**:
  - No additional guard; the session timer starts.
  - Server records `started_at = now()`.

- **running → paused**:
  - Only allowed if `mode != monk` (monk mode disables pausing) OR if monk mode settings permit a limited number of pauses (e.g., max 1 pause, max 60s total).
  - Increment `pause_count`; enforce pause policy.
  - Record pause start time for later resumption.

- **running → completed**:
  - Timer reaches `requested_duration_seconds` (or client signals completion).
  - Compute `active_focus_seconds` (elapsed time minus pause/violation time).
  - If `active_focus_seconds >= requested_duration_seconds` → `outcome = 'completed'`.
  - Else if `active_focus_seconds >= MIN_PARTIAL_SECONDS` → `outcome = 'partial'` (but this transition actually goes to `failed`? We'll treat `partial` as a terminal state with zero points; spec says Points = valid completed focus minutes /10, so partial yields 0 Points. We'll make `partial` a terminal state with `outcome = 'partial'` and `points_awarded = 0`. However, spec also says invalid/confirmed unsuccessful sessions may cause negative point adjustment; we'll treat `partial` as unsuccessful for ranked and no Points.)
  - For simplicity, we define:
    - `completed` if `active_focus_seconds >= requested_duration_seconds`
    - `failed` otherwise (includes partial and violations). We'll store a sub‑outcome in `failure_reason` or have separate `outcome` enum: `completed`, `partial`, `failed`. We'll keep three outcomes as per earlier spec.
  - We'll implement:
    - If `active_focus_seconds >= requested_duration_seconds` → `outcome = 'completed'`
    - Else if `active_focus_seconds >= MIN_PARTIAL_SECONDS` → `outcome = 'partial'`
    - Else → `outcome = 'failed'`
  - `points_awarded` = floor(active_focus_seconds / 600) if outcome in (`completed`, `partial`)? Actually spec says Points = valid completed focus minutes /10. Valid completed focus minutes are those that count toward completion? We'll interpret that only fully completed sessions award Points; partial sessions award 0 Points. We'll follow that: Points awarded only for `completed` sessions.
    - So: `points_awarded` = floor(active_focus_seconds / 600) if `outcome = 'completed'`, else 0.
  - Apply daily cap: compute Points to award, cap if exceeding daily limit; any excess not awarded.
  - Set `ended_at = now()`, `reward_eligible = (points_awarded > 0)`.
  - Emit `SESSION_COMPLETED` or `SESSION_FAILED`/`SESSION_PARTIAL` event.

- **running → failed**:
  - Triggered by:
    - Timer expires with `active_focus_seconds < MIN_PARTIAL_SECONDS` → `outcome = 'failed'`.
    - Violation detected (tab switch, monk mode violation, etc.) → `outcome = 'failed'`, `failure_reason` set.
    - Client-initiated `/api/session/fail`.
  - `points_awarded = 0`.
  - `ended_at = now()`.
  - Emit `SESSION_FAILED` event.

- **running → cancelled**:
  - User explicitly cancels via `/api/session/cancel`.
  - No Points awarded.
  - `ended_at = now()`, `outcome = 'cancelled'`.
  - Emit `SESSION_CANCELLED` event (optional).

- **paused → running**:
  - Only allowed if pause policy permits (e.g., pause count < max).
  - Resume timer; record resumption time.

- **paused → cancelled**:
  - User cancels while paused.
  - `outcome = 'cancelled'`, `ended_at = now()`.

### 3.3 Pause Policy (Monk Mode Considerations)
- **Free / Pomodoro mode**:
  - Maximum pauses per session: `MAX_PAUSE_COUNT = 1`
  - Maximum total paused time: `MAX_PAUSED_TIME_SECONDS = 60`
  - Exceeding either limit transitions session to `failed` with reason `pause_limit_exceeded`.
- **Monk mode**:
  - Pausing may be disabled entirely (`MAX_PAUSE_COUNT = 0`) or allowed only under strict conditions (e.g., single 10‑second pause for emergency). We'll make it configurable via monk mode settings; default: no pauses allowed.

### 3.4 Violation Detection
Violations are detected via:
- **Page Visibility API** (client‑to‑server heartbeat): if `document.hidden` while `running`, send violation.
- **Monk mode rules**: if monk mode is enabled, additional checks:
  - Blocked domains (if using browser extension or companion app).
  - Fullscreen exit.
  - Paired device disconnection (if two‑device session).
  - Explicit exit (user presses quit).
- Each violation increments a violation count; after `MAX_VIOLATIONS` (e.g., 1) the session transitions to `failed`.

### 3.5 Session Completion Flow (Server‑Side)
1. Client POST `/api/session/complete` with `sessionId` and claimed `activeFocusSeconds`.
2. Server locates session by `id` and `user_id`.
3. If session not in `running` state, return current state (idempotent).
4. Compute `elapsedSeconds = now() - startedAt`.
5. Compute `violationSeconds` from stored violation events (or sum of paused time + violation time).
6. Compute `authoritativeActiveSeconds = elapsedSeconds - violationSeconds - pausedSeconds`.
   - Ensure `authoritativeActiveSeconds >= 0`.
7. Apply grace: `allowedSeconds = authoritativeActiveSeconds + GRACE_SECONDS` (e.g., 5 seconds) to compensate for network delay.
8. Determine outcome based on `allowedSeconds` vs `requestedDurationSeconds` and `MIN_PARTIAL_SECONDS`:
   - If `allowedSeconds >= requestedDurationSeconds` → `outcome = 'completed'`
   - Else if `allowedSeconds >= MIN_PARTIAL_SECONDS` → `outcome = 'partial'`
   - Else → `outcome = 'failed'`
9. If `outcome = 'failed'` and the client claimed more than `allowedSeconds + GRACE_SECONDS`, log integrity event `implausible_active_seconds`.
10. Compute `pointsToAward = floor(allowedSeconds / 600)` if `outcome = 'completed'` else 0.
11. Apply daily cap: `pointsAwarded = min(pointsToAward, DAILY_POINTS_CAP - pointsEarnedTodayUTC)`.
12. Update session record with `endedAt`, `outcome`, `activeFocusSeconds = authoritativeActiveSeconds`, `pointsAwarded`, `cosmeticCurrencyAwarded = 0`, `rewardEligible = (pointsAwarded > 0)`, `status` accordingly.
13. Emit appropriate session event (`SESSION_COMPLETED`, `SESSION_FAILED`, `SESSION_PARTIAL`).
14. Points Service listens to session events and awards Points (emits `POINTS_AWARDED`).
15. Forest Service listens and plants tree if outcome != `failed`.
16. Achievement Service checks criteria.
17. Ranked Service updates period aggregates.

### 3.6 Edge Cases & Idempotency
- **Duplicate completion**: If client calls `/api/session/complete` twice, second call returns the already‑terminal session without side effects.
- **Clock skew**: Server uses its own clock for `now()`; client‑reported times are only used for validation, not authoritative.
- **Paused time accumulation**: When pausing, record pause start; when resuming, add `now() - pauseStart` to total paused time.
- **Violation accumulation**: Each violation event stored with timestamp; total violation time summed.

### 3.7 Configuration Parameters
- `MIN_PARTIAL_SECONDS`: integer (default 480 = 8 minutes)
- `GRACE_SECONDS`: integer (default 5)
- `MAX_PAUSE_COUNT`: integer (default 1 for free/pomodoro, 0 for monk)
- `MAX_PAUSED_TIME_SECONDS`: integer (default 60)
- `MAX_VIOLATIONS`: integer (default 1)
- `DAILY_POINTS_CAP`: integer (default 30) – from Points spec

## 4. State Diagram (Textual)
```
[created] --start request validation--> [ready]
[ready] --session timer start--> [running]
[running] --pause allowed--> [paused]
[paused] --resume allowed--> [running]
[running] --timer exp + sufficient focus--> [completed]
[running] --timer exp + insufficient focus OR violation--> [failed]
[running] --user cancel--> [cancelled]
[paused] --user cancel--> [cancelled]
[completed] --(terminal)--> 
[failed] --(terminal)--> 
[cancelled] --(terminal)--> 
```

## 5. Client Responsibilities
- The client displays a countdown based on `secondsRemaining` from the store (optimistic).
- It sends periodic heartbeats (e.g., every 15 seconds) with claimed active focus seconds to allow server validation and violation detection.
- It respects UI disabling of controls based on state (e.g., cannot start while running).
- It shows appropriate feedback (success/failure) based on server response.

## 6. Security & Anti‑Cheat
- All state transitions require authentication.
- The server never trusts client‑submitted timestamps for `startedAt`; it uses its own `startedAt` set when transitioning to `running`.
- Active focus seconds are always recomputed server‑side.
- Violations are detected via server‑side logic (page visibility via heartbeat, monk mode via companion extension if applicable).
- Attempts to manipulate state via API are rejected by transition guards.

---
*This state machine ensures that session outcomes are deterministic, server‑authoritative, and resistant to cheating while providing a clear lifecycle for UI coordination.*