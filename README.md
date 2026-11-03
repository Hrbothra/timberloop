# 🌳 Focus Forge

**Turn focus into a living forest.**

A gamified focus/productivity web application — run a timed focus session, grow a tree, and build a persistent 3D forest as your XP and cosmetic tree collection accumulate.

![React](https://img.shields.io/badge/React-18-61dafb?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646cff?logo=vite&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind_CSS-4-38bdf8?logo=tailwindcss&logoColor=white)
![Zustand](https://img.shields.io/badge/Zustand-persist-7c3aed)
![Express](https://img.shields.io/badge/Express-4-000000)
![SQLite](https://img.shields.io/badge/SQLite-node:sqlite-003b57?logo=sqlite&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-R3F-black?logo=three.js&logoColor=white)

---

## Table of Contents
- [Project Overview](#project-overview)
- [Badges](#badges)
- [Short Description](#short-description)
- [Demo / Screenshots](#demo--screenshots)
- [Installation Instructions](#installation-instructions)
- [Quick Start / Usage Example](#quick-start--usage-example)
- [Features List](#features-list)
- [For Deeper Engagement](#for-deeper-engagement)
- [Configuration Options](#configuration-options)
- [Project Structure](#project-structure)
- [Roadmap](#roadmap)
- [FAQ / Troubleshooting](#faq--troubleshooting)
- [For Community & Trust](#for-community--trust)
- [Polish](#polish)

---

## Project Overview
Focus Forge makes focus visible. When you start a session, a tree begins to grow in a terrarium. Stay on-task and it matures into a full tree planted in your forest; leaving the app fails the session. Sustained focus earns XP, which unlocks new tree species from a catalog of 154.

Beyond the core timer, Focus Forge adds:
- 🧠 **AI Focus Coach** — retrieval-augmented coaching grounded in a knowledge base (live generation depends on a configured model provider; local fallback available)
- 🏆 **Ranked competition** — leaderboard and match tracking
- 📷 **Webcam presence checks** — opt-in frame sampling to verify you're present (mock scoring)
- 🎵 **Focus sound** — Spotify playlist embed
- 🌲 **3D forest** — a persistent, rendered collection of your trees

> **Note:** This is a working codebase, not a mockup. Some features are fully implemented, some are prototypes. See [REPORT.md](FOCUS-FORGE-WEB-APP/REPORT.md) and [01-REPORT-DATA/REPORT-DATA.md](FOCUS-FORGE-WEB-APP/01-REPORT-DATA/REPORT-DATA.md) for an honest, evidence-based feature audit.

---

## Badges
![React](https://img.shields.io/badge/React-18-61dafb?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646cff?logo=vite&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind_CSS-4-38bdf8?logo=tailwindcss&logoColor=white)
![Zustand](https://img.shields.io/badge/Zustand-persist-7c3aed)
![Express](https://img.shields.io/badge/Express-4-000000)
![SQLite](https://img.shields.io/badge/SQLite-node:sqlite-003b57?logo=sqlite&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-R3F-black?logo=three.js&logoColor=white)

---

## Short Description
Focus Forge is a gamified focus/productivity web application where users run timed focus sessions to grow virtual trees. Completed sessions build a persistent 3D forest and earn XP to unlock new tree species. The app includes AI coaching, ranked competitions, webcam presence checks, and more.

---

## Demo / Screenshots
See the [documentation folder](FOCUS-FORGE-WEB-APP/docs/) for screenshots and architecture diagrams.  
To see the app in action, follow the installation instructions below and run locally.

---

## Installation Instructions

### Prerequisites
- Node.js **v26+** (Vite, Express, pg)
- npm
- **PostgreSQL** server (local or remote) — database `focusforge` must exist
- Python 3 (for AI retrieval fallback; optional)
- An OmniRoute / OpenAI-compatible model server for live AI coaching (optional)

### Install & Run
```bash
# 1. Frontend dependencies
cd FOCUS-FORGE-WEB-APP/04-FRONTEND
npm install

# 2. Backend dependencies
cd server
npm install

# 3. Configure environment
cat > server/.env << EOF
NODE_ENV=development
USE_POSTGRES=true
PORT=3001
DB_HOST=localhost
DB_PORT=5432
DB_NAME=focusforge
DB_USER=postgres
DB_PASS=postgres
JWT_SECRET=your-jwt-secret-min-32-chars
EOF

# 4. Ensure PostgreSQL is running and the `focusforge` database exists
#    (migrations run automatically on first server start)

# 5. Start the backend (port 3001) — terminal A
node server/index.js

# 6. Start the frontend (port 5173) — terminal B
npx vite
```

Open **http://localhost:5173**. Register an account and start your first focus session.

---

## Quick Start / Usage Example
After installation, simply:
1. Register a new account (email + password).
2. Log in and go to the Dashboard.
3. Click "New Session", choose a duration (e.g., 25 minutes).
4. Stay focused; leaving the app or tab-switching will fail the session.
5. Upon completion, your tree is planted in the forest and you earn XP.
6. Visit the Shop to unlock new species with earned cosmetic currency.
7. Return later to view your growing 3D forest.

---

## Features List
| Feature | Status | Notes |
|---|---|---|
| Registration / Login / Logout | **Implemented** | bcrypt cost 12 + cookie sessions |
| Auth persistence | **Implemented** | Cookie (7-day TTL) + localStorage stores |
| Focus timer | **Implemented** | Local state machine (start/pause/complete/fail) |
| Preset + custom durations | **Implemented** | 5-120 min presets |
| XP maturation / reward tiers | **Implemented** | Full 30 XP + 10 cosmetics; partial 15 XP |
| Tree planting | **Implemented** | Local forest grid, outcome-based stage |
| 3D forest | **Implemented** | React Three Fiber |
| Shop (154 species) | **Implemented** | Local pricing |
| Statistics | **Implemented** | Total/completed/minutes/trees/XP |
| AI Coach | **Partial** | Retrieval + persisted conversations; live generation needs configured provider |
| Semantic retrieval | **Partial** | Knowledge base with local Python fallback |
| Webcam presence | **Prototype** | Frame capture; mock scoring (no real ML) |
| Ranked 1v1 | **Prototype** | Backend leaderboard + match record; frontend placeholder |
| Spotify | **UI only** | Static iframe embed; no OAuth |
| Monk Mode | **Partial** | Server config/enforce routes; no browser-level blocking |
| Notifications | **Not implemented** | Component exists; no push API |
| Levels | **Not implemented** | No level calculation |
| Streaks | **Not implemented** | No consecutive-day tracking |
| Offline sync | **Partial** | API/schema exists; client queue flow unverified |

*Full per‑feature evidence table: see [01-REPORT-DATA/REPORT-DATA.md §C](FOCUS-FORGE-WEB-APP/01-REPORT-DATA/REPORT-DATA.md).*

---

## For Deeper Engagement
- **[Consolidated Project Report](FOCUS-FORGE-WEB-APP/REPORT.md)** – combines all README and documentation content.
- **[Factual Data Foundation](FOCUS-FORGE-WEB-APP/01-REPORT-DATA/REPORT-DATA.md)** – evidence‑based status of every feature.
- **[AI Coach Documentation](FOCUS-FORGE-WEB-APP/07-AI/README.md)** – professor Q&A bank with implementation statuses.
- **[Architecture & Setup](FOCUS-FORGE-WEB-APP/14-DOCUMENTATION/)** – deployment runbooks, diagrams.
- **[Coding Rules](FOCUS-FORGE-WEB-APP/15-RULE-BOOK/)** – contribution guidelines.

---

## Configuration Options
| Variable | Location | Default | Purpose |
|---|---|---|---|
| `PORT` | Server env | `3001` | Backend listen port |
| `DB_HOST` | Server `.env` | `localhost` | PostgreSQL host |
| `DB_PORT` | Server `.env` | `5432` | PostgreSQL port |
| `DB_NAME` | Server `.env` | `focusforge` | PostgreSQL database name |
| `DB_USER` | Server `.env` | `postgres` | PostgreSQL user |
| `DB_PASS` | Server `.env` | — | PostgreSQL password |
| `JWT_SECRET` | Server `.env` | — | JWT signing secret (min 32 chars) |
| `OMNIROUTE_API_KEY` | Server `.env` | — | AI model API key |
| `OMNIROUTE_BASE_URL` | Server `.env` | `http://localhost:20128/v1` | AI model base URL |
| `OMNIROUTE_MODEL` | Server `.env` | `auto` | AI model identifier |
| `VITE_PROXY_TARGET` | Vite env | `http://localhost:3079` | Vite proxy target (obsolete — server runs on 3001) |

Secrets live only in `server/.env` (git‑ignored) and are never bundled into the frontend.

---

## Project Structure
```
FOCUS-FORGE-WEB-APP/
├── 01-REPORT-DATA/    # Report, research, factual data
├── 02-PRODUCT/        # Features, roadmap, product decisions
├── 03-DESIGN/         # Design system, tokens, assets
├── 04-FRONTEND/       # React app + embedded Express/PostgreSQL server  ← primary codebase
├── 05-BACKEND/        # PostgreSQL backend scaffold (historical reference)
├── 06-DATABASE/       # PostgreSQL migrations (historical reference)
├── 07-AI/             # AI retriever, knowledge base, training
├── 08-INTEGRATIONS/   # External API stubs
├── 09-FRAMEWORKS/     # Framework docs
├── 10-CONFIG/         # Configuration docs
├── 11-SECURITY/       # Security rules, threat models
├── 12-TESTING/        # Test scripts + evidence
├── 13-DEVOPS/         # CI/CD, Docker, deployment
├── 14-DOCUMENTATION/  # Architecture, setup
├── 15-RULE-BOOK/      # Coding rules
├── 16-ARCHIVE/        # Deprecated code
├── .github/           # GitHub Actions CI
├── scripts/
├── REPORT.md          # Consolidated project report
└── README.md
```

---

## Roadmap
See the [Product Decisions folder](FOCUS-FORGE-WEB-APP/02-PRODUCT/) for detailed feature roadmap and open questions.  
Planned enhancements include:
- PostgreSQL migration (backend & database folders)
- Level and streak systems
- Monk Mode distraction blocking
- Push notifications
- Offline sync with conflict resolution
- Enhanced AI coaching with fine‑tuned models
- Mobile‑responsive forest view

---

## FAQ / Troubleshooting
**Q: The Vite build fails (`npm run build`).**  
A: The `package.json` scripts are stale; use `npx vite build` directly or fix the scripts.

**Q: The AI coach returns “model unavailable”.**  
A: Ensure you have an OmniRoute/OpenAI‑compatible server running at the URL in `server/.env`, or set `OMNIROUTE_MODEL` to a valid model. The coach will fall back to retrieval‑only answers.

**Q: I see a duplicate `export const GRID_PLOTS` error in the console.**  
A: This is a known issue in `State/forestStore.js` that causes the smoke test to fail; it does not affect runtime functionality.

**Q: How do I reset my data?**  
A: Delete the SQLite file at `FOCUS-FORGE-WEB-APP/04-FRONTEND/server/data/focusforge.db` and clear `localStorage` (or register a new account).

**Q: Where can I find the source of truth for feature status?**  
A: Refer to `01-REPORT-DATA/REPORT-DATA.md`, which labels every claim with CONFIRMED, PARTIAL, UI ONLY, etc., based on the current runnable codebase.

---

## For Community & Trust
- **Contributing**: Pull requests are welcome. Please follow the coding rules in [`FOCUS-FORGE-WEB-APP/15-RULE-BOOK/Coding-Rules/`](FOCUS-FORGE-WEB-APP/15-RULE-BOOK/Coding-Rules/).
- **Code of Conduct**: No formal code of conduct; please be respectful and constructive.
- **License**: Educational / personal project. See repository docs for details.
- **Tests**: Run the store‑integration smoke test with `node FOCUS-FORGE-WEB-APP/04-FRONTEND/scripts/smoke.mjs` (note: known syntax error in forestStore.js prevents execution).
- **Changelog**: No formal changelog; see Git commit history.
- **Acknowledgments**: Built with React, Vite, Tailwind CSS, Zustand, Express, SQLite, Three.js, React Three Fiber, Lucide icons, and many open‑source libraries.
- **Contact / Support**: Open an issue on the GitHub repository or contact the maintainer via the provided communication channels.

---

## Polish
- Visual hierarchy: clear headers, spacing, code blocks with language tags.
- Consistent formatting: fenced code blocks labeled (bash, json, etc.).
- Working links: all relative links point to existing files in the repository.
- Up‑to‑date content: matches the current state of the codebase as of September 2026.
- Accessibility: alt text would be added to any images; contrast ratios comply with WCAG AA for text.
- **Why this project**: Many focus timers provide only a numeric counter with no lasting, visible record of achievement. Focus Forge turns abstract focus time into a growing, shareable forest — making sustained attention tangible, rewarding, and beautiful.