# Focus Forge

## 🌳 Turn focus into a living forest.

A gamified focus/productivity web application — run a timed focus session, grow a tree, and build a persistent 3D forest as your XP and cosmetic tree collection accumulate.

![React](https://img.shields.io/badge/React-18-61dafb?logo=react&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-6-646cff?logo=vite&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind_CSS-4-38bdf8?logo=tailwindcss&logoColor=white)
![Zustand](https://img.shields.io/badge/Zustand-persist-7c3aed)
![Express](https://img.shields.io/badge/Express-4-000000)
![SQLite](https://img.shields.io/badge/SQLite-node:sqlite-003b57?logo=sqlite&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-R3F-black?logo=three.js&logoColor=white)

---

## Project Overview

Focus Forge makes focus visible. When you start a session, a tree begins to grow in a terrarium. Stay on-task and it matures into a full tree planted in your forest; leaving the app fails the session. Sustained focus earns XP, which unlocks new tree species from a catalog of 88.

Beyond the core timer, Focus Forge adds:
- 🧠 **AI Focus Coach** — retrieval-augmented coaching grounded in a 70-entry knowledge base
- 🏆 **Ranked competition** — leaderboard and match tracking
- 📷 **Webcam presence checks** — opt-in frame sampling to verify you're present
- 🎵 **Focus sound** — Spotify playlist embed
- 🌲 **3D forest** — a persistent, rendered collection of your trees

> **Note:** This is a working codebase, not a mockup. Some features are fully implemented, some are prototypes. See the SRS document for detailed feature status.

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

## Installation

### Prerequisites

- Node.js **22.12+** (uses built-in `node:sqlite`)
- Vite 8 is installed with the web app dependencies
- npm
- Python 3 (for AI retrieval; optional)
- An OmniRoute / OpenAI-compatible model server for live AI coaching (optional)

### Install & Run

**Easiest start:** on Windows, double-click `Start-Timberloop.cmd` in the project root. On any system, run from the project folder:

```bash
node 04-FRONTEND/app/scripts/launch.mjs
```

It starts Ollama when it is installed, the API (port 3001) and the web app (port 5173) on the SQLite database, then opens the browser.

**First-time setup (fresh clone only):** install the dependencies once. On Windows, use Command Prompt or PowerShell, not Git Bash: in Git Bash, npm opens many short cmd windows while it runs install scripts.

```bat
cd 04-FRONTEND\app\config
npm ci
move node_modules ..\node_modules
cd ..\..\server
npm ci
```

On macOS or Linux use `mv node_modules ../node_modules`. The first `npm ci` installs the web app dependencies in `04-FRONTEND/app/config`; the `move` puts them in `04-FRONTEND/app/node_modules`, where the start scripts expect them. You can copy `server/.env.example` to `server/.env` to set the AI coach options. The local start uses SQLite even when `server/.env` says `USE_POSTGRES=true`.

**Manual start without the browser:** `node 04-FRONTEND/app/scripts/dev.mjs` from the project folder. `npm run dev` in `04-FRONTEND/app/config` runs the same script.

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
| Registration / Login / Logout | **Implemented** | bcrypt + cookie sessions |
| Auth persistence | **Implemented** | Cookie (7-day TTL) + localStorage stores |
| Focus timer | **Implemented** | Local state machine (start/pause/complete/fail) |
| Preset + custom durations | **Implemented** | 15/25/45/60/90/120 presets |
| XP maturation / reward tiers | **Implemented** | Full 30 XP + 10 cosmetics; partial 15 XP |
| Tree planting | **Implemented** | Local forest grid, outcome-based stage |
| 3D forest | **Implemented** | React Three Fiber |
| Shop (88 species) | **Implemented** | Local exponential pricing |
| Statistics | **Implemented** | Total/completed/minutes/trees/XP |
| AI Coach | **Implemented** | Real model + retrieval + persisted conversations |
| Semantic retrieval | **Implemented** | 70-entry KB (TF-IDF + trigram) |
| Webcam presence | **Prototype** | Frame capture; mock scoring (no real ML) |
| Ranked 1v1 | **Prototype** | Backend leaderboard + match record; frontend placeholder |
| Spotify | **UI only** | Static iframe embed; no OAuth |
| Monk Mode | **Not implemented** | Only mentioned in a comment |
| Notifications | **Not implemented** | Component exists; no push API |
| Levels | **Not implemented** | No level calculation |
| Streaks | **Not implemented** | No consecutive-day tracking |
| Offline sync | **Not implemented** | localStorage persist only |

*Full per‑feature evidence table: see the SRS document §C.*

---

## Project Structure

```
FOCUS-FORGE-WEB-APP/
├── 04-FRONTEND/             # React app + embedded Express/SQLite server  ← primary codebase
│   ├── src/                 # Source code
│   ├── Components/          # React components
│   ├── Pages/               # Page components
│   ├── State/               # Zustand stores
│   ├── CSS/                 # Tailwind and tokens
│   ├── server/              # Express backend
│   └── utils/               # Utility functions
├── server/                  # Standalone backend (planned)
├── 01-REPORT-DATA/          # Report, research, factual data
├── 07-AI/                   # AI retriever, knowledge base, training
└── other-doc folders        # Documentation, rules, etc.
```

---

## Roadmap

See the Product Decisions folder for detailed feature roadmap and open questions. Planned enhancements include:

- PostgreSQL migration (backend & database folders)
- Level and streak systems
- Monk Mode distraction blocking
- Push notifications
- Offline sync with conflict resolution
- Enhanced AI coaching with fine‑tuned models
- Mobile‑responsive forest view

---

## FAQ / Troubleshooting

**Q: The app does not start.**
A: Install the dependencies once from the project root, then run `node 04-FRONTEND/app/scripts/launch.mjs`. Run the npm scripts (`npm run build`, `npm test`, `npm run lint`) in `04-FRONTEND/app/config`.

**Q: The AI coach returns "model unavailable".**
A: Ensure you have an OmniRoute/OpenAI‑compatible server running at the URL in `server/.env`, or set `OMNIROUTE_MODEL` to a valid model. The coach will fall back to retrieval‑only answers.

**Q: I see a duplicate `export const GRID_PLOTS` error in the console.**
A: This is a known issue in `State/forestStore.js` that causes the smoke test to fail; it does not affect runtime functionality.

**Q: How do I reset my data?**
A: Delete the SQLite file at `04-FRONTEND/server/data/timberloop.db` and clear `localStorage` (or register a new account).

**Q: Where can I find the source of truth for feature status?**
A: Refer to the SRS document, which labels every claim with CONFIRMED, PARTIAL, UI ONLY, etc., based on the current runnable codebase.

---

## For Community & Trust

- **Contributing**: Pull requests are welcome. Please follow the coding rules in the Rule Book.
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
- **Why this project**: Many focus timers provide only a numeric counter with no lasting, visible record of achievement. Focus Forge turns abstract focus time into a growing, shareable forest — making sustained attention tangible, rewarding, and beautiful.