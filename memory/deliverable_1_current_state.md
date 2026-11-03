# Deliverable 1: Current-State Architecture Report

## Overview
The audited codebase is **Focus Forge** (historically Timberloop), a gamified focus/productivity web app with a React/Vite frontend and an Express/SQLite backend. The app implements core focus sessions, tree planting, XP/cosmetic rewards, a 3D forest, shop, ranked matches, AI coach, and webcam presence checks. However, many features are prototypes or frontend-only, and the architecture mixes client-authoritative state with nascent backend services.

## Frontend Architecture (04-FRONTEND/)
- **Framework**: React 18, Vite bundler, Tailwind CSS.
- **State Management**: Zustand with persist middleware (7 active stores: accounts, user, session, forest, shop, stats, chat).
- **Routing**: React Router v6.
- **3D Visualization**: React Three Fiber + Drei.
- **State Split**: 
  - Auth/UI state (Zustand) for session control, UI toggles.
  - Backend-synchronized data via API calls (auth, chat, webcam, ranked).
  - Local-only state for session timing, forest grid, shop purchases (not fully persisted to backend).
- **Key Files**: 
  - `App.jsx`: Root routing with login-first redirect.
  - `sessionStore.js`: Client-side focus timer (tick, pause, complete/fail) with reward calculation and forest/tree updates.
  - `forestStore.js`: Manages tree planting and grid positioning (has duplicate export bug).
  - `shopStore.js`: XP/cosmetic balances, item purchases.
  - `statsStore.py`: Session history and streaks (partial).
  - `userStore.js`, `accountsStore.js`: Auth persistence (client-side hashed passwords, not yet wired to backend).
  - `domain.js`: Constants and reward eligibility logic.
  - `rewardPipeline.js`: Post-session achievement evaluation.

## Backend Architecture (04-FRONTEND/server/)
- **Runtime**: Node.js v26+, Express.
- **Database**: SQLite via `node:sqlite` (WAL mode, FK ON).
- **Routes** (~19):
  - Auth: `/api/auth/register`, `/api/auth/login` (bcryptjs, HttpOnly cookie sessions, 7‑day TTL, basic rate‑limiting on login).
  - Sessions: `/api/session/start`, `/api/session/complete`, `/api/session/fail` (server‑side reward calculation, daily XP cap, anti‑cheat checks).
  - Forest: `/api/forest/trees` (list), `/api/forest/tree` (plant tree with outcome‑based stage).
  - Shop: `/api/shop/inventory`, `/api/shop/buy` (idempotent purchases, XP deduction).
  - Ranked: `/api/ranked/leaderboard`, `/api/ranked/match` (ELO rating, XP delta, cooldown/daily caps).
  - Chat: Conversation/message endpoints with retrieval‑augmented generation (local TF‑IDF retriever + optional OmniRoute/OpenAI compatible model).
  - Webcam: `/api/webcam/verify` (mock confidence scoring, 30 MB body limit).
  - Monk Mode: Config GET/PUT and enforcement stub (website‑blocking intent).
  - Audit/Integrity: `/api/audit/trail`, offline sync logs, integrity events.
  - Misc: Health, stats summary, species catalog.

## Database Schema (SQLite)
Tables: `users`, `accounts`, `sessions`, `focus_sessions`, `trees`, `shop_purchases`, `ranked_matches`, `chat_conversations`, `chat_messages`, plus security/audit tables (`auth_attempts`, `ratings`, `offline_sync_logs`, `monk_mode_configs`, `audit_events`, `integrity_events`). All child tables reference `users.id` with `ON DELETE CASCADE`.

## AI / Chatbot
- **Retriever**: Python TF‑IDF + trigram over `knowledge.json` (70 entries across 9 domains).
- **Generator**: Optional OmniRoute/OpenAI‑compatible API (falls back to retrieval‑only).
- **Flow**: User message → load conversation → retrieve top‑3 KB hits → build system prompt + context + history → call LLM → persist assistant message.
- **Knowledge Base**: `07-AI/knowledge.json` (coach_behavior, focus, habits, learning, motivation, procrastination, sleep, study_planning, wellbeing).

## Security Posture (Current)
- ✅ Password hashing: bcryptjs (10 rounds) on register/login.
- ✅ Parameterized queries via `db.prepare()`.
- ✅ HttpOnly session cookie (`ff_session`), SameSite=Lax, 7‑day TTL (Secure flag off in dev).
- ✅ CORS configurable, credentials enabled.
- ❌ Missing: CSRF protection (mitigated only by SameSite=Lax), security headers (CSP, HSTS, X‑Frame‑Options), rate limiting on auth endpoints, input validation library, secure cookie flag in production, dependency scanning, secrets management beyond `.env`.
- ⚠️ Webcam frame size limit (30 MB) but no malware scanning for uploads (planned for learning resources).

## Responsiveness
- Frontend uses Tailwind CSS with responsive prefixes; layout adapts to mobile/tablet/desktop.
- However, some components (e.g., 3D forest) may be heavy on low‑end devices; no explicit performance budgets.
- No native mobile apps; responsive web is the only client.

## Gaps & Misalignments with TIMBERLOOP Spec
1. **XP System**: Focus Forge uses XP (experience points) and cosmetic currency; TIMBERLOOP forbids XP, uses **Points** (focus minutes / 10) and separates cosmetic currency from progression.
2. **Client‑Authoritative State**: Session timing, reward calculation, and forest planting initially happen in frontend (`sessionStore.js`); backend only validates and persists after the fact. TIMBERLOOP requires server‑authoritative session outcome and Points.
3. **Event Architecture**: Backend emits some events (audit, integrity) but lacks a centralized domain/event bus; frontend stores update optimistically.
4. **Goals/Roadmap**: Not present in current codebase.
5. **Forest System**: Current forest uses a fixed 6×6 grid and simple life‑stage mapping; TIMBERLOOP envisions a data‑driven tree species system with unlock curves and visual growth stages.
6. **Ranked**: Current ranked is a simple 1v1 ELO match with XP rewards; TIMBERLOOP wants a simple leaderboard based on successful/unsuccessful sessions (no XP, no disguised XP).
7. **AI Coach**: Current AI coach is retrieval‑augmented generation; TIMBERLOOP expects AI for goal clarification, roadmap generation, session recommendations, etc., without silently modifying user data.
8. **Monk Mode**: Only stub endpoints exist; no actual distraction‑blocking implementation.
9. **Offline Sync**: Only idempotency‑keyed logging; no actual replay or conflict resolution.
10. **Achievements & Streaks**: Partially implemented in frontend (`rewardPipeline.js`) but not persisted backend; TIMBERLOOP expects server‑side achievement unlock (+5 Points) and streak mechanics.
11. **Points/Rewards**: Need to replace XP with Points (focus minutes / 10) and define achievement bonuses (+5 Points). Cosmetic currency (formerly XP) should be separate and only usable in shop.
12. **Session State Machine**: Current lifecycle: IDLE → RUNNING → (PAUSED) → COMPLETED/FAILED. Needs explicit CREATED, READY states and server‑side enforcement of policies (e.g., Monk Mode violations).
13. **Security**: Must enforce server‑side validation of all inputs, prevent client from submitting arbitrary Points, use mature auth library (e.g., `passport` or `bcrypt` with session upgrades), add CSRF tokens, security headers, rate limiting, and prepare for production TLS/HSTS.

## Recommendation
Proceed with a phased migration: keep working components (UI, 3D forest, shop UI) while replacing state management with a server‑authoritative core. Introduce a domain/event service layer, rewrite session logic to be backend‑driven, and align reward/progression rules with TIMBERLOOP specification.