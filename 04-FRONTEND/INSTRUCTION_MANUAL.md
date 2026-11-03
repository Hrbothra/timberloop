# Focus Forge Instruction Manual

## Getting Started with Focus Forge

### Prerequisites

1. **Node.js v26+** - Required for built-in `node:sqlite` support
2. **npm** - Node package manager
3. **Text Editor** - VS Code or similar for code inspection (optional)

### Installation

#### Step 1: Clone the Repository

```bash
git clone <repository-url>
cd 04-FRONTEND
```

#### Step 2: Install Frontend Dependencies

```bash
npm install
```

This will install all React, Vite, Tailwind, and other frontend dependencies listed in package.json.

#### Step 3: Install Backend Dependencies

```bash
cd server
npm install
```

This installs Express and backend dependencies.

#### Step 4: Configure Environment Variables

Create a `.env` file in the server directory:

```bash
cat > server/.env << 'EOF'
OMNIROUTE_API_KEY=your_key_here
OMNIROUTE_BASE_URL=http://localhost:20128/v1
OMNIROUTE_MODEL=auto
EOF
```

> **Note:** The AI coach features require an OmniRoute or OpenAI-compatible model server. Without configuration, the coach falls back to retrieval-only answers from the 70-entry knowledge base.

#### Step 5: Start the Backend Server

```bash
# Terminal A
cd server
node index.js
```

The backend will run on `http://localhost:3001` by default.

#### Step 6: Start the Frontend Development Server

```bash
# Terminal B
cd ../04-FRONTEND
npx vite
```

The frontend will be available at `http://localhost:5173`.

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
| `FF_DB_PATH` | `server/.env` | `server/data/focusforge.db` | SQLite database path |
| `FF_CORS` | `server/.env` | `http://localhost:5199` | Allowed CORS origins |
| `OMNIROUTE_API_KEY` | `server/.env` | - | AI model API key |
| `OMNIROUTE_BASE_URL` | `server/.env` | `http://localhost:20128/v1` | AI model base URL |
| `OMNIROUTE_MODEL` | `server/.env` | `auto` | AI model identifier |
| `VITE_PROXY_TARGET` | `vite.config.js` | `http://localhost:3079` | Vite proxy target (obsolete) |

#### Development Commands

```bash
# Install dependencies
npm install          # Frontend
cd server && npm install  # Backend

# Start servers
npx vite           # Frontend (port 5173)
node index.js      # Backend (port 3001)

# Build for production
npx vite build     # Frontend build

# Run tests
npx vitest         # Run test suite

# Lint
npx eslint .       # Run ESLint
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

1. **Vite Build Fails**
   - **Cause**: `package.json` scripts are stale
   - **Solution**: Use `npx vite build` directly instead of `npm run build`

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
   - **Solution**: Delete SQLite file at `server/data/focusforge.db` and clear `localStorage` (or register new account)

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
A: Delete the SQLite file at `server/data/focusforge.db` and clear `localStorage` (or register a new account).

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