# Setup Guide — FOCUS-FORGE-WEB-APP

*Last updated: 2026-09-10*

## Prerequisites

| Tool | Minimum version |
|------|-----------------|
| Node.js | 18.x LTS or higher |
| npm | 9.x or higher |
| Git | Any recent version |

## Installation

```bash
# 1. Clone the repository
git clone <repo-url>
cd FOCUS-FORGE-WEB-APP

# 2. Install dependencies
npm install

# 3. Start the development server
npm run dev
```

The app will open at **http://localhost:5173**.

## Project Entry Points

| File | Purpose |
|------|---------|
| `index.html` | HTML shell — React mounts into `#root` |
| `04-FRONTEND/main.jsx` | React 18 entry — renders `<App />` |
| `04-FRONTEND/App.jsx` | Router + structural chrome |
| `vite.config.js` | Vite config — `@` alias → `04-FRONTEND/` |
| `tailwind.config.js` | Design tokens + animation keyframes |

## Path Aliases

The `@` alias resolves to `04-FRONTEND/`:
```js
import SessionTimer from '@/Components/SessionTimer'
import { useSessionStore } from '@/State/sessionStore'
```

## Key npm Scripts

| Script | Description |
|--------|-------------|
| `npm run dev` | Start dev server with HMR |
| `npm run build` | Production build to `dist/` |
| `npm run preview` | Preview production build locally |
| `npm run lint` | ESLint check |
| `npm run format` | Prettier format |

## Before You Write Any Code

Read these two files:
1. [`14-RULE-BOOK/Coding-Rules/code-conventions.md`](../../14-RULE-BOOK/Coding-Rules/code-conventions.md) — non-negotiable HTML structure and naming rules
2. [`14-RULE-BOOK/Architecture-Rules/architecture-rules.md`](../../14-RULE-BOOK/Architecture-Rules/architecture-rules.md) — module boundaries and data flow

Check the open questions:
- [`02-PRODUCT/Product-Decisions/open-questions.md`](../../02-PRODUCT/Product-Decisions/open-questions.md) — don't build anything blocked by an open question without owner sign-off.

## Environment Variables

No `.env` file is required for the frontend MVP. When backend is added (Q8 resolved), document environment variables in `12-DEVOPS/Environment/`.

## Current MVP Pages

| Route | Page | Status |
|-------|------|--------|
| `/` | `HomePage.jsx` | ✅ Built |
| `/session` | `SessionPage.jsx` | ✅ Built |
| `/forest` | `ForestPage.jsx` | ✅ Built |
| `/ranked` | `RankedPage.jsx` | 🚫 Blocked by Q1 |
| `/login` | `AuthPage.jsx` | 🚫 Blocked by Q10 |

## Docker Commands

### Development
```bash
docker compose up -d
```

### Production
```bash
docker compose -f docker-compose.prod.yml up -d --build
```

## Database Management

```bash
npm run db:migrate    # Run migrations
npm run db:verify     # Verify schema
npm run db:status     # Check migration status
```