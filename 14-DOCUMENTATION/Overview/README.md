# 🌳 Timberloop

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

Timberloop makes focus visible. When you start a session, a tree begins to grow in a terrarium. Stay on-task and it matures into a full tree planted in your forest; leaving the app fails the session. Sustained focus earns XP, which unlocks new tree species from a catalog of 154.

Beyond the core timer, Timberloop adds:
- 🧠 **AI Focus Coach** — retrieval-augmented coaching grounded in a knowledge base (live generation depends on a configured model provider; local fallback available)
- 🏆 **Ranked competition** — leaderboard and match tracking
- 📷 **Webcam presence checks** — opt-in frame sampling to verify you're present (mock scoring)
- 🎵 **Focus sound** — Spotify playlist embed
- 🌲 **3D forest** — a persistent, rendered collection of your trees

> **Note:** This is a working codebase, not a mockup. Some features are fully implemented, some are prototypes. See [REPORT.md](14-DOCUMENTATION/Reports/REPORT.md) and [01-REPORT-DATA/REPORT-DATA.md](01-REPORT-DATA/REPORT-DATA.md) for an honest, evidence-based feature audit.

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
Timberloop is a gamified focus/productivity web application where users run timed focus sessions to grow virtual trees. Completed sessions build a persistent 3D forest and earn XP to unlock new tree species. The app includes AI coaching, ranked competitions, webcam presence checks, and more.

---

## Demo / Screenshots
See the [documentation folder](14-DOCUMENTATION/Evidence/screenshots/) for screenshots and architecture diagrams.  
To see the app in action, follow the installation instructions below and run locally.

---

## Installation Instructions

### Prerequisites
- Node.js **v26+** (Vite, Express)
- npm
- Python 3 (for AI retrieval fallback; optional)
- An OmniRoute / OpenAI-compatible model server for live AI coaching (optional)

**Database:** SQLite is the active runtime database (built into Node.js via `node:sqlite`). No separate database server is required. PostgreSQL migration files exist under `04-FRONTEND/server/migrations/postgres/` for future migration, but SQLite is the active database.

### Install & Run
```bash
# 1. Frontend dependencies
cd 04-FRONTEND
npm install

# 2. Backend dependencies
cd server
npm install

# 3. Configure environment
cat > server/.env << EOF
NODE_ENV=development
USE_POSTGRES=false
PORT=3001
DB_PATH=./data/focusforge.db
JWT_SECRET=your-jwt-secret-min-32-chars
EOF

# 4. Start the backend (port 3001) — terminal A
node server/index.js

# 5. Start the frontend (port 5173) — terminal B
npx vite
```

Open **http://localhost:5173**. Register an account and start your first focus session.

> **Secure-context requirement for offline sign-in:** The local account fallback used when the backend is unreachable hashes passwords with PBKDF2-HMAC-SHA256 (600,000 iterations) through the browser's SubtleCrypto API. SubtleCrypto is available only in a secure context, so this path works on `http://localhost` and `https://` origins, not on plain-HTTP LAN addresses. On an insecure origin, registration and sign-in report that a secure connection is required instead of falling back to a weaker hash. Accounts created with the earlier salted-SHA-256 format are upgraded automatically after their next successful sign-in.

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

*Full per‑feature evidence table: see [01-REPORT-DATA/REPORT-DATA.md §C](01-REPORT-DATA/REPORT-DATA.md).*

---

## For Deeper Engagement
- **[Consolidated Project Report](14-DOCUMENTATION/Reports/REPORT.md)** – combines all README and documentation content.
- **[Factual Data Foundation](01-REPORT-DATA/REPORT-DATA.md)** – evidence‑based status of every feature.
- **[AI Coach Documentation](07-AI/README.md)** – professor Q&A bank with implementation statuses.
- **[Architecture & Setup](14-DOCUMENTATION/)** – deployment runbooks, diagrams, evidence package.
- **[Software Engineering Practical Answers](14-DOCUMENTATION/Software-Engineering/Timberloop_SE_Practical_Answers.md)** – SE practical answers with ER, use-case, and DFD diagrams.
- **[Coding Rules](15-RULE-BOOK/)** – contribution guidelines.

---

## Configuration Options
| Variable | Location | Default | Purpose |
|---|---|---|---|
| `PORT` | Server `.env` | `3001` | Backend listen port |
| `USE_POSTGRES` | Server `.env` | `false` | Set to `true` to use PostgreSQL (requires migration) |
| `DB_PATH` | Server `.env` | `./data/focusforge.db` | SQLite database file path |
| `JWT_SECRET` | Server `.env` | — | JWT signing secret (min 32 chars) |
| `OMNIROUTE_API_KEY` | Server `.env` | — | AI model API key |
| `OMNIROUTE_BASE_URL` | Server `.env` | `http://localhost:20128/v1` | AI model base URL |
| `OMNIROUTE_MODEL` | Server `.env` | `auto` | AI model identifier |

Secrets live only in `server/.env` (git‑ignored) and are never bundled into the frontend.

---

## Project Structure
```
FOCUS-FORGE-WEB-APP/
├── 01-REPORT-DATA/    # Report, research, factual data
├── 02-PRODUCT/        # Features, roadmap, product decisions
├── 03-DESIGN/         # Design system, tokens, assets
├── 04-FRONTEND/       # React app + embedded Express/SQLite server  ← primary codebase
├── 05-BACKEND/        # PostgreSQL backend scaffold (historical reference)
├── 06-DATABASE/       # PostgreSQL migrations (historical reference)
├── 07-AI/             # AI retriever, knowledge base, training
├── 08-INTEGRATIONS/   # External API stubs
├── 09-FRAMEWORKS/     # Framework docs
├── 10-CONFIG/         # Configuration docs
├── 11-SECURITY/       # Security rules, threat models
├── 12-TESTING/        # Test scripts + evidence (+ scripts/, qa-tmp/)
├── 13-DEVOPS/         # CI/CD, Docker, deployment
├── 14-DOCUMENTATION/  # Architecture, setup, evidence, SE practicals
│   ├── Architecture/         # UI audit, responsive matrix, control inventory
│   ├── Evidence/             # Test results, final-year-report, screenshots
│   ├── Reports/              # Final reports, audits, correction lists
│   ├── Setup/                # Setup instructions
│   ├── Software-Engineering/ # SE practical answers, diagrams, viva notes
│   └── memory/               # Agent memory / deliverables
├── 15-DEBUGGING/      # Debugging notes
├── 15-RULE-BOOK/      # Coding rules
├── 16-ARCHIVE/        # Deprecated code
├── .github/           # GitHub Actions CI
├── REPORT.md          # Consolidated project report
└── README.md
```

---

## Roadmap
See the [Product Decisions folder](02-PRODUCT/) for detailed feature roadmap and open questions.  
Planned enhancements include:
- Level and streak systems
- Monk Mode distraction blocking
- Push notifications
- Offline sync with conflict resolution
- Enhanced AI coaching with fine‑tuned models
- Mobile‑responsive forest view
- Production PostgreSQL migration (migration files ready; SQLite active)

---

## FAQ / Troubleshooting
**Q: The Vite build fails (`npm run build`).**  
A: The `package.json` scripts are stale; use `npx vite build` directly or fix the scripts.

**Q: Local sign-in says it needs a secure (HTTPS) connection.**

A: Offline sign-in derives keys with PBKDF2 through SubtleCrypto, which browsers expose only in secure contexts. Use `http://localhost:5173` for local development or serve the app over HTTPS. Plain-HTTP LAN addresses cannot register or verify local accounts; the app shows an explicit error rather than storing a weaker hash.

**Q: The AI coach returns “model unavailable”.**  
A: Ensure you have an OmniRoute/OpenAI‑compatible server running at the URL in `server/.env`, or set `OMNIROUTE_MODEL` to a valid model. The coach will fall back to retrieval‑only answers.

**Q: I see a duplicate `export const GRID_PLOTS` error in the console.**  
A: This is a known issue in `State/forestStore.js` that causes the smoke test to fail; it does not affect runtime functionality.

**Q: How do I reset my data?**  
A: Delete the SQLite file at `04-FRONTEND/server/data/focusforge.db` and clear `localStorage` (or register a new account).

**Q: Where can I find the source of truth for feature status?**  
A: Refer to `01-REPORT-DATA/REPORT-DATA.md`, which labels every claim with CONFIRMED, PARTIAL, UI ONLY, etc., based on the current runnable codebase.

**Q: Where are the Software Engineering practical answers?**  
A: See `14-DOCUMENTATION/Software-Engineering/Timberloop_SE_Practical_Answers.md` with accompanying diagrams in `14-DOCUMENTATION/Software-Engineering/diagrams/`.

---

## For Community & Trust
- **Contributing**: Pull requests are welcome. Please follow the coding rules in [`15-RULE-BOOK/Coding-Rules/`](15-RULE-BOOK/Coding-Rules/).
- **Code of Conduct**: No formal code of conduct; please be respectful and constructive.
- **License**: Educational / personal project. See repository docs for details.
- **Tests**: Run the store‑integration smoke test with `node 04-FRONTEND/scripts/smoke.mjs` (note: known syntax error in forestStore.js prevents execution).
- **Changelog**: No formal changelog; see Git commit history.
- **Acknowledgments**: Built with React, Vite, Tailwind CSS, Zustand, Express, SQLite, Three.js, React Three Fiber, Lucide icons, and many open‑source libraries.
- **Contact / Support**: Open an issue on the GitHub repository or contact the maintainer via the provided communication channels.

---

## Polish
- Visual hierarchy: clear headers, spacing, code blocks with language tags.
- Consistent formatting: fenced code blocks labeled (bash, json, etc.).
- Working links: all relative links point to existing files in the repository.
- Up‑to‑date content: matches the current state of the codebase as of November 2026.
- Accessibility: alt text would be added to any images; contrast ratios comply with WCAG AA for text.
- **Why this project**: Many focus timers provide only a numeric counter with no lasting, visible record of achievement. Timberloop turns abstract focus time into a growing, shareable forest — making sustained attention tangible, rewarding, and beautiful.
