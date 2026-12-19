# Deliverable 6: API Contract Map

## Overview
This document maps the REST API endpoints for TIMBERLOOP’s backend. It reflects the target architecture where the backend is the authoritative source for progression, session outcomes, Points, achievements, forest, and ranked data. Endpoints are grouped by domain, with HTTP methods, authentication requirements, and brief descriptions. Request and response schemas are outlined using TypeScript‑like interfaces for clarity.

All JSON bodies are UTF‑8 encoded. Errors return a consistent shape:
```ts
{ error: string; message: string; }
```
Validation errors may include a `details` array.

## Common Headers
- `Content-Type: application/json`
- `Accept: application/json`
- `Cookie: ff_session=<token>` (HttpOnly, SameSite=Lax; Secure in production)
- `X-CSRF-Token: <token>` (for mutating POST/PUT/DELETE; read from cookie `csrf_token` or header)
- `Authorization: Bearer <token>` (legacy/dev only; primary auth via cookie)

## Authentication
All endpoints under `/api/` require a valid session unless marked `public`.
Session middleware validates the `ff_session` cookie (SHA‑256 hash matched to `sessions.token_hash`) and attaches `req.user` (User record) and `req.session` (auth session).

## Rate Limits
- General endpoints: 60 requests/minute per IP (adjustable).
- Auth endpoints: 10 attempts/minute per IP, lockout after 10 failures.
- Webcam: 30 requests/minute per IP.
- Ranked match: 5 matches/minute per user.

## Endpoint Index

### Auth
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST   | `/api/auth/register` | public | Register a new account |
| POST   | `/api/auth/login`    | public | Log in (sets HttpOnly cookie) |
| POST   | `/api/auth/logout`   | required | Log out (clears cookie) |
| GET    | `/api/auth/me`       | required | Fetch current user & account |

#### POST /api/auth/register
- **Request**:
  ```ts
  {
    email: string,          // required, valid email
    password: string,       // required, min 8 chars
    username?: string       // optional, defaults to email prefix
  }
  ```
- **Response** (201):
  ```ts
  {
    user: { id: string; email: string; username: string; created_at: string },
    account: { id: string; user_id: string; points: number; cosmetic_currency: number; wither: number; created_at: string }
  }
  ```
  (Optionally returns `token` for dev if `FF_EXPOSE_BEARER !== 'off'`.)

#### POST /api/auth/login
- **Request**:
  ```ts
  { email: string; password: string }
  ```
- **Response** (200): same as register, plus `expiresAt` (session expiry).

#### POST /api/auth/logout
- **Request**: `{}` (empty)
- **Response** (200): `{ success: true }`

#### GET /api/auth/me
- **Response** (200):
  ```ts
  {
    user: { id: string; email: string; username: string; created_at: string },
    account: { id: string; user_id: string; points: number; cosmetic_currency: number; wither: number; created_at: string }
  }
  ```

### Sessions
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST   | `/api/session/start`   | required | Create and start a focus session |
| POST   | `/api/session/complete`| required | Submit session result for validation & reward |
| POST   | `/api/session/fail`    | required | Mark session as failed (client‑initiated abandonment) |
| POST   | `/api/session/cancel`  | required | Cancel a running session |
| GET    | `/api/session/:id`     | required | Fetch session details |
| GET    | `/api/session/history` | required | Paginated list of user’s sessions |

#### POST /api/session/start
- **Request**:
  ```ts
  {
    durationMinutes: number,        // 1‑120
    goalId?: string,                // optional UUID
    roadmapNodeId?: string,         // optional UUID
    mode?: 'pomodoro' | 'monk' | 'free' // defaults to 'pomodoro'
  }
  ```
- **Response** (201):
  ```ts
  {
    session: {
      id: string;
      userId: string;
      goalId: string | null;
      roadmapNodeId: string | null;
      mode: string;
      requestedDurationMinutes: number;
      status: 'running';
      startedAt: string;
    }
  }
  ```

#### POST /api/session/complete
- **Request**:
  ```ts
  {
    sessionId: string,                // UUID of session to complete
    activeFocusSeconds?: number       // client‑claimed active seconds (validated server‑side)
  }
  ```
- **Response** (200):
  ```ts
  {
    session: {
      id: string;
      status: 'completed' | 'failed' | 'cancelled';
      outcome: 'completed' | 'partial' | 'failed' | null;
      failureReason: string | null;
      startedAt: string;
      endedAt: string | null;
      activeFocusSeconds: number;
      requestedFocusSeconds: number;
      pointsAwarded: number;        // server‑computed, floor(active/60)
      cosmeticCurrencyAwarded: number; // 0 in V1
      rewardEligible: boolean;
    },
    rewards: {
      points: number;
      cosmeticCurrency: number;
    }
  }
  ```
  The server computes authoritative `activeFocusSeconds` from `startedAt` and now, minus any paused/violation time (if tracking). It then determines outcome:
  - `completed` if `activeFocusSeconds >= requestedFocusSeconds`
  - `partial` if `activeFocusSeconds >= MIN_PARTIAL_SECONDS` (480) but `< requested`
  - `failed` otherwise.
  Points awarded = `floor(activeFocusSeconds / 60)`. Cosmetic currency awarded = 0 (V1). If daily XP/Points cap exceeded, points awarded are capped and an integrity event is logged.

#### POST /api/session/fail
- **Request**:
  ```ts
  {
    sessionId: string;
    reason?: 'tab_switch' | 'monk_mode_violation' | 'page_hidden' | 'paired_device_disconnected' | 'explicit_exit' | 'abandoned';
    activeFocusSeconds?: number   // optional, defaults to current
  }
  ```
- **Response** (200): same shape as complete, with `outcome: 'failed'`, `pointsAwarded: 0`, `cosmeticCurrencyAwarded: 0`.

#### POST /api/session/cancel
- **Request**: `{ sessionId: string }`
- **Response** (200): session with `status: 'cancelled'`, `outcome: null`, no points/cosmetic awarded.

#### GET /api/session/:id
- **Response** (200): session object as above.

#### GET /api/session/history
- **Query**: `limit?=number`, `offset?=number`, `outcome?='completed'|'partial'|'failed'|'cancelled'`
- **Response** (200):
  ```ts
  {
    sessions: SessionObject[];
    total: number;
    limit: number;
    offset: number;
  }
  ```

### Forest
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET    | `/api/forest/trees`    | required | List user’s planted trees |
| POST   | `/api/forest/tree`     | required | Plant a tree (called by session service on completion) |
| GET    | `/api/forest/species`  | required | Catalog of unlockable tree species |
| GET    | `/api/forest/stats`    | required | Aggregate stats (total trees, alive, by species) |

#### GET /api/forest/trees
- **Response** (200):
  ```ts
  {
    trees: [{
      id: string;
      speciesId: string;
      stage: number;          // 1‑5 (seed to mature)
      position: [number, number, number];
      rotationY: number;
      scale: number;
      seed: number;
      alive: boolean;
      focusMinutes: number;
      plantedAt: string;
    }],
    wither: number            // from account.wither
  }
  ```

#### POST /api/forest/tree
- **Request** (emitted by session service after completion):
  ```ts
  {
    outcome: 'completed' | 'partial' | 'failed',   // determines stage
    focusMinutes: number,                         // session duration minutes
    speciesId?: string,                           // optional; defaults to first unlocked
    sessionId?: string                            // optional FK to focus_sessions
  }
  ```
- **Response** (201): planted tree object (same as in list).

#### GET /api/forest/species
- **Response** (200):
  ```ts
  {
    species: [{
      id: string;
      name: string;
      rarity: 'common'|'uncommon'|'rare'|'epic'|'legendary';
      unlockRequirement: number; // total points required to unlock
      blurb: string;
      assetStage1: string | null;
      assetStage2: string | null;
      assetStage3: string | null;
      assetStage4: string | null;
      assetStage5: string | null;
      alreadyOwned: boolean;     // true if unlockRequirement <= user.lifetimePoints
    }]
  }
  ```

#### GET /api/forest/stats
- **Response** (200):
  ```ts
  {
    totalTrees: number;
    aliveTrees: number;
    byStage: { [stage: number]: number };
    bySpecies: { [speciesId: string]: number };
  }
  ```

### Shop
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET    | `/api/shop/inventory`   | required | List purchasable items with ownership status |
| POST   | `/api/shop/buy`         | required | Purchase an item (spend Points) |
| GET    | `/api/shop/catalog`     | required | Raw species catalog (versioned) |

#### GET /api/shop/inventory
- **Response** (200):
  ```ts
  {
    inventory: [{
      id: string;
      speciesId: string | null;
      name: string;
      description: string | null;
      costPoints: number;
      unlocked: boolean;      // true if user.points >= costPoints (or already owned)
    }],
    balances: {
      points: number;         // current spendable Points
      cosmeticCurrency: number; // not used in V1; kept for future
      wither: number
    }
  }
  ```

#### POST /api/shop/buy
- **Request**:
  ```ts
  {
    itemId: string;           // UUID of shop item
    idempotencyKey?: string   // optional, prevents duplicate purchase
  }
  ```
- **Response** (200):
  ```ts
  {
    purchase: {
      id: string;
      userId: string;
      itemId: string;
      itemName: string;
      costPoints: number;
      purchasedAt: string;
    },
    balances: { /* same as inventory.balances */ }
  }
  ```
  If already owned, returns existing purchase with `alreadyOwned: true`. If insufficient points, returns `400` with error `insufficient_funds`.

#### GET /api/shop/catalog
- **Response** (200):
  ```ts
  {
    version: number;
    species: [{ id: string; name: string; rarity: string; unlockCost: number; blurb: string }]
  }
  ```

### Ranked
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET    | `/api/ranked/leaderboard` | required | Top N players for active period |
| GET    | `/api/ranked/me`          | required | User’s ranked stats & rank |
| POST   | `/api/ranked/match`       | required | Record a 1v1 match outcome (optional, per spec) |
| GET    | `/api/ranked/history`     | required | User’s match history |
| GET    | `/api/ranked/period`      | required | Current ranked period info |

#### GET /api/ranked/leaderboard
- **Query**: `limit?=number (default 10)`, `offset?=number`, `orderBy?='points'|'rating'` (spec uses successful sessions, but we may keep rating for 1v1; we’ll add `orderBy='success'` later)
- **Response** (200):
  ```ts
  {
    leaderboard: [{
      userId: string;
      username: string;
      successfulSessions: number;
      unsuccessfulSessions: number;
      successfulFocusMinutes: number;
      points: number;                 // lifetime points (optional)
      rank: number;
    }],
    myRank: number,
    totalPlayers: number,
    period: { id: string; type: 'weekly'; start: string; end: string },
    page: { limit: number; offset: number }
  }
  ```
  Note: The spec wants ranked based on successful/unsuccessful sessions, not Points. We’ll compute a `score` = successfulSessions - unsuccessfulSessions (or weighted) and rank by that. The `points` field may be omitted or kept for reference.

#### GET /api/ranked/me
- **Response** (200): same shape as a leaderboard entry plus `rank` and `period`.

#### POST /api/ranked/match
- **Request**:
  ```ts
  {
    outcome: 'win' | 'loss' | 'draw';
    opponentId?: string;   // nullable for vs. AI or anonymous
  }
  ```
- **Response** (201):
  ```ts
  {
    match: {
      id: string;
      userId: string;
      opponentId: string | null;
      outcome: string;
      pointsDelta: number;   // may be renamed to cosmeticDelta or removed
      createdAt: string;
    },
    rating: { old: number; new: number },
    balances: { /* user balances */ }
  }
  ```
  Note: If we de‑emphasize 1v1, this endpoint may be guarded by a feature flag.

#### GET /api/ranked/history
- **Response** (200): paginated list of match objects.

#### GET /api/ranked/period
- **Response** (200):
  ```ts
  {
    period: {
      id: string;
      type: 'weekly' | 'monthly' | 'custom';
      startDate: string;
      endDate: string;
      isActive: boolean;
    }
  }
  ```

### Goals & Roadmap
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET    | `/api/goals`        | required | List user’s goals |
| POST   | `/api/goals`        | required | Create a new goal |
| GET    | `/api/goals/:id`    | required | Get a goal |
| PATCH  | `/api/goals/:id`    | required | Update a goal |
| DELETE | `/api/goals/:id`    | required | Delete a goal |
| GET    | `/api/goals/:id/roadmap` | required | Get the roadmap for a goal |
| POST   | `/api/goals/:id/roadmap` | required | Generate or replace roadmap (AI‑assisted) |
| PUT    | `/api/goals/:id/roadmap/approve` | required | Approve AI‑generated roadmap |
| GET    | `/api/roadmap/nodes` | required | List nodes for a roadmap |
| PATCH  | `/api/roadmap/nodes/:id` | required | Update a node (e.g., mark completed) |

#### POST /api/goals
- **Request**:
  ```ts
  {
    title: string;
    description?: string;
    category?: string;
    targetDate?: string; // ISO date
    priority?: number;   // 1‑3
  }
  ```
- **Response** (201): goal object.

#### PATCH /api/goals/:id
- **Request**: partial goal fields.
- **Response** (200): updated goal.

#### POST /api/goals/:id/roadmap
- **Request**:
  ```ts
  {
    regenerate?: boolean;   // if true, request new AI proposal
    // optionally provide manual nodes to replace
  }
  ```
- **Response** (202 if AI generation pending, 200 if immediate):
  ```ts
  {
    roadmap: {
      id: string;
      version: number;
      generatedBy: 'user' | 'ai';
      isApproved: boolean;
      nodes: [{
        id: string;
        title: string;
        description?: string;
        order: number;
        parentId?: string | null;
        status: 'not_started' | 'in_progress' | 'completed' | 'blocked';
        estimatedEffortMinutes?: number;
        actualEffortMinutes: number;
      }]
    }
  }
  ```
  If `regenerate:true` and AI generation is async, return `202` with a placeholder and notify via event or polling.

#### PUT /api/goals/:id/roadmap/approve
- **Request**: `{}` (empty)
- **Response** (200): updated roadmap with `isApproved: true`.

#### GET /api/roadmap/nodes
- **Query**: `roadmapId: string`
- **Response** (200): array of node objects.

#### PATCH /api/roadmap/nodes/:id
- **Request**:
  ```ts
  {
    status?: 'not_started' | 'in_progress' | 'completed' | 'blocked';
    actualEffortMinutes?: number;
    // other fields...
  }
  ```
- **Response** (200): updated node.

### AI Coach
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST   | `/api/chat/conversation` | required | Create a new conversation |
| GET    | `/api/chat/conversations` | required | List conversations |
| GET    | `/api/chat/conversation/:id` | required | Get conversation + messages |
| POST   | `/api/chat/message`      | required | Send a message and get AI response |

#### POST /api/chat/conversation
- **Request**: `{ title?: string }`
- **Response** (201): conversation object.

#### GET /api/chat/conversation/:id
- **Response** (200):
  ```ts
  {
    conversation: { id: string; userId: string; title: string; createdAt: string; updatedAt: string },
    messages: [{
      id: string;
      conversationId: string;
      role: 'user' | 'assistant';
      content: string;
      model: string | null; // e.g., 'auto' or 'local-retriever'
      createdAt: string;
    }]
  }
  ```

#### POST /api/chat/message
- **Request**:
  ```ts
  {
    conversationId: string;
    content: string; // non‑empty
  }
  ```
- **Response** (201):
  ```ts
  {
    userMessage: {/* same as above */},
    assistantMessage: {/* same as above */},
    retrieverActive: boolean,
    sources: [{ title: string; content: string; evidenceLevel?: string; cautions?: string; related: string[] }]
  }
  ```
  The assistant message includes the model used (if any). If the model is unavailable, falls back to retrieval‑only with an honest note.

### Webcam (optional, for presence verification)
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| POST   | `/api/webcam/verify` | required | Submit a frame and get focus confidence (mock or real) |

#### POST /api/webcam/verify
- **Request**:
  ```ts
  {
    frame: string // base64 JPEG/PNG, optional data:image prefix
  }
  ```
- **Response** (200):
  ```ts
  {
    focusConfidence: number; // 0.0‑1.0
    isFocused: boolean;      // true if confidence >= threshold (0.8)
    model: string | null;    // name of model used, null if mock
    frameReceived: boolean;
    note?: string;           // e.g., 'Mock focus-confidence scoring'
  }
  ```
  Enforces max frame size (e.g., 5 MB) and MIME type.

### Monk Mode Configuration
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET    | `/api/monk-mode/config` | required | Get current config |
| PUT    | `/api/monk-mode/config` | required | Update config (enabled, blocked domains, focus session) |
| GET    | `/api/monk-mode/enforce` | required | Get current enforcement state for active session |

#### GET /api/monk-mode/config
- **Response** (200):
  ```ts
  {
    config: {
      enabled: boolean;
      blockedDomains: string[]; // e.g., ['youtube.com', 'reddit.com']
      focusSessionId: string | null;
      updatedAt: string;
    }
  }
  ```

#### PUT /api/monk-mode/config
- **Request**:
  ```ts
  {
    enabled: boolean;
    blockedDomains: string[];
    focusSessionId?: string;
  }
  ```
- **Response** (200): updated config object.

#### GET /api/monk-mode/enforce
- **Response** (200):
  ```ts
  {
    enforcing: boolean;    // true if monk mode enabled and session active
    blockedDomains: string[];
  }
  ```

### Stats & Utility
| Method | Endpoint | Auth | Description |
|--------|----------|------|-------------|
| GET    | `/api/stats/summary` | required | Aggregate stats for dashboard |
| GET    | `/api/health`        | public | Service health |
| GET    | `/api/audit/trail`   | required | Paginated audit events for user |
| GET    | `/api/integrity/trail` | required | Paginated integrity events for user |

#### GET /api/stats/summary
- **Response** (200):
  ```ts
  {
    account: { points: number; cosmeticCurrency: number; wither: number },
    totals: {
      sessions: number;
      completed: number;
      xp: number; // legacy, may be deprecated
      cosmetics: number;
      trees: number;
      treesAlive: number;
      purchases: number;
    },
    currentStreak: number, // days with at least one completed session
    rating: number, // if using ELO
    timezone: string
  }
  ```

#### GET /api/health
- **Response** (200):
  ```ts
  {
    status: 'ok';
    service: 'timberloop-backend';
    version: string;
    db: 'up' | 'down';
    retriever: 'up' | 'down';
    uptimeSec: number;
    timestamp: string;
  }
  ```

## Security Notes
- All mutating endpoints (`POST`, `PUT`, `PATCH`, `DELETE`) require CSRF protection via `X‑CSRF‑Token` header (token read from `csrf_token` cookie or double‑submit cookie).
- Input validation: all string fields trimmed, length‑checked, and where applicable validated against regex (email, UUID, etc.).
- Numeric fields clamped to expected ranges (e.g., `durationMinutes` 1‑120).
- Responses never leak stack traces or internal paths.
- Passwords are hashed with Argon2id (or bcrypt) with appropriate work factor.
- Session cookies: `HttpOnly`, `SameSite=Lax`, `Secure` in production, 7‑day TTL.

## Versioning
- API version is not currently in the URL; we may introduce `/api/v1/` later.
- Backward‑breaking changes will be communicated via release notes.

## Implementation Tips
- Use a routing library that supports parameter validation (e.g., `express-validator` or `zod` middleware).
- Centralize error handling to format uniform error responses.
- Log requests with request ID and user ID for audit.
- Ensure event emission happens after successful DB commit (within transaction or via transactional outbox).

---
*This API contract map defines the interface between the TIMBERLOOP frontend and backend, ensuring a clear, secure, and server‑authoritative contract.*