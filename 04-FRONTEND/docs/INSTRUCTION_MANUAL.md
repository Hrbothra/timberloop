# Focus Forge Instruction Manual

## Getting Started with Focus Forge

### Prerequisites

1. **Node.js 22.12 or newer** - Required for Vite 8 and the built-in `node:sqlite` support
2. **npm** - Node package manager (bundled with Node.js)
3. **Text Editor** - VS Code or similar for code inspection (optional)

### Installation

#### Step 1: Clone the Repository

```bash
git clone <repository-url>
cd FOCUS-FORGE-WEB-APP
```

#### Step 2: Start the App (easiest)

On Windows, double-click `Start-Timberloop.cmd` in the project root. On any system, run from the project folder:

```bash
node 04-FRONTEND/app/scripts/launch.mjs
```

The launcher starts Ollama when it is installed, the API (port 3001) and the web app (port 5173) on the SQLite database, then opens the browser. If it reports that dependencies are missing, do Step 3 once.

#### Step 3: Install Dependencies (fresh clone only)

On Windows, use Command Prompt or PowerShell, not Git Bash: in Git Bash, npm opens many short cmd windows while it runs install scripts.

```bat
cd 04-FRONTEND\app\config
npm ci
move node_modules ..\node_modules
cd ..\..\server
npm ci
```

On macOS or Linux use `mv node_modules ../node_modules`. The first `npm ci` installs the web app dependencies in `04-FRONTEND/app/config`; the `move` puts them in `04-FRONTEND/app/node_modules`, where the start scripts expect them. The second `npm ci` installs Express and the backend dependencies.

#### Step 4: Configure Environment Variables (optional)

Copy `04-FRONTEND/server/.env.example` to `04-FRONTEND/server/.env` to change the settings. The local start uses SQLite even when `server/.env` says `USE_POSTGRES=true`; set `TIMBERLOOP_USE_POSTGRES=true` only to use PostgreSQL.

> **Note:** The AI coach features require an OmniRoute or OpenAI-compatible model server. Without configuration, the coach falls back to the coach replies built into the app.

#### Step 5: Manual Start Without the Browser

```bash
node 04-FRONTEND/app/scripts/dev.mjs
```

This starts the API on `http://localhost:3001` (SQLite) and the web app on `http://localhost:5173`. Press `Ctrl+C` to stop both. The npm script `npm run dev` in `04-FRONTEND/app/config` runs the same script.

---

### Quick Start Workflow

1. **Register an Account**
   - Click "Register" on the auth page
   - Enter email and password
   - Accept terms and complete registration

2. **Log In**
   - Use your registered credentials
   - Session cookie will be set (7-day TTL)

3. **Start Your First Focus Session**
   - Go to the Dashboard or Session page
   - Choose a duration (preset: 15, 25, 45, 60, 90, 120 minutes or custom)
   - Click "Start Focus"

4. **Stay Focused**
   - The timer will count down visibly
   - Avoid switching tabs or app-switching (will fail the session)
   - The tree begins growing in the Terrarium component

5. **Complete the Session**
   - Upon completion, your tree is planted in the forest
   - You earn XP based on session duration
   - Visit the Shop to unlock new species with earned cosmetics

6. **View Your Forest**
   - Navigate to the Forest page
   - Watch your trees grow over time
   - Collect and customize your tree species

---

### Configuration Options

#### Environment Variables

| Variable | Location | Default | Description |
|---|---|---|---|
| `PORT` | `server/.env` | `3001` | Backend listen port |
| `USE_POSTGRES` | `server/.env` | `false` | Set to `true` to use PostgreSQL (the local launchers force `false`) |
| `FF_DB_PATH` | `server/.env` | `04-FRONTEND/server/data/timberloop.db` | SQLite database path |
| `FF_CORS` | `server/.env` | `http://localhost:5173,http://127.0.0.1:5173` in development | Allowed CORS origins |
| `OMNIROUTE_API_KEY` | `server/.env` | - | AI model API key |
| `OMNIROUTE_BASE_URL` | `server/.env` | `http://localhost:20128/v1` | AI model base URL |
| `OMNIROUTE_MODEL` | `server/.env` | `auto` | AI model identifier |
| `VITE_PROXY_TARGET` | `04-FRONTEND/app/env/.env` | `http://127.0.0.1:3001` | Vite `/api` proxy target |

#### Development Commands

Run npm commands from `04-FRONTEND/app/config`. Start commands run from the project root.

```bash
# Start API (3001) and web app (5173)
node 04-FRONTEND/app/scripts/dev.mjs

# Same, and open the browser
node 04-FRONTEND/app/scripts/launch.mjs

# Build, test and lint (run from 04-FRONTEND/app/config)
cd 04-FRONTEND/app/config
npm run build
npm test
npm run lint
```

---

### User Guide

#### Focus Sessions

1. **Starting a Session**
   - Navigate to the Session page
   - Select duration using presets or custom input
   - Click "Start Focus"

2. **During the Session**
   - Timer counts down visibly
   - Tree grows in the Terrarium component
   - Avoid switching tabs or windows
   - Session status shows: running, paused, or failed

3. **Completing a Session**
   - Timer reaches zero automatically
   - Session marked as "completed"
   - Tree planted in your forest
   - XP awarded based on duration

4. **Pausing a Session**
   - Click "Pause" to temporarily stop
   - Timer halts, tree growth stops
   - Click "Resume" to continue

#### Forest Management

- **View Your Forest**: Navigate to the Forest page
- **Tree Growth**: Trees progress through 7 growth stages
- **Species Collection**: Unlock new tree species from the Shop
- **Cosmetics**: Customize tree appearance (pots, colors, accessories)
- **Forest Grid**: Persistent layout of all planted trees

#### Shop & Customization

1. **Earn XP** by completing focus sessions
2. **Visit the Shop** to view available species
3. **Purchase Species** using earned XP/cosmetics
4. **Unlock Cosmetics** for existing trees
5. **View Species Details** including pricing and characteristics

#### Settings & Preferences

- **Theme Toggle**: Switch between Light, Dark, and System mode
- **Accent Colors**: Choose from 7 preset colors (Forest, Sky, Amethyst, Rose, Amber, Teal, Slate)
- **Session Settings**: Configure default durations and preferences
- **Account Management**: View and edit profile information

---

### Troubleshooting

#### Common Issues

1. **The App Does Not Start**
   - **Cause**: Dependencies are missing, or the start command ran in the wrong folder
   - **Solution**: Do the install step once from the project root, then run `node 04-FRONTEND/app/scripts/launch.mjs`. For build, test and lint, run the npm command in `04-FRONTEND/app/config`.

2. **AI Coach Returns "Model Unavailable"**
   - **Cause**: No model server configured
   - **Solution**: Set up OmniRoute/API key in `server/.env` or rely on retrieval-only mode

3. **"Duplicate export const GRID_PLATS" Error**
   - **Cause**: Known issue in `State/forestStore.js`
   - **Solution**: Does not affect runtime functionality; ignore console warning

4. **Session Fails Without Tab Switching**
   - **Cause**: Browser security features or network latency
   - **Solution**: Ensure stable connection, try again

5. **Data Reset Needed**
   - **Solution**: Delete SQLite file at `04-FRONTEND/server/data/timberloop.db` and clear `localStorage` (or register new account)

#### Error Messages & Solutions

| Error Message | Likely Cause | Solution |
|---|---|---|
| `403 Forbidden - CSRF validation failed` | Missing or mismatched CSRF token | Include X-CSRF-Token header in POST/PUT/PATCH/DELETE requests |
| `429 Rate Limited` | Too many requests in short time | Wait for rate limit window to reset (60s typically) |
| `500 Internal Server Error` | Database or server issue | Check console for details; restart servers if needed |
| `Cannot read properties of undefined` | Missing data or state | Refresh page; if persistent, report the issue |

---

### Best Practices

1. **Regular Focus Practice**
   - Consistent daily sessions yield better results
   - Use preset durations for common focus periods (25min, 45min, 90min)

2. **Forest Growth**
   - Longer sessions grow more mature trees
   - Rare species require longer or more frequent sessions
   - Check the Shop regularly for new unlocks

3. **Theme Usage**
   - Dark mode reduces eye strain in low-light conditions
   - System mode follows your OS preferences automatically
   - Accent colors personalize your experience

4. **Security**
   - Keep your session cookie secure (don't share)
   - Log out on shared or public computers
   - Report any suspicious account activity

5. **Performance**
   - Application designed to run on modest hardware
   - 3D forest complexity adapts to device capabilities
   - Close unnecessary tabs for optimal performance

---

### Data Reset Procedure (Last Resort)

If the application behaves unexpectedly:

1. Close all browser tabs/windows
2. Clear browsing data (cache, cookies, localStorage)
3. Restart your computer if issues persist
4. Revisit the application and log in again
5. If problems continue, contact support with detailed information

---

### FAQ Quick Answers

**Q: How do I reset my progress?**
A: Delete the SQLite file at `04-FRONTEND/server/data/timberloop.db` and clear `localStorage` (or register a new account).

**Q: The AI coach isn't working. What can I do?**
A: The coach falls back to retrieval-only answers if no model server is configured. Check your `server/.env` configuration or use the retrieval-only mode.

**Q: How do I unlock new tree species?**
A: Earn XP by completing focus sessions, then visit the Shop to purchase species with your accumulated XP/cosmetics.

**Q: Can I use Focus Forge on mobile?**
A: Yes, the application is responsive and works on tablet and mobile devices, though some features may have limited functionality on smaller screens.

**Q: My forest disappeared. What happened?**
A: This usually happens after clearing browser data or if the SQLite database was deleted. Try restoring from backups or registering a new account.

**Q: Is my focus data private?**
A: Session data is stored locally in your browser's localStorage and in the SQLite database on the server. Review the privacy policy for detailed information about data handling.

---

### Reporting Bugs

When reporting bugs, please include:

1. **Browser and Version** (Chrome, Firefox, Safari, Edge)
2. **Operating System** (Windows, macOS, Linux, mobile OS)
3. **Steps to Reproduce** - Exact steps that cause the issue
4. **Error Messages** - Any visible error text
5. **Console Output** - Screenshots of Developer Tools errors
6. **Expected vs Actual Behavior** - What should happen vs what happens
7. **Screenshots** - If applicable, show the issue visually

---

### Accessibility Help

If you experience accessibility issues:

1. **Screen Reader Compatibility** - The application has semantic HTML but may have gaps
2. **Keyboard Navigation** - Most interactive elements are keyboard-accessible
3. **Contrast Settings** - Adjust your OS contrast settings if needed
4. **Focus Indicators** - Visible focus states on interactive elements
5. **Report Issues** - Contact maintainers about specific accessibility barriers

---

### Emergency Reset Procedure

If the application behaves unexpectedly:

1. Close all browser tabs/windows
2. Clear browsing data (cache, cookies, localStorage)
3. Restart your computer if issues persist
4. Revisit the application and log in again
5. If problems continue, contact support with detailed information