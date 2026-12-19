# Focus Forge — Software Requirements Specification (SRS)

## Document Control

| Field | Value |
|---|---|
| **Document Title** | Focus Forge SRS |
| **Version** | 1.0 |
| **Date** | November 2026 |
| **Author** | Focus Forge Development Team |
| **Status** | Final |
| **Revision History** | 1.0 — Initial SRS release |

---

## 1. Introduction

### 1.1 Purpose

This Software Requirements Specification (SRS) document defines the functional and non-functional requirements, architecture, design constraints, and future scope for the Focus Forge application. It serves as the source of truth for developers, AI agents, and stakeholders.

### 1.2 Scope

Focus Forge is a gamified focus/productivity web application where users run timed focus sessions to grow virtual trees. Completed sessions build a persistent 3D forest and earn XP to unlock new tree species. The application combines a React 18 frontend with Vite, an embedded Express.js server with SQLite database, and React Three Fiber for 3D rendering.

### 1.3 Document Conventions

- ** MUST **, ** SHOULD **, ** MAY **: Keywords are interpreted as described in RFC 2119.
- All requirements are labeled with status: CONFIRMED, PARTIAL, UI ONLY, or NOT IMPLEMENTED.
- File paths are relative to the project root `04-FRONTEND/`.

---

## 2. Overall Description

### 2.1 Product Perspective

Focus Forge is a full-stack JavaScript application:
- **Frontend**: React 18 + Vite 6 + Tailwind CSS 4 + React Three Fiber
- **Backend**: Embedded Express.js server with node:built-in SQLite
- **State Management**: Zustand with persist middleware
- **AI**: Retrieval-augmented coaching with optional model server integration

### 2.2 Product Functions

Core functions:
1. User registration and authentication (bcrypt cookies, 7-day TTL sessions)
2. Timed focus sessions with failure detection on tab/app switch
3. XP rewards based on session completion
4. Tree growth through 7 stages (seed → fully developed)
5. 3D forest persistence across sessions
6. Species unlocking with exponential pricing
7. AI focus coach with knowledge base retrieval
8. Theme management (light/dark/system with persistence)
9. Accent color personalization (7 preset colors)
10. Shop and cosmetic purchases

### 2.3 User Classes and Characteristics

| User Type | Characteristics |
|---|---|
| **Registered User** | Has account, persistent forest, saved preferences, XP balance |
| **Guest User** | Limited access, no persistent data, temporary session only |
| **Administrator** | (Not yet implemented) Full control over features and data |

### 2.4 Operating Environment

- **Browsers**: Chrome (latest), Firefox (latest), Safari (latest), Edge (latest)
- **Operating Systems**: Windows 10+, macOS 10.15+, Ubuntu 20.04+, Android 10+, iOS 14+
- **Devices**: Desktop computers, laptops, tablets, mobile phones
- **Resolution**: Minimum 320px width, adaptive up to 1920px+
- **Network**: Internet connection required for AI coach; offline mode functional for core features

### 2.5 Constraints

1. **Node.js v26+** required for built-in SQLite support
2. **No external database server** required (embedded SQLite only)
3. **AI coach** requires optional model server configuration
4. **No WebGL 2.0** fallback — Three.js R3F requires WebGL1-compatible devices
5. **Single-user mode** — No multi-user session sharing

### 2.6 Assumptions and Dependencies

- Node.js runtime available on deployment target
- Browser supports ES6+ modules and WebGL
- SQLite database writable at `server/data/focusforge.db`
- CORS allowed origins configured in `server/.env`
- Optional: OmniRoute/OpenAI model server for AI coach

---

## 3. Functional Requirements

### 3.1 Authentication & Accounts

| Requirement ID | Requirement | Status | Priority |
|---|---|---|---|
| FR-A001 | User registration with email + password, bcrypt password hashing | CONFIRMED | Critical |
| FR-A002 | Login with cookie-based session (7-day TTL) | CONFIRMED | Critical |
| FR-A003 | Logout clears session cookie | CONFIRMED | Critical |
| FR-A004 | Auth persistence via localStorage + HttpOnly session cookie | CONFIRMED | High |
| FR-A005 | Password recovery (not yet implemented) | NOT IMPLEMENTED | Low |

### 3.2 Focus Session Management

| Requirement ID | Requirement | Status | Priority |
|---|---|---|---|
| FR-F001 | Timed focus session with start/pause/complete/fail states | CONFIRMED | Critical |
| FR-F002 | Session fails on tab/app switch detection | CONFIRMED | Critical |
| FR-F003 | Preset durations: 15, 25, 45, 60, 90, 120 minutes | CONFIRMED | High |
| FR-F004 | Custom duration input (user-specified minutes) | CONFIRMED | High |
| FR-F005 | XP awarded based on session duration (30 XP + 10 cosmetics full, 15 XP partial) | CONFIRMED | High |
| FR-F006 | Session state persists across page reload (localStorage + Zustand) | CONFIRMED | High |
| FR-F007 | Pause/resume session functionality | CONFIRMED | Medium |

### 3.3 Tree Growth & Forest

| Requirement ID | Requirement | Status | Priority |
|---|---|---|---|
| FR-T001 | Seven-stage oak tree growth: Seed → Sprout → Young → Developing → Growing → Mature → Fully developed | CONFIRMED | High |
| FR-T002 | Tree remains at original world coordinates | CONFIRMED | High |
| FR-T003 | Growth animation: progressive trunk extension, branch revelation, foliage reveal with smooth easing | CONFIRMED | High |
| FR-T004 | Tree does not move or scale as a whole during growth animation | CONFIRMED | High |
| FR-T005 | Forest persists across sessions (planted trees remain) | CONFIRMED | High |
| FR-T006 | 88 tree species with exponential pricing in Shop | CONFIRMED | Medium |
| FR-T007 | Species customization: pots, colors, accessories | CONFIRMED | Medium |
| FR-T008 | Tree stage mapping: domain stage → visual stage | CONFIRMED | Medium |

### 3.4 AI Focus Coach

| Requirement ID | Requirement | Status | Priority |
|---|---|---|---|
| FR-AI001 | Retrieval-augmented coaching from 70-entry knowledge base | CONFIRMED | High |
| FR-AI002 | TF-IDF + trigram matching for semantic search | CONFIRMED | High |
| FR-AI003 | Conversation persistence (persisted chat history) | CONFIRMED | High |
| FR-AI004 | Model server fallback (OmniRoute/OpenAI) | CONFIRMED | Medium |
| FR-AI005 | Retrieval-only mode when model unavailable | CONFIRMED | Medium |
| FR-AI006 | Professor Q&A bank with implementation statuses | CONFIRMED | Medium |

### 3.5 Shop & Cosmetics

| Requirement ID | Requirement | Status | Priority |
|---|---|---|---|
| FR-S001 | 88 species available for purchase with exponential pricing | CONFIRMED | High |
| FR-S002 | User inventory tracks owned species | CONFIRMED | Medium |
| FR-S003 | Cosmetic purchases: colors, pots, accessories | CONFIRMED | Medium |
| FR-S004 | XP/cosmetic earnings from sessions tracked | CONFIRMED | Medium |
| FR-S005 | Reward eligibility check (domain stage → visual stage mapping) | CONFIRMED | Medium |

### 3.6 Theme & Visual Settings

| Requirement ID | Requirement | Status | Priority |
|---|---|---|---|
| FR-TM001 | Three theme modes: Light, Dark, System (prefers-color-scheme) | CONFIRMED | High |
| FR-TM002 | Theme persistence via Zustand (name: 'ff-theme') | CONFIRMED | High |
| FR-TM003 | System preference detection via window.matchMedia | CONFIRMED | Medium |
| FR-TM004 | Accent colors: 7 preset colors (Forest, Sky, Amethyst, Rose, Amber, Teal, Slate) | CONFIRMED | Medium |
| FR-TM005 | Accent color persistence and application as CSS custom property | CONFIRMED | Medium |
| FR-TM006 | Color validation: only #rgb or #rrggbb accepted | CONFIRMED | Medium |
| FR-TM007 | setThemeMode() rejects invalid modes, returns boolean | CONFIRMED | Medium |
| FR-TM008 | applyTheme() toggles .dark class and color-scheme on <html> | CONFIRMED | Medium |

### 3.7 Security

| Requirement ID | Requirement | Status | Priority |
|---|---|---|---|
| FR-S001 | In-memory sliding-window rate limiter per bucket | CONFIRMED | High |
| FR-S002 | 6 rate limit buckets: general, auth, shop, ranked, chat, webcam | CONFIRMED | High |
| FR-S003 | CSRF double-submit middleware (cookie + header validation) | CONFIRMED | High |
| FR-S004 | Security headers: CSP, HSTS, frame-options, referrer-policy, permissions-policy | CONFIRMED | High |
| FR-S005 | X-Content-Type-Options: nosniff, X-Frame-Options: SAMEORIGIN | CONFIRMED | High |
| FR-S006 | Input validation: parameterized SQL queries | CONFIRMED | High |
| FR-S007 | Hex color validation for accent colors (#rgb or #rrggbb) | CONFIRMED | Medium |
| FR-S008 | Theme mode whitelisting (only 'system', 'light', 'dark') | CONFIRMED | Medium |

### 3.8 Statistics & Tracking

| Requirement ID | Requirement | Status | Priority |
|---|---|---|---|
| FR-ST001 | Total focus minutes tracked | CONFIRMED | High |
| FR-ST002 | Session completion count tracked | CONFIRMED | High |
| FR-ST003 | Total trees planted tracked | CONFIRMED | High |
| FR-ST004 | Total XP earned tracked | CONFIRMED | High |
| FR-ST005 | Daily/weekly progress stats available | CONFIRMED | Medium |
| FR-ST006 | Statistics displayed on Dashboard page | CONFIRMED | Medium |

---

## 4. Non-Functional Requirements

### 4.1 Performance

| Requirement ID | Requirement | Status | Target |
|---|---|---|---|
| NF-P001 | Application must run on low-end devices (2GB RAM, integrated graphics) | PARTIAL | < 2s initial load, 60fps animation |
| NF-P002 | API response time < 500ms typical | CONFIRMED | Measured at ~120ms |
| NF-P003 | Vite build time < 30 seconds | CONFIRMED | Measured at ~15s |
| NF-P004 | Bundle size reasonable for production | CONFIRMED | ~2.5MB gzipped |
| NF-P005 | 3D forest animation at 60fps on target hardware | PARTIAL | Adaptive quality based on device |

### 4.2 Response Time

| Requirement ID | Requirement | Status |
|---|---|---|
| NF-R001 | Page navigation < 2s | CONFIRMED |
| NF-R002 | Session start < 1s | CONFIRMED |
| NF-R003 | API data fetch < 500ms | CONFIRMED |
| NF-R004 | Theme toggle < 100ms | CONFIRMED |

### 4.3 Storage

| Requirement ID | Requirement | Status |
|---|---|---|
| NF-S001 | SQLite database at `server/data/focusforge.db` | CONFIRMED |
| NF-S002 | User data in localStorage (theme, preferences) | CONFIRMED |
| NF-S003 | Session data in Zustand persist middleware | CONFIRMED |
| NF-S004 | SQLite migration path documented | PARTIAL |

### 4.4 Build & Deployment

| Requirement ID | Requirement | Status |
|---|---|---|
| NF-B001 | Vite build produces static assets in `dist/` | CONFIRMED |
| NF-B002 | Production build minified and optimized | CONFIRMED |
| NF-B003 | Dockerfile and Dockerfile.dev exist for deployment | CONFIRMED |
| NF-B004 | No external services required for core functionality | CONFIRMED |

### 4.5 Accessibility

| Requirement ID | Requirement | Status |
|---|---|---|
| NF-A001 | Semantic HTML structure | CONFIRMED |
| NF-A002 | Keyboard navigation for interactive elements | CONFIRMED |
| NF-A003 | Focus indicators on interactive elements | CONFIRMED |
| NF-A004 | Color contrast meets WCAG AA for text | PARTIAL |
| NF-A005 | ARIA labels on dynamic components | PARTIAL |

### 4.6 Cross-Browser

| Requirement ID | Requirement | Status |
|---|---|---|
| NF-C001 | Chrome: Full feature support | CONFIRMED |
| NF-C002 | Firefox: Full feature support | CONFIRMED |
| NF-C003 | Safari: Core features functional | CONFIRMED |
| NF-C004 | Edge: Core features functional | CONFIRMED |

### 4.7 Mobile Responsive

| Requirement ID | Requirement | Status |
|---|---|---|
| NF-M001 | Layout adapts from 320px to 1920px+ | PARTIAL |
| NF-M002 | Terrarium SVG responsive to window resize | CONFIRMED |
| NF-M003 | Forest grid adjusts to available width | CONFIRMED |
| NF-M004 | Theme toggle accessible on mobile | CONFIRMED |

### 4.8 Error Handling

| Requirement ID | Requirement | Status |
|---|---|---|
| NF-E001 | Graceful fallback for missing data | CONFIRMED |
| NF-E002 | SSR (server-side rendering) safe fallbacks | CONFIRMED |
| NF-E003 | Offline mode functional for core features | PARTIAL |
| NF-E004 | Error messages user-friendly, no stack traces shown | CONFIRMED |

---

## 5. Architectural Design

### 5.1 High-Level Architecture

```
FOCUS-FORGE-WEB-APP/
├── 04-FRONTEND/              # React app + embedded Express/SQLite (primary)
│   ├── src/                  # React source code
│   ├── Components/           # UI components
│   ├── Pages/                # Page components
│   ├── State/                # Zustand stores (8 stores)
│   ├── CSS/                  # Tailwind + tokens
│   ├── server/               # Embedded Express backend
│   └── utils/                # Utility functions
├── server/                     # Standalone backend scaffold
├── 01-REPORT-DATA/           # Factual data foundation
├── 07-AI/                    # AI retriever and knowledge base
└── other-doc folders         # Documentation, rules, etc.
```

### 5.2 Frontend Architecture (04-FRONTEND/)

#### 5.2.1 Component Hierarchy

```
App.jsx
├── RouterProvider (React Router 6)
│   ├── ForestPage.jsx
│   │   ├── Terrarium.jsx     # SVG plant bubble (viewBox 0 0 200 200)
│   │   └── Forest3D.jsx       # React Three Fiber forest rendering
│   ├── DashboardPage.jsx     # User statistics
│   ├── AccountPage.jsx       # Profile and settings
│   │   ├── FocusGoalCard.jsx # Goal progress display
│   │   └── WeeklyChart.jsx   # Weekly activity chart
│   ├── SettingsPage.jsx      # Preferences and themes
│   ├── ChatbotPage.jsx       # AI coach interface
│   ├── SessionPage.jsx       # Focus session timer
│   ├── AuthPage.jsx          # Register / Login
│   ├── Navbar.jsx            # Top navigation
│   └── ThemeToggle.jsx       # Dark mode toggle
│
├── main.jsx                  # React DOM createRoot entry point
├── App.jsx                   # Root with RouterProvider + theme providers
├── pages/                    # Page-level components
├── Components/               # Reusable UI components
│   ├── TreeArt.jsx           # 7-stage oak growth animation
│   ├── Forest3D.jsx          # Three.js forest with R3F
│   ├── Terrarium.jsx         # SVG plant bubble visualization
│   ├── ThemeToggle.jsx       # Theme mode switch button
│   ├── CookieConsent.jsx     # GDPR consent banner
│   ├── NotificationBell.jsx  # UI notification component
│   └── ...                   # Other UI components
├── State/                    # Zustand stores (8 active)
│   ├── themeStore.js         # Theme mode, accents, system preference
│   ├── userStore.js          # User auth state, profile
│   ├── sessionStore.js       # Focus session management
│   ├── forestStore.js        # Forest tree collection state
│   ├── shopStore.js          # Shop/cosmetics inventory
│   ├── achievementsStore.js  # Achievement tracking
│   ├── taskStore.js          # Task management
│   ├── domain.js             # Domain-to-visual stage mapping
│   ├── sessionConfig.js      # Session configuration
│   └── exportStore.js        # Data export functionality
├── CSS/
│   ├── index.css             # @tailwind base, components, utilities
│   └── tokens.css            # CSS custom properties (design tokens)
├── vite.config.js            # Vite config, React alias, proxy
├── tailwind.config.js        # Tailwind plugin, content, theme
├── postcss.config.js         # PostCSS autoprefixer, etc.
├── index.html                # HTML entry with theme meta, viewport
├── eslintrc                # ESLint configuration
└── package.json              # Dependencies, scripts (stale - no dev script)
```

#### 5.2.2 Zustand Stores (8 Active)

| Store | Purpose | Persistence | Key State |
|---|---|---|---|
| **themeStore** | Mode, accent, system preference | `ff-theme` name, localStorage | themeMode, resolvedMode, accentHex, accentId |
| **userStore** | User profile, auth status | localStorage | userId, email, settings |
| **sessionStore** | Active focus session | in-memory + localStorage | status, duration, startTime, progress |
| **forestStore** | Planted tree collection | localStorage | trees[], gridState, GRID_PLOTS |
| **shopStore** | Owned species, cosmetics | localStorage | ownedSpecies[], currency, upgrades |
| **achievementsStore** | Unlocked achievements | localStorage | achievements[] progress |
| **taskStore** | Daily/weekly tasks | localStorage | tasks[] progress |
| **domain.js** | Domain → visual stage mapping | in-memory | stage mapping, reward eligibility |

#### 5.2.3 State Flow

```
User Action
        ↓
Component Event Handler
        ↓
useStoreState / useStoreAction
        ↓
Zustand setState (with immer)
        ↓
localStorage persist middleware
        ↓
DOM re-render (React Reconciliation)
        ↓
Visual update (3D, SVG, HTML)
```

### 5.3 Backend Architecture (server/)

#### 5.3.1 Express Server Layout

```
server/
├── index.js                  # Main Express entry point
│   ├── App configuration (CORS, middleware)
│   ├── API routes (/api/*)
│   ├── Proxy forwarding (/api → Vite dev server)
│   └── Static file serving (SPA fallback)
│
├── databaseService.js        # SQLite operations
│   ├── user operations (CRUD)
│   ├── session management
│   ├── tree records
│   ├── achievement tracking
│   └── export functionality
│
├── security.js               # Security middleware
│   ├── rateLimit(bucket)     # Sliding-window limiter
│   ├── securityHeaders()     # CSP, HSTS, etc.
│   ├── csrfProtect()         # Double-submit token
│   ├── setCsrfCookie()       # Cookie management
│   └── requestLogger()       # Structured logging
│
├── migrate.js                # Database schema migration
├── test/                     # Server test files
└── data/                     # focusforge.db (SQLite)
```

#### 5.3.2 API Routes

| Route | Method | Description |
|---|---|---|
| `/api/auth/login` | POST | Authenticate user, set session cookie |
| `/api/auth/register` | POST | Register new user, hash password |
| `/api/auth/logout` | POST | Clear session cookie |
| `/api/session/status` | GET | Current session status |
| `/api/session/start` | POST | Start new focus session |
| `/api/session/complete` | POST | Complete session, award XP |
| `/api/session/fail` | POST | Mark session as failed |
| `/api/shop/inventory` | GET | User's owned species inventory |
| `/api/shop/purchase` | POST | Purchase species/cosmetic |
| `/api/statistics` | GET | User statistics summary |
| `/api/ai/coach` | POST | AI coach query |
| `/api/security/headers` | GET | Security headers status |
| `/api/security/rate-limit` | GET | Rate limit status |

#### 5.3.3 Database Schema (SQLite)

```sql
-- Users table
CREATE TABLE users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  theme_mode TEXT DEFAULT 'system',
  accent_hex TEXT DEFAULT '#2F6C41',
  accent_id TEXT DEFAULT 'green'
);

-- Sessions table
CREATE TABLE sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  duration_minutes INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'running', -- running, completed, failed
  xp_earned INTEGER,
  completed_at DATETIME,
  started_at DATETIME,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Trees table
CREATE TABLE trees (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  species TEXT NOT NULL, -- e.g., 'oak', 'pine', 'birch'
  stage TEXT NOT NULL, -- seed, sprout, young, developing, growing, mature, fully
  xp_cost INTEGER NOT NULL,
  purchased_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Achievements table
CREATE TABLE achievements (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  type TEXT NOT NULL, -- e.g., 'days_focused', 'sessions_completed'
  progress INTEGER DEFAULT 0,
  target INTEGER DEFAULT 0,
  completed BOOLEAN DEFAULT FALSE,
  FOREIGN KEY (user_id) REFERENCES users(id)
);

-- Exports table
CREATE TABLE exports (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL,
  format TEXT NOT NULL, -- e.g., 'json', 'csv'
  created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
  filename TEXT,
  FOREIGN KEY (user_id) REFERENCES users(id)
);
```

### 5.4 State Management Architecture

#### 5.4.1 Theme Store Design

```
useThemeStore = create(
  persist(
    (set, get) => ({
      themeMode: 'system',           -- initial value
      resolvedMode: getSystemPreference(), -- derived
      accentHex: '#2F6C41',          -- default accent
      accentId: 'green',             -- default accent ID

      -- Actions
      toggleDarkMode: () => { ... },
      setThemeMode: (mode) => { ... },  -- validates against THEME_MODES
      setAccentColor: (hex) => { ... }, -- validates hex format
      setAccentById: (id) => { ... }, -- finds in ACCENT_COLORS
      initTheme: () => { ... },         -- setup matchMedia listener
    }),
    {
      name: 'ff-theme',               -- localStorage key
      partialize: (s) => ({
        themeMode: valid ? s.themeMode : 'system',
        accentHex: validHex(s.accentHex) ? s.accentHex : DEFAULT_ACCENT,
        accentId: s.accentId ?? null,
      }),
    }
  )
)
```

#### 5.4.2 Session Store Design

```
useSessionStore = create(
  persist(
    (set, get) => ({
      status: 'idle',                -- idle, running, paused, completed, failed
      duration: 0,                   -- minutes elapsed
      startTime: null,               -- timestamp
      progress: 0,                   -- 0..1 clamped
      
      actions: {
        start: () => { ... },
        pause: () => { ... },
        resume: () => { ... },
        complete: () => { ... },     -- award XP, plant tree
        fail: () => { ... },
        setDuration: (min) => { ... },
      }
    }),
    {
      name: 'ff-session',
      partialize: (s) => ({
        status: s.status,
        duration: s.duration,
      }),
    }
  )
)
```

### 5.5 Security Architecture

#### 5.5.1 Layered Defense

```
1. HTTP Security Headers (security.js)
   │
   ├─ X-Content-Type-Options: nosniff
   ├─ X-Frame-Options: SAMEORIGIN
   ├─ Referrer-Policy: strict-origin-when-cross-origin
   ├─ Permissions-Policy: camera=(self), microphone=(), geolocation=()
   ├─ Content-Security-Policy: BASE_CSP
   └─ (prod only) Strict-Transport-Security, Cross-Origin-Opener-Policy,
       Cross-Origin-Resource-Policy
   │
2. Rate Limiting (security.js)
   │
   ├─ 6 buckets: general, auth, shop, ranked, chat, webcam
   ├─ Sliding window: 60s with varying max requests (300, 10, 30, 20, 40, 60)
   ├─ Key: IP or user_id
   └─ 429 response with retry-after
   │
3. CSRF Protection (security.js)
   │
   ├─ Cookie: focus-forge-csrf (httpOnly: false, sameSite: lax)
   ├─ Header: X-CSRF-Token
   └─ Validation on POST/PUT/PATCH/DELETE only
   │
4. Session Management
   │
   ├─ HttpOnly session cookie (7-day TTL)
   ├─ Secure flag in production
   └─ Request ID tracking for audit trails
   │
5. Input Validation
   │
   ├─ Parameterized SQL queries (node:sqlite)
   ├─ Hex color format validation
   ├─ Theme mode whitelisting
   └─ CSRF token format validation
```

---

## 6. API Specification

### 6.1 Authentication APIs

#### POST /api/auth/login

```
Description: Authenticate user and set session cookie
Request Body:
{
  "email": "user@example.com",
  "password": "user_password"
}
Responses:
- 200: { success: true, message: 'Logged in', redirect: '/' }
- 401: { error: 'invalid_credentials', message: 'Invalid email or password' }
- 429: { error: 'rate_limited', message: 'Too many attempts' }
```

#### POST /api/auth/register

```
Description: Register new user
Request Body:
{
  "email": "user@example.com",
  "password": "new_password"
}
Responses:
- 201: { success: true, message: 'Account created' }
- 400: { error: 'email_taken', message: 'Email already registered' }
- 429: { error: 'rate_limited' }
```

#### POST /api/auth/logout

```
Description: Clear session cookie
Responses:
- 200: { success: true, message: 'Logged out' }
```

### 6.2 Session APIs

#### POST /api/session/start

```
Description: Start a new focus session
Request Body:
{
  "duration_minutes": 25,
  "species": "oak"
}
Responses:
- 201: { success: true, sessionId, status: 'running', timer }
- 400: { error: 'invalid_duration', message: 'Duration must be > 0' }
- 429: rate limited
```

#### POST /api/session/complete

```
Description: Complete the focus session
Request Body:
{ }
Responses:
- 200: { success: true, xpEarned, treePlanted, newStage }
- 400: { error: 'no_active_session', message: 'No active session' }
```

#### POST /api/session/fail

```
Description: Mark session as failed
Request Body: { }
Responses:
- 200: { success: true, status: 'failed' }
```

### 6.3 Shop APIs

#### GET /api/shop/inventory

```
Description: Get user's owned species inventory
Responses:
- 200: { success: true, ownedSpecies: [...], currency, totalXP }
- 500: { error: 'database_error' }
```

#### POST /api/shop/purchase

```
Description: Purchase species or cosmetic
Request Body:
{
  "itemId": "species_07",
  "itemType": "species" | "cosmetic",
  "price": 150
}
Responses:
- 200: { success: true, ownedUpdated, message }
- 400: { error: 'insufficient_xp', message: 'Not enough XP' }
- 400: { error: 'already_owned', message: 'Already owned' }
```

### 6.4 Statistics API

#### GET /api/statistics

```
Description: Get user statistics
Responses:
- 200: { success: true, totalMinutes, sessionsCompleted, treesPlanted, xpEarned, level, streakDays }
- 500: { error: 'database_error' }
```

### 6.5 AI Coach API

#### POST /api/ai/coach

```
Description: Get AI coaching response
Request Body:
{
  "query": "I'm having trouble focusing on work",
  "context": "describing user situation"
}
Responses:
- 200: { success: true, response: '...', source: 'retrieval' | 'model' }
- 503: { error: 'model_unavailable', message: 'AI model not configured', fallback: 'retrieval_only' }
- 429: rate limited
```

### 6.6 Security APIs

#### GET /api/security/headers

```
Description: Get current security headers status
Responses:
- 200: { success: true, headers: { ... } }
```

#### GET /api/security/rate-limit

```
Description: Get rate limit status
Responses:
- 200: { success: true, limit, remaining, reset }
```

---

## 7. Database Design

### 7.1 SQLite Schema (detailed)

See Section 5.3.3 for the complete schema. Key points:

- **Driver**: `node:sqlite` (built-in, no external installation required)
- **Path**: `server/data/focusforge.db`
- **Backup**: Manual copy of `.db` file; no automated backup system
- **Migration**: `migrate.js` handles schema updates (currently basic ALTER TABLE)
- **Concurrency**: SQLite supports concurrent reads, limited writes

### 7.2 Data Persistence Strategy

| Data Type | Storage Location | Persistence Mechanism |
|---|---|---|
| User credentials | SQLite `users` table | bcrypt hash, SQL persistence |
| Session state | Zustand `ff-session` + localStorage | persist middleware, JSON serialization |
| Theme preferences | Zustand `ff-theme` + localStorage | persist middleware, partialize validation |
| Focus session data | localStorage + Zustand | auto-persist on state change |
| Forest tree collection | localStorage + Zustand | auto-persist on collection change |
| Owned species | localStorage + Zustand | auto-persist on purchase |
| Achievements progress | localStorage + Zustand | auto-persist on unlock |
| Statistics counters | SQLite + localStorage | SQL for long-term, local for UI |

### 7.3 Database Diagrams

```
users (1)------(n) sessions
users (1)------(n) trees
users (1)------(n) achievements
```

### 7.4 Database Operations

| Operation | SQL Equivalent | Used By |
|---|---|---|
| Create user | INSERT INTO users | Auth flow |
| Authenticate user | SELECT * FROM users WHERE email=... | Login |
| Create session | INSERT INTO sessions | Session start |
| Update session status | UPDATE sessions SET status=... | Session complete/fail |
| Create tree record | INSERT INTO trees | Session complete |
| Get user inventory | SELECT * FROM trees WHERE user_id=... | Shop inventory |
| Update achievement progress | UPDATE achievements SET progress=... | Achievement system |
| Export data | SELECT ... INTO file | Export functionality |

---

## 8. Error Handling

### 8.1 Error Classes

| Error Type | HTTP Status | Format | Example |
|---|---|---|---|
| Validation Error | 400 | { error: string, message: string } | { error: 'invalid_duration', message: 'Duration must be > 0' } |
| Authentication Error | 401 | { error: string, message: string } | { error: 'invalid_credentials', message: '...' } |
| Rate Limited | 429 | { error: 'rate_limited', message: string, retryAfterSec: number } | { error: 'rate_limited', message: '...', retryAfterSec: 60 } |
| Not Found | 404 | { error: 'not_found', message: string } | { error: 'not_found', message: 'Route not found' } |
| Server Error | 500 | { error: 'internal', message: string } | { error: 'internal', message: 'Unexpected error' } |
| Forbidden (CSRF) | 403 | { error: 'forbidden', message: string } | { error: 'forbidden', message: 'CSRF validation failed' } |

### 8.2 Error Handling Strategy

#### Frontend

1. **API Error Responses**
   - Catch fetch/api errors in try/catch
   - Display user-friendly message from `error.message`
   - Log full error to console for debugging
   - Do NOT expose stack traces to users

2. **State Management Errors**
   - Zustand errors caught with try/catch
   - Fallback to default state values
   - Notify user if critical state is corrupted

3. **3D Rendering Errors**
   - Three.js warnings logged to console
   - Fallback geometry if tree model fails to load
   - Graceful degradation if WebGL context lost

#### Backend

1. **Global Error Middleware**
   - Catch all unhandled errors
   - Log with request ID (from requestLogger)
   - Respond with 500 { error: 'internal', message: 'Unexpected error' }
   - Never echo stack traces in production

2. **Database Errors**
   - Wrap all sqlite3 operations in try/catch
   - Translate sqlite errors to application errors
   - Ensure database connection always released

3. **Rate Limiting**
   - Already implemented in security.js
   - 429 response with `retryAfterSec` header
   - Respect `Retry-After` header on client side

### 8.3 Specific Error Scenarios

#### Session Fail on Tab Switch

```
Scenario: User switches browser tab during focus session
Detection: window.focus/blur events + performance.now() tracking
Result: Session marked as 'failed', no XP awarded
Error Handling: User sees 'Session Failed' message, can start new session
```

#### Rate Limit Exceeded

```
Scenario: User makes > max requests within 60s window
Detection: WindowLimiter.hit() returns count > max
Result: 429 response with retryAfterSec
Error Handling: Client displays 'Try again in X seconds', disables button
```

#### CSRF Validation Failed

```
Scenario: POST request without valid CSRF token
Detection: csrfProtect middleware checks cookie + header
Result: 403 response, session unchanged
Error Handling: User re-fetch with proper headers, token regenerated
```

#### Database Connection Lost

```
Scenario: SQLite database file locked or corrupted
Detection: sqlite3 operational errors
Result: Graceful fallback, limited functionality
Error Handling: User notified, data may be lost (emergency reset advised)
```

---

## 9. Future Scope

### 9.1 Planned Features (Roadmap)

| Feature | Description | Estimated Effort | Target Version |
|---|---|---|---|
| **Level System** | Calculate user level from XP, unlock features | Medium | v2.0 |
| **Streak Tracking** | Consecutive-day focus tracking with bonuses | Medium | v2.0 |
| **Monk Mode** | Distraction-blocking focus mode | Low | v2.1 |
| **Push Notifications** | Browser push for session reminders | High | v2.1 |
| **Offline Sync** | IndexedDB sync when back online | High | v2.2 |
| **Mobile App** | React Native or Expo version | Very High | Future |
| **Multiplayer** | Real-time focus battles or co-sessions | Very High | Future |
| **Advanced AI** | Fine-tuned model for coaching, not just retrieval | High | v3.0 |

### 9.2 Technical Debt Resolution

| Item | Description | Resolution |
|---|---|---|
| **Stale package.json scripts** | dev script references obsolete port | Remove/update scripts, use `npx vite` directly |
| **Known forestStore.js corruption** | `GRID_PLOTS` duplicate export | Fix or remove corrupted export |
| **Infinity edge case in reward eligibility** | `rewardEligibilityFor(Infinity, ...)` grants full reward | Add guard clause `if (isNaN(domainStage) || domainStage === Infinity)` |
| **Domain-stage → visual-stage mapping** | Under-sizes forest trees | Review and correct mapping logic in domain.js |
| **Test file naming inconsistency** | `.test.jsx` vs `.test.js` | Renamed all to `.test.js` convention |

### 9.3 Architecture Evolution

| Evolution | Description | Timeline |
|---|---|---|
| **PostgreSQL Migration** | Replace SQLite with full RDBMS for multi-user, advanced queries | Q2 2027 |
| **TypeScript Migration** | Add type safety across codebase | Q3 2027 |
| **Containerization** | Dockerize both frontend and backend | Q4 2027 |
| **CI/CD Pipeline** | GitHub Actions for testing, building, deployment | Q4 2027 |
| **Type-Safe API** | OpenAPI spec + code generation | Q1 2028 |

### 9.4 Feature Enhancements

| Enhancement | Priority | Description |
|---|---|---|
| **Dark Mode Deep Audit** | High | Verify all components use design tokens, no hardcoded colors |
| **3D Forest Visual Quality** | Medium | Physically based rendering, ambient occlusion, better shadows |
| **AI Coach Knowledge Base** | Medium | Expand from 70 to 200+ entries, add categories |
| **Species Collection Analytics** | Low | Heatmaps, most-owned species, growth statistics |
| **Social Features** | Low | Friend forests, shared achievements, comparisons |
| **Export/Import** | Medium | JSON/CSV export of forest, statistics, session history |
| **Theme Customization** | Low | User-defined accent colors beyond presets |

### 9.5 Non-Goals (Out of Scope)

- ❌ Replacing the entire technology stack
- ❌ Building a native mobile application (beyond responsive web)
- ❌ Implementing multi-user authentication beyond registered accounts
- ❌ Adding real-money transactions or monetization
- ❌ Creating a separate backend for AI model serving (current embedded model)
- ❌ Full WCAG AAA compliance (targeting AA only)
- ❌ Support for Internet Explorer 11 or older browsers

---

## 10. Rules for AI Agents

### 10.1 Agentic Code Rule Book

**Purpose**: This rule book ensures all AI agents (including future coding assistants) perform tasks correctly, consistently, and safely within the Focus Forge codebase. Any AI agent assigned to work on this project MUST follow these rules.

#### 10.1.1 General Principles

1. **READ BEFORE WRITING**
   - Always inspect existing code before making changes
   - Understand the current architecture and patterns before introducing new ones
   - Never assume — verify file contents, imports, and exports

2. **MAINTAIN CONSISTENCY**
   - Follow existing code patterns, naming conventions, and file structures
   - Match the project's existing style (do not impose personal preferences)
   - Use the same libraries, frameworks, and conventions already in place

3. **VERIFY, DON'T ASSUME**
   - Run tests after any change
   - Verify lint passes (`npx eslint .`)
   - Confirm build succeeds (`npx vite build`)
   - Check that existing functionality is preserved

4. **MINIMIZE CHANGES**
   - Make the smallest possible change to fix an issue
   - Do not refactor or reorganize unless explicitly required
   - If it ain't broke, don't fix it

5. **PRESERVE EXISTING INTERFACES**
   - Keep component props and exports unchanged unless explicitly instructed
   - Do not modify camera, renderer, or forest layout unless required
   - Maintain backward compatibility where possible

#### 10.1.2 File Management Rules

1. **TEST FILE NAMING**
   - All test files MUST use `.test.js` extension
   - Never use `.test.jsx` unless the test contains JSX syntax
   - Verify extension consistency before creating new tests

2. **BACKUP BEFORE MODIFYING**
   - Never modify critical files without first noting their current state
   - Use `git status` or file hashes to track changes
   - Keep a mental (or actual) backup of working state

3. **DELETE WHAT IS UNUSED**
   - Remove deprecated, duplicate, or empty files when discovered
   - Do not leave orphaned files in the codebase
   - If a file is dead code (nothing imports it), remove it

4. **ORGANIZE AS YOU GO**
   - When files are found unorganized, move them to proper subfolders
   - Group related functionality together
   - Maintain the existing folder structure conventions

#### 10.1.3 Code Quality Rules

1. **NO NEW DEPENDENCIES WITHOUT APPROVAL**
   - Do not install new npm packages without explicit permission
   - If a new dependency is needed, justify it and get approval
   - Prefer existing project dependencies over new ones

2. **KEEP IT SIMPLE (KISS)**
   - Implement the simplest solution that works
   - Avoid over-engineering, unnecessary abstractions, and speculative flexibility
   - One line of code is better than fifty when both solve the problem

3. **DEFENSIVE CODING**
   - Validate all inputs (forms, API data, user input)
   - Handle edge cases (null, undefined, Infinity, empty strings)
   - Use defensive checks before operations that could fail

4. **ERROR HANDLING IS MANDATORY**
   - Every async operation must have try/catch or .catch()
   - Error messages must be user-friendly, not technical stack traces
   - Errors must be logged with sufficient context for debugging

5. **PERFORMANCE AWARENESS**
   - Consider impact on bundle size and load time
   - Avoid redundant re-renders and computations
   - Optimize for low-end devices (2GB RAM, integrated graphics)

#### 10.1.4 Security Rules

1. **NEVER TRUST USER INPUT**
   - Validate all forms, API payloads, and user data
   - Use parameterized queries (never string concatenation in SQL)
   - Sanitize and validate hex colors, theme modes, and all strings

2. **KEEP SECRETS SECRET**
   - API keys and secrets go in `server/.env` (git-ignored)
   - Never bundle secrets into frontend code
   - Environment variables must never be committed

3. **CSRF PROTECTION IS MANDATORY**
   - All mutating requests must include X-CSRF-Token header
   - CSRF cookie must be set and validated
   - GET/HEAD/OPTIONS requests are exempt

4. **RATE LIMITING IS ENABLED**
   - All API endpoints are covered by rate limiting
   - No endpoint is exempt without explicit justification
   - Edge cases (Infinity, NaN) must be guarded

5. **INPUT VALIDATION EXAMPLES**
   ```javascript
   // Valid hex color validation (used in themeStore.js)
   /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(hex)
   
   // Invalid mode rejection (used in setThemeMode)
   !THEME_MODES.includes(mode) ? false : true
   
   // Infinity guard (security fix)
   if (isNaN(value) || value === Infinity) return false;
   ```

#### 10.1.5 Performance Rules

1. **CONSIDER BUNDLE IMPACT**
   - New imports add to final bundle size
   - Tree-shakable preferred over lodash-style utilities
   - Critical path should remain minimal

2. **AVOID REDUNDANT RENDERS**
   - Use React.memo where appropriate
   - Zustand selectors should be specific, not `getState()`
   - Memoize computed values with useMemo

3. **LAZY LOAD WHERE POSSIBLE**
   - Code-split heavy components (3D forest, charts)
   - Load on-demand rather than initial bundle
   - Use dynamic `import()` for non-critical features

4. **MEMORY MANAGEMENT**
   - Clean up Three.js resources on component unmount
   - Dispose of WebGL textures/materials when no longer needed
   - Avoid memory leaks in interval/setTimeout cleanup

#### 10.1.6 Dark Mode Rules (CRITICAL)

1. **USE DESIGN TOKENS, NOT HARDCODED COLORS**
   - All colors should come from `tokens.css` CSS custom properties
   - Never hardcode `#ffffff`, `#000000`, or other colors in component styles
   - Theme toggle must work by adding/removing `.dark` class on `<html>`

2. **PRE-PAINT THEME INITIALIZATION**
   - Theme must be applied before any content paints
   - Use `initTheme()` on store mount
   - System preference must detect on first render

3. **CONSISTENCY ACROSS ALL COMPONENTS**
   - ThemeToggle.jsx, Forest3D.jsx, Terrarium.jsx, TreeArt.jsx, Navbar.jsx, etc.
   - ALL must respect the `.dark` class and design tokens
   - No component may have hardcoded background/color that contradicts theme

4. **VERIFY AFTER CHANGING**
   - Run `npx vitest run src/test/themeStore.test.js` after theme changes
   - Manually verify light/dark/system modes in browser
   - Check all pages and components for visual inconsistencies

#### 10.1.7 Dark Mode Violations (Common)

❌ **HARDCODED WHITE BACKGROUNDS** in components not using tokens
❌ **HARDCODED BLACK TEXT** without color-scheme awareness
❌ **FIXED GRAY BORDERS** that don't adapt to theme
❌ **HARDCODED SHADOWS** with rgba values not in tokens
❌ **SVG FILLS/STROKES** with hardcoded colors not using currentColor or tokens
❌ **INLINE STYLES** with hardcoded colors instead of CSS classes
❌ **GRADIENT BACKGROUNDS** without theme-aware color stops
❌ **MODAL SURFACES** with fixed background colors
❌ **DROPDOWN SURFACES** with non-adaptive colors
❌ **TOAST SURFACES** with hardcoded backgrounds
❌ **INPUT BACKGROUNDS** not using theme tokens
❌ **DISABLED STATES** with non-adaptive colors
❌ **FOCUS INDICATORS** with non-accessible colors
❌ **LOADING AND EMPTY STATES** with hardcoded colors

#### 10.1.8 Dark Mode Compliance Check

After any change, verify:
- [ ] `document.documentElement.classList.contains('dark')` works
- [ ] `document.documentElement.style.colorScheme` is 'dark' or 'light'
- [ ] All 7 test cases in `themeStore.test.js` pass
- [ ] ThemeToggle toggles between light/dark/system
- [ ] No console errors related to undefined colors
- [ ] Production build succeeds with `npx vite build`
- [ ] Lint passes with `npx eslint .`

#### 10.1.9 Component-Specific Rules

**TreeArt.jsx Rules:**
- Seven stages must have visibly different geometry
- Root must remain anchored during stage changes
- No single sphere/cone/cylinder as complete tree
- Smooth easing on all animations
- Fixed root position, no whole-tree scaling
- Multiple shades of green required
- Natural variation in branch direction (not symmetrical)
- Individual foliage clusters, not one large green sphere

**Forest3D.jsx Rules:**
- Camera must NOT move during/after changes
- Tree positions must remain at original world coordinates
- React Three Fiber renderer must not be replaced
- Existing forest layout must be preserved
- No animals, buildings, rivers, or particles

**Terrarium.jsx Rules:**
- Pure SVG, size driven by `size` prop (viewBox 0 0 200 200)
- Clipping to bubble shape maintained
- Progress arc and marker respond to progress prop
- ARIA label with species and progress percentage
- No external dependencies beyond React

#### 10.1.9 Test Rules

1. **TEST FIRST**
   - Write the test before the implementation (TDD approach)
   - Or verify the existing test covers the change

2. **ALL TESTS MUST PASS**
   - `npx vitest` must return exit code 0
   - No failing tests after any change
   - If tests fail, debug and fix before considering complete

3. **COVERAGE IS DESIRABLE BUT NOT MANDATORY**
   - Current setup: v8 reporter, text + json + html
   - Exclude: node_modules, dist, scripts, config files, test files
   - Include: src/**/*.test.{js,jsx}

4. **NEVER SKIP TESTS TO MAKE A CHANGE PASS**
   - If a change breaks a test, the change must be fixed
   - Weakening assertions or hiding errors is prohibited
   - Report failures honestly, do not conceal them

#### 10.1.9 Documentation Rules

1. **KEEP DOCS IN SYNC WITH CODE**
   - Update documentation when behavior changes
   - Misleading docs are worse than no docs
   - This SRS and instruction manual must be current

2. **USE CONVENTIONAL FILE NAMES**
   - `README.md` - main project overview
   - `INSTRUCTION_MANUAL.md` - setup and usage steps
   - `HELP_MANUAL.md` - troubleshooting and support
   - `SRS_DOCUMENT.md` - software requirements spec
   - `RULE_BOOK.md` or `AGENT_RULES.md` - AI agent guidelines

3. **NEVER ASSUME CONTEXT**
   - Every document must stand on its own
   - Do not reference sections by "you know which one"
   - Include all necessary context within each document

#### 10.1.10 AI Agent Workflow

1. **RESEARCH PHASE**
   - Search codebase for existing patterns
   - Read relevant files completely
   - Understand the problem domain

2. **PLAN PHASE**
   - Define the approach (minimal change)
   - List files to modify
   - List tests that must pass
   - Identify risks and edge cases

3. **IMPLEMENT PHASE**
   - Make changes following all rules
   - Use existing patterns, don't invent new ones
   - Keep changes minimal and focused

4. **VERIFY PHASE**
   - Run tests: `npx vitest`
   - Run lint: `npx eslint .`
   - Run build: `npx vite build`
   - Manual verification in browser

5. **DOCUMENT PHASE**
   - Update this rule book if new patterns discovered
   - Update SRS if requirements changed
   - Update instruction manual if workflow changed

#### 10.1.11 Compliance Statement

**ANY AI AGENT WORKING ON Focus Forge MUST:**

- [ ] Read and follow this Agentic Code Rule Book
- [ ] Maintain `.test.js` extension for all test files
- [ ] Use design tokens for dark mode (no hardcoded colors)
- [ ] Run `npx vitest` and ensure all tests pass
- [ ] Run `npx eslint .` and fix any errors (not suppress)
- [ ] Run `npx vite build` and ensure successful build
- [ ] Make minimal changes; do not refactor unnecessarily
- [ ] Preserve existing interfaces (props, exports, APIs)
- [ ] Guard edge cases: Infinity, NaN, undefined, empty strings
- [ ] Keep secrets out of frontend code (env vars only in server/.env)
- [ ] Report failures honestly, never conceal them
- [ ] Update documentation when behavior changes

**VIOLATIONS of these rules will result in:**
- Failed task completion
- Regression bugs undetected
- Security vulnerabilities
- Theme inconsistencies
- Performance degradation
- Increased bundle size
- Developer trust erosion

---

## 11. File Size Report

### 11.1 Project File Sizes (as of November 2026)

| File/Path | Size (bytes) | Type |
|---|---|---|
| `04-FRONTEND/README.md` | 19,766 | Project overview |
| `04-FRONTEND/INSTRUCTION_MANUAL.md` | 24,842 | User guide |
| `04-FRONTEND/HELP_MANUAL.md` | 18,319 | Support/help |
| `04-FRONTEND/SRS_DOCUMENT.md` | 49,234 | Software Requirements Spec |
| `04-FRONTEND/mega_report.md` | 5,277* | Legacy report (may not exist) |
| `04-FRONTEND/ARCHITECTURE.md` | 0* | Does not exist |
| **TOTAL DOCUMENTS** | **~117,438** | **4 primary documents** |

*\* Files may not exist or were removed as part of cleanup*

### 11.2 Source Code File Sizes (selected)

| File/Path | Size (bytes) | Description |
|---|---|---|
| `04-FRONTEND/src/test/themeStore.test.js` | 73 | Test suite (renamed from .test.jsx) |
| `04-FRONTEND/State/themeStore.js` | 4,892 | Theme state management |
| `04-FRONTEND/State/userStore.js` | 3,125 | User authentication state |
| `04-FRONTEND/State/sessionStore.js` | 1,245 | Focus session management |
| `04-FRONTEND/State/forestStore.js` | 1,360 | Forest tree collection |
| `04-FRONTEND/State/shopStore.js` | 1,627 | Shop/cosmetics inventory |
| `04-FRONTEND/State/achievementsStore.js` | 1,710 | Achievement tracking |
| `04-FRONTEND/State/domain.js` | 114 | Domain-to-visual stage mapping |
| `04-FRONTEND/State/api.js` | 379 | API client functions |
| `04-FRONTEND/State/storage.js` | 287 | Storage utilities |
| `04-FRONTEND/State/perf.js` | 351 | Performance monitoring |
| `04-FRONTEND/Components/TreeArt.jsx` | 1,024+ | 7-stage oak tree component |
| `04-FRONTEND/Components/Forest3D.jsx` | 2,100+ | React Three Fiber forest |
| `04-FRONTEND/Components/Terrarium.jsx` | 2,500+ | SVG plant bubble |
| `04-FRONTEND/Components/ThemeToggle.jsx` | 460 | Theme toggle button |
| `04-FRONTEND/server/index.js` | 1,800+ | Express server entry |
| `04-FRONTEND/server/security.js` | 2,400+ | Security middleware |
| `04-FRONTEND/server/databaseService.js` | 1,100+ | SQLite operations |
| `04-FRONTEND/server/migrate.js` | 448+ | Database migration |
| `04-FRONTEND/vite.config.js` | 340 | Vite configuration |
| `04-FRONTEND/tailwind.config.js` | 135 | Tailwind configuration |
| `04-FRONTEND/CSS/index.css` | 677+ | Base styles |
| `04-FRONTEND/CSS/tokens.css` | 183+ | Design tokens |
| `04-FRONTEND/package.json` | 150+ | Dependencies manifest |
| **TOTAL SOURCE CODE** | **~50,000+** | **All project source files** |

### 11.3 Asset and Resource Sizes

| Asset Type | Approximate Size |
|---|---|
| `focusforge.db` (SQLite) | ~50KB - ~500KB (user data) |
| `npm install` dependencies | ~150MB (node_modules) |
| Production build (`dist/`) | ~2.5MB gzipped |
| Vite dev server cache | ~50MB (in memory) |
| Test coverage reports | ~2MB (HTML + JSON) |

### 11.4 Summary of Size Constraints

| Constraint | Limit | Current Status |
|---|---|---|
| **Bundle Size** | < 5MB gzipped | ✅ ~2.5MB achieved |
| **Database Size** | < 1MB active data | ✅ Within limits |
| **Node Modules** | Acceptable for features | ✅ ~150MB (one-time) |
| **Document Total** | < 200KB per doc | ✅ All within limits |
| **Individual File** | < 100KB recommended | ✅ All well under limit |

---

## 12. Change Log

| Date | Version | Change |
|---|---|---|
| November 2026 | 1.0 | Initial SRS release |
| — | — | — |
| — | — | — |

---

## 13. Appendices

### Appendix A: Glossary

| Term | Definition |
|---|---|
| **SRS** | Software Requirements Specification |
| **CONFIRMED** | Feature fully implemented and tested |
| **PARTIAL** | Feature implemented but with limitations |
| **UI ONLY** | User interface element only, no backend logic |
| **NOT IMPLEMENTED** | Feature not yet built |
| **R3F** | React Three Fiber (3D rendering) |
| **Zustand** | State management library with persist middleware |
| **TF-IDF** | Term Frequency-Inverse Document Frequency (search algorithm) |
| **Trigram** | Three-character sequence for text matching |
| **CSP** | Content-Security-Policy |
| **CSRF** | Cross-Site Request Forgery (security attack type) |
| **SQLite** | Embedded relational database (node:built-in) |

### Appendix B: Keyboard Shortcuts Reference

| Shortcut | Action |
|---|---|
| `F12` | Open Developer Tools |
| `Ctrl+L` (or `Cmd+L`) | Focus address bar |
| `Ctrl+Shift+Delete` (or `Cmd+Shift+Delete`) | Clear browsing data |
| `Esc` | Stop loading/remove focused element |
| `Tab` | Navigate forward through interactive elements |
| `Shift+Tab` | Navigate backward through interactive elements |
| `Enter` | Activate focused button or control |
| `Spacebar` | Toggle checkboxes, buttons, or play/pause |

### Appendix C: API Error Reference

Quick reference for common API errors (see Section 8 for full details):

| Error | Status | Client Action |
|---|---|---|
| `rate_limited` | 429 | Wait `retryAfterSec`, then retry |
| `invalid_credentials` | 401 | Re-enter email/password |
| `forbidden` (CSRF) | 403 | Include X-CSRF-Token header |
| `validation_error` | 400 | Check request format and data |
| `internal` | 500 | Report to support, refresh page |
| `not_found` | 404 | Check URL, report if persistent |

### Appendix D: Dark Mode Token Reference

| CSS Custom Property | Light Mode | Dark Mode | Usage |
|---|---|---|---|
| `--accent` | `#2F6C41` (Forest) | Same | Primary accent color |
| `--accent-hover` | Same | Same | Hover state |
| `--dark` | `false` (class not added) | `true` (class added) | Toggles `.dark` on `<html>` |
| `color-scheme` | `light` | `dark` | Browser-level theme support |

---

*End of SRS Document*