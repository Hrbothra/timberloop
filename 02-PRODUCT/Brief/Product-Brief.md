# Product Brief — Timberloop / Focus Forge

## Product Vision Statement

> **Turn focused work into a growing virtual forest.**
> 
> Timberloop helps students and knowledge workers build consistency by converting
> successful focus sessions into a persistent, visual progress loop. The core
> value proposition — growing a forest from focused effort — makes long-term
> progress tangible without turning productivity into a distracting game.

## Target Audience

| Segment | Needs | Timberloop Solution |
|---|---|---|
| Students | Exam prep, study consistency, visual progress | Focus sessions → tree growth, roadmaps → study planning |
| Remote workers | Deadline management, deep work, burnout prevention | Focus timer, Monk Mode, session statistics |
| Knowledge workers | Habit formation, progress tracking, work-life balance | Goals, roadmaps, statistics, ranked data |

## Core Features (Minimum Viable Product)

| Feature | Priority | Status |
|---|---|---|
| User authentication & sessions | High | Implemented (backend routes, SQLite) |
| Focus timer with reward policy | High | Implemented (policy: 0.98 ratio, 480s partial) |
| Forest progression visualization | High | Implemented (Three.js + React Three Fiber) |
| Shop/species catalogue | Medium | Implemented (154 species, cost/XP system) |
| Statistics & ranked data | Medium | Implemented (API routes, demo data) |
| Goals & roadmaps with dependencies | Medium | Implemented (schema, pending tests) |
| AI Coach conversation | Low | Implemented (structure, provider-dependent) |
| Webcam presence verification | Low | Implemented (prototype endpoint) |
| Monk Mode distraction blocking | Low | Implemented (schema, API structure) |
| Offline-session replay | Low | Implemented (API structure) |

## Reward Policy (Domain Constants)

```js
// ✅ Reward policy — shared between frontend and backend
export const REWARD_POLICY = {
  // Full reward: activeTimeRatio >= 0.98 (e.g., 25-min session with 24.5+ active mins)
  FULL_RATIO: 0.98,
  FULL_XP: 30,
  FULL_CURRENCY: 10,
  
  // Partial reward: actualDuration >= 480 seconds (8 minutes)
  PARTIAL_MIN_SECONDS: 480,
  PARTIAL_XP: 15,
  PARTIAL_CURRENCY: 0, // No cosmetic currency on partial
  
  // Duration bounds
  MIN_DURATION_MINUTES: 5,
  MAX_DURATION_MINUTES: 120,
  DEFAULT_DURATION_MINUTES: 25,
};
```

## Technical Constraints & Decisions

| Decision | Reason | Tradeoff |
|---|---|---|
| SQLite initially | Simplified deployment & development | PostgreSQL migration planned but not active |
| Server-authoritative rewards | Prevent client manipulation | Requires backend validation on every session |
| Dependency-based roadmaps | Supports genuine learning sequences | Introduces graph validation & cycle detection |
| Daten-driven tree species | Allows new species without rewriting growth engine | Requires species data schema compliance |
| AI as advisory layer | Intelligent recommendations, user control | Provider-dependent; fallback to lexical retriever |
| Minimal Monk Mode | Encourages focus without surveillance | Limited feature set; no invasive monitoring |

## API Endpoints (Priority Order)

1. `GET /api/health` — Health check
2. `POST /api/auth/register` — Create account
3. `POST /api/auth/login` — Authenticate user
4. `GET /api/user/me` — Current user profile
5. `GET /api/session/active` — Active focus session
6. `POST /api/session/start` — Start focus session
7. `POST /api/session/complete` — Complete session, apply rewards
8. `POST /api/session/fail` — Mark session as failed
9. `GET /api/forest/trees` — User's forest trees
10. `GET /api/shop/catalog` — Species catalogue
11. `POST /api/shop/buy` — Purchase species
12. `GET /api/stats/summary` — Summary statistics
13. `GET /api/ranked/leaderboard` — Leaderboard

## Success Metrics (Initial Release)

| Metric | Target | Measurement |
|---|---|---|
| Frontend test coverage | 23/23 Vitest pass | Chapter 5, Section 5.2 |
| Smoke test pass rate | 26/26 asserted checks | Chapter 5, Section 5.2 |
| Production build time | < 15s | Chapter 6, Section 6.1 |
| Main JS chunk size | < 400 kB | Chapter 6, Section 6.1 |
| Forest JS chunk size | < 500 kB | Chapter 6, Section 6.1 (currently 847 kB — optimization needed) |
| Database footprint | < 5 MB (incl. WAL/SHM) | Chapter 6, Section 6.2 (currently 4.32 MB) |
| Session reward accuracy | 100% policy compliance | Code review + test verification |

## Future Work Roadmap (Post-MVP)

1. **PostgreSQL migration** — Scale beyond local development
2. **Bundle optimization** — Split forest chunk, lazy-load 3D assets
3. **Accessibility audit** — WCAG AA compliance, keyboard navigation
4. **Browser performance testing** — Lighthouse scores, mobile optimization
5. **Expanded coach capabilities** — Provider-independent retrieval
6. **Social features** — Shared forests, collaborative focus sessions
7. **Mobile app** — React Native or Expo variant
8. **Integration marketplace** — Mailtrap, Plausible, third-party connectors

## Deployment Configuration

### Environment Variables (`.env`)

```env
# Server
PORT=3001
NODE_ENV=development
USE_POSTGRES=false

# Database
DB_NAME=timberloop

# Authentication
JWT_SECRET=change-this-in-production
BCRYPT_COST=12

# API
VITE_API_BASE_URL=http://localhost:3001

# Features
VITE_USE_POSTGRES=false
VITE_THEME=system
```

### Production Checklist

- [ ] TLS/HTTPS enabled
- [ ] Session cookies: `httpOnly: true, sameSite: 'lax', secure: true`
- [ ] Rate limiting configured (authLimiter: 20/10min, global: 100/15min)
- [ ] CSRF double-submit middleware on all mutating routes
- [ ] Backup procedures for SQLite database
- [ ] Environment variables validated (no secrets in source)
- [ ] Error boundaries in place for all API calls
- [ ] Feature flags for feature toggles (feature-flags.md)