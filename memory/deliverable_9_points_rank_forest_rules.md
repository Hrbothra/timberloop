# Deliverable 9: Points/Rank/Forest Rules Specification

## Overview
This document specifies the rules governing Points, Ranked competition, and the Forest system in TIMBERLOOP. These rules are deterministic, server‑authoritative, and designed to support the core loop without introducing unnecessary complexity or virtual economies.

## 1. Points System

### 1.1 Definition
- **Points** are awarded for validated focus activity.
- **Formula**: `Points = floor(valid_completed_focus_minutes / 10)`
  - Valid completed focus minutes = `floor(active_focus_seconds / 60)`
  - Therefore: `Points = floor(active_focus_seconds / 600)`
- Examples:
  - 0–599 active seconds → 0 Points
  - 600–1199 active seconds → 1 Point
  - 1200–1799 active seconds → 2 Points
  - etc.

### 1.2 Awarding Points
Points are awarded only when a session reaches a terminal state (`completed` or `failed`/`cancelled`? Spec says Points from valid completed focus minutes; unsuccessful sessions may cause negative adjustment per ranking/progression rules. We'll define:
- **Completed session** (`outcome = 'completed'`): Awards Points as per formula.
- **Partial session** (`outcome = 'partial'`): Awards 0 Points (but may count toward streak? Spec says streak must represent meaningful activity; we'll define qualifying activity as completed session only.)
- **Failed session** (`outcome = 'failed'`): Awards 0 Points; may trigger a Points reversal if previous days' points need adjustment? Spec says invalid/confirmed unsuccessful sessions may cause a negative point adjustment according to defined ranking/progression rules. We'll implement a optional penalty: e.g., -1 Point for a failed session if it breaks a streak? However, to keep simple, we'll not award Points for failed sessions and not subtract; ranking/progression rules may use session counts instead of Points for penalties. We'll revisit in Ranked section.

### 1.3 Sources of Points
- **Focus Sessions**: As per formula.
- **Achievements**: Each unlocked achievement grants a fixed +5 Points (spec).
- **Adjustments**: 
  - Daily cap: Points awarded from a session may be capped so that total Points earned in a UTC day does not exceed `DAILY_POINTS_CAP`.
  - Reversals: If a session is later found invalid (via integrity event), Points may be reversed.

### 1.4 Daily Points Cap
- To prevent reward-farming, a daily cap limits Points earned from focus sessions in a 24‑hour window (UTC day).
- **Cap value**: `DAILY_POINTS_CAP = 30` (equivalent to 5 hours of focused time per day). This matches the current code’s `DAILY_XP_CAP` but renamed to Points.
- **Application**:
  - When a session completes, compute Points to award (`sessionPoints`).
  - Calculate `pointsEarnedToday` from all completed sessions in the current UTC day.
  - If `pointsEarnedToday + sessionPoints > DAILY_POINTS_CAP`, award only `DAILY_POINTS_CAP - pointsEarnedToday` (may be zero).
  - The uncapped remainder is logged as an integrity event (`daily_points_cap_hit`) but not awarded.
- **Note**: Achievement points (+5) are **not** subject to the daily cap; they are awarded in addition to session Points and can exceed the cap.

### 1.5 Points Balance
- **Non‑spendable Points**: Points earned from sessions and achievements contribute to a user’s total Points balance, which is used for progression (e.g., unlocking tree species, ranked score if we choose to use Points there—though spec says Ranked uses session counts).
- **Spendable Points (optional)**: If we decide to let users spend Points in the Shop (to unlock cosmetic tree variants), we need a separate spendable balance or allow spending from the total balance with the understanding that spending reduces the progression total. To avoid conflating progression with spending, we will keep Points **non‑spendable** and introduce a separate **Cosmetic Currency** earned only via achievements or special events? However, spec says Achievements grant +5 Points, not cosmetic currency. It also says Forest resources must remain conceptually separate from Points unless a specific design decision explicitly connects them. We may decide to connect them by allowing Points to be spent in the Shop (thus an explicit connection). For simplicity in V1, we will:
  - Keep Points as non‑spendable progression metric.
  - Introduce a separate **Cosmetic Currency** that is earned at the same rate as Points from sessions (i.e., `floor(active_focus_seconds / 600)`) but is used only in the Shop.
  - Achievements grant +5 Points **and** +5 Cosmetic Currency? Spec only mentions Points. To avoid inflation, we will have achievements grant +5 Points only; Cosmetic Currency is earned solely from sessions (same rate as Points). This way, spending Cosmetic Currency does not affect progression Points.
  - However, this duplicates the earning rate. To reduce complexity, we can let Cosmetic Currency be Points, and spending them reduces the progression total, but we make it clear that spending Points delays unlocking future tree species (since unlocks depend on total Points earned). This is an explicit connection: Forest resources (shop items) are connected to Points via spending.
  - We'll adopt the latter: **Points are both progression and spendable currency**. Unlocks for tree species depend on **lifetime Points earned** (never decreasing). Spending Points in the Shop reduces the **current Points balance** but does not affect lifetime total. Ranked uses lifetime Points? Spec says Ranked should initially track successful/unsuccessful sessions, not Points. We'll keep Ranked separate.

  Therefore:
  - `accounts.lifetime_points`: cumulative Points earned from sessions and achievements (only increases).
  - `accounts.current_points`: spendable Points balance (starts at 0, increases when Points are awarded, decreases when purchasing shop items).
  - When awarding Points from a session or achievement, we increase both `lifetime_points` and `current_points` by the amount.
  - When purchasing a shop item, we decrease `current_points` by the cost; `lifetime_points` unchanged.

### 1.6 Integrity & Anti‑Cheat
- Points are never accepted directly from the client; the client submits `activeFocusSeconds` (claimed) and the server validates against elapsed time and session rules.
- If claimed active seconds exceed plausible limits (e.g., greater than elapsed time + grace), the session is marked failed, no Points awarded, and an integrity event is logged.
- Daily cap enforcement prevents hoarding.

## 2. Ranked System

### 2.1 Goal
Ranked provides simple, transparent competition based on session outcomes, not Points or XP. It encourages consistency and improvement without complex economies.

### 2.2 Ranked Periods
- A ranked period is a fixed time window over which standings are computed.
- **Types**: 
  - Weekly (Monday 00:00 UTC to Sunday 23:59:59 UTC)
  - Monthly (first day of month 00:00 UTC to last day 23:59:59 UTC)
  - Custom (admin‑defined, optional for special events)
- The system supports only one active period type at a time (configurable). For V1, we default to **weekly**.
- At the start of a new period, rankings are reset; historical data remains available for review.

### 2.3 Ranking Metrics
For each user in a period, we track:
- `successful_sessions`: count of sessions with `outcome = 'completed'`
- `unsuccessful_sessions`: count of sessions with `outcome = 'failed'` or `outcome = 'partial'`? Spec says Ranked should initially track successful sessions and unsuccessful sessions. It does not define partial. We'll treat `partial` as unsuccessful for ranked (since it did not meet the full goal). Alternatively, we could have a separate metric for partial, but to keep simple we'll count `partial` as unsuccessful.
- `successful_focus_minutes`: sum of `active_focus_seconds / 60` (floored) for successful sessions only.
- Optionally: `total_sessions`, `completion_rate`.

### 2.4 Ranking Score
To produce a leaderboard, we compute a score for each user:
- **Primary**: `successful_sessions` (higher is better)
- **Tie‑breaker 1**: `unsuccessful_sessions` (lower is better)
- **Tie‑breaker 2**: `successful_focus_minutes` (higher is better)
- **Tie‑breaker 3**: earliest achievement of the score (or user ID for determinism)

Alternatively, we can use a weighted score: `score = successful_sessions * 3 - unsuccessful_sessions` (weights tunable). We'll keep the tuple approach and sort accordingly.

### 2.5 Leaderboard
- The leaderboard displays the top N users (default 10, configurable) for the active period.
- Each entry shows: rank, username, successful sessions, unsuccessful sessions, successful focus minutes.
- Users can view their own rank and percentile.

### 2.6 Future 1v1 Mode (Architectural Note)
- The system is designed to later support 1v1 matches without changing the core ranked period logic.
- 1v1 outcomes would affect user’s successful/unsuccessful counts in the same way (a win = successful session, a loss = unsuccessful session) OR we could keep a separate 1v1 rating. For simplicity, we will treat a 1v1 win as a successful session and a loss as an unsuccessful session for the user’s period stats. This keeps the ranked system unified.

### 2.7 Integrity
- Ranked entry updates only after a session reaches a terminal state and is validated by the Session Service.
- Clients cannot submit ranked results directly; they must complete a session through the official flow.
- Anti‑cheat: same session validation applies; impossible session results are rejected.

## 3. Forest System

### 3.1 Purpose
The Forest is a visual representation of accumulated effort, rewarding users with trees as they earn Points (or complete sessions). It is not a virtual economy; trees are cosmetic unlocks based on progression.

### 3.2 Tree Species & Unlocks
- The Forest contains a catalog of tree species (initially ~88, expandable to 100+).
- Each species has:
  - `id`: unique identifier
  - `name`: display name
  - `rarity`: common, uncommon, rare, epic, legendary (affects unlock curve)
  - `unlock_requirement`: total Points required to unlock (based on rarity and position in catalog)
  - `blurb`: short description
  - `asset_stage_1` through `asset_stage_5`: visual representations for growth stages
- **Unlock curve**: The `unlock_requirement` for species `i` (sorted by rarity and then alphabetically) is determined by a formula that ensures early species are achievable but later ones require significant effort. Example formula:
  ```
  base = 50   // Points for first common tree
  multiplier = 1.05^{i-1}   // exponential growth
  unlock_requirement = floor(base * multiplier)
  ```
  Adjust parameters so that the 100th tree requires a meaningful but attainable amount of Points (e.g., several thousand Points, equivalent to hundreds of hours of focus).
- A species is considered **unlocked** for a user if the user’s `lifetime_points` >= `unlock_requirement`.
- Starter species (e.g., Oak) have `unlock_requirement = 0` and are automatically available.

### 3.3 Tree Planting & Life Stages
When a session completes successfully (or partially), the user may plant a tree:
- **Eligibility**: Only sessions with `outcome != 'failed'` result in a tree being planted.
  - `completed` → tree planted at life stage `small` (stage 4)
  - `partial` → tree planted at life stage `bush` (stage 3)
  - `failed` → no tree planted
- **Species selection**:
  - If the user specifies a `speciesId` and it is unlocked, that species is planted.
  - If unspecified or species is locked, the default starter species (Oak) is planted.
- **Placement**: Trees are placed procedurally in a grid or organic layout to avoid overlap and provide visual variety.
- **Properties**: Each tree gets a random seed, scale, rotation, and position for uniqueness.
- **Alive/dead**: 
  - Trees from `completed` or `partial` sessions are `alive = true`.
  - We may optionally introduce a `wither` mechanic where failed sessions cause existing trees to wither over time, but to keep simple we will not implement wither; failed sessions simply do not add trees.
- **Focus minutes stored**: The session’s `focusMinutes` (floored minutes) is stored with the tree for potential future use (e.g., tree height based on effort).

### 3.4 Forest Visualization
- The Forest is a collection of planted trees viewed in 2D or 3D.
- **Stages**:
  - Seed (stage 1): not used for planted trees (seeds are not planted; sapling is first stage after planting? We'll define: planted trees start at sapling/bush/small depending on outcome; seed stage is for future growth animation.)
  - Sapling (stage 2)
  - Bush (stage 3)
  - Small tree (stage 4)
  - Mature tree (stage 5)
- **Growth over time**: To avoid complexity, trees do not grow after planting; their stage is fixed at planting time. Future enhancements could allow trees to mature over weeks/months based on continued Points earning, but for V1 we keep static stage.
- **Performance**: 
  - Mobile/tablet: default to 2D sprite-based rendering for performance.
  - Desktop: optional 3D view with models for each stage.
- **Interaction**: Users can tap/click a tree to see details (species, planted date, focus minutes, session ID).

### 3.5 Forest Cosmetics (Shop)
The Shop offers cosmetic variants that do not affect progression:
- **Types**:
  - Tree variants: different visual models for the same species (e.g., flowering oak, autumn oak). These are separate `shop_items` linked to a `tree_species`.
  - Forest cosmetics: ground textures, skyboxes, particle effects (e.g., fireflies).
- **Cost**: Each cosmetic item costs a certain number of Points (current Points balance).
- **Purchase**: 
  - Requires the user to have sufficient `current_points`.
  - On purchase, `current_points` is decremented by the cost.
  - The cosmetic is unlocked permanently for the user (stored in `shop_purchases`).
- **Using cosmetics**: Selected cosmetics are applied to the Forest rendering (client‑side preference stored in account or prefs).

### 3.6 Integrity
- Tree planting requests are validated by the Forest Service: 
  - User must own the session (if `sessionId` provided).
  - Species must be unlocked (or default to starter).
  - Outcome determines life stage as above.
- Clients cannot plant arbitrary trees or claim false focus minutes.

## 4. Rules Summary Table

| System | Key Rule | Details |
|--------|----------|---------|
| Points | Award formula | `Points = floor(active_focus_seconds / 600)` |
| Points | Achievement bonus | +5 Points per achievement |
| Points | Daily cap | Max Points from sessions per UTC day = 30 (configurable); achievement Points exempt |
| Points | Balance | `lifetime_points` (earned only) and `current_points` (spendable, earned minus spent) |
| Ranked | Period | Weekly (default), monthly optional; reset at period start |
| Ranked | Metrics | `successful_sessions`, `unsuccessful_sessions`, `successful_focus_minutes` |
| Ranked | Ranking | Sort by successful sessions desc, unsuccessful sessions asc, successful focus minutes desc |
| Ranked | 1v1 | Win counts as successful session, loss as unsuccessful session (for period stats) |
| Forest | Unlock | Species unlocked when `lifetime_points >= unlock_requirement` |
| Forest | Planting | Completed session → small tree; Partial → bush; Failed → no tree |
| Forest | Species choice | User‑chosen if unlocked, else starter |
| Forest | Shop cosmetics | Cost Points from `current_points`; permanent unlock |
| Anti‑cheat | Session validation | Server recomputes active seconds, applies grace, rejects implausible claims |
| Anti‑cheat | Daily cap | Enforced server‑side; excess Points logged, not awarded |

## 5. Configuration Parameters
These values can be tuned without code changes (via environment variables or config table):
- `DAILY_POINTS_CAP`: integer (default 30)
- `POINTS_PER_ACHIEVEMENT`: integer (default 5)
- `FOREST_UNLOCK_BASE`: integer (default 50)
- `FOREST_UNLOCK_MULTIPLIER`: float (default 1.05)
- `MIN_PARTIAL_SECONDS`: integer (default 480 = 8 minutes)
- `RANKED_PERIOD_TYPE`: enum (`weekly`, `monthly`) (default `weekly`)
- `RANKED_TIEBREAKER_WEIGHTS`: optional weights for score formula

## 6. Implications for Architecture
- **Points Service**: Handles awarding, capping, reversing Points; updates lifetime and current balances.
- **Ranked Service**: Listens to session outcomes, updates period aggregates, emits leaderboard updates.
- **Forest Service**: Listens to session outcomes, determines tree stage/species, persists tree, handles shop purchases.
- **Achievement Service**: Listens to session/Points/events, checks criteria, emits achievement unlocks (+5 Points via Points Service).
- **All services**: Emit events that other services and projectors consume; no direct service‑to‑service calls for core logic (prevents duplication).

---
*This specification ensures that Points, Rank, and Forest are tightly coupled to the core focus loop, remain simple to understand, and are resistant to abuse while providing meaningful progression and motivation.*