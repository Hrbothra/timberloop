# Focus Forge Help Manual

## Need Help? Here's How to Get Support

### Self-Service Resources

1. **FAQ Section**
   - Check the FAQ section within the application
   - Common questions about sessions, trees, and XP

2. **Troubleshooting Guide**
   - Refer to the "Troubleshooting" section in the Instruction Manual
   - Covers common errors and their solutions

3. **Documentation Files**
   - This HELP MANUAL - detailed support guide
   - INSTRUCTION MANUAL - setup and usage steps
   - SRS document - feature status and technical details
   - GitHub repository wiki (if available)

4. **GitHub Issues**
   - Check existing issues before posting
   - Search for similar problems
   - Open a new issue if problem is unique

### Direct Support Channels

1. **GitHub Repository**
   - Open an issue on the main repository
   - Use the issue template if available
   - Tag maintainers for urgent problems: `@maintainer-username`

2. **Contact Maintainer**
   - Use provided communication channels (email, Discord, etc.)
   - Include detailed problem description
   - Mention browser, OS, and steps to reproduce

3. **Community Forums** (if available)
   - Check for user forums or discussion groups
   - Search for existing solutions
   - Help other users with your expertise

### Common Problem Categories

#### Account & Authentication

| Problem | Solution |
|---|---|
| Can't log in | Verify email/password correctness; clear cookies and try again |
| Session expired | Log in again; session has 7-day TTL |
| Password reset | (Feature not yet implemented; contact support) |
| Account locked | (Security measure; wait or contact support) |

#### Session & Timer Issues

| Problem | Solution |
|---|---|
| Timer not starting | Refresh the page; check console for errors |
| Session failing without reason | Clear localStorage; restart the app |
| Tree not growing | Ensure session completes fully |
| XP not awarded | Wait a moment; sync may take a moment |

#### 3D Forest Problems

| Problem | Solution |
|---|---|
| Trees not appearing | Refresh page; check Forest page navigation |
| Forest looks empty | You need to complete sessions first |
| Tree growth appears stuck | Sessions must complete for progression |
| Performance lag | Reduce browser tab count; refresh |

#### Theme & Appearance

| Problem | Solution |
|---|---|
| Theme not persisting | Check localStorage is not cleared |
| Dark mode not working | Refresh page after toggling |
| Accent color not applying | Refresh page; verify selection saved |

#### AI Coach Issues

| Problem | Solution |
|---|---|
| Coach not responding | Check internet connection; verify API key config |
| Retrieval errors | The KB may be temporarily unavailable |
| Model unavailable | Falls back to retrieval-only mode (expected) |
| Language issues | Coach responds in English primarily |

### Getting Unstuck

1. **Refresh the Page**
   - Most transient issues resolve with a page refresh
   - State persists via localStorage/sessionStorage

2. **Clear Browser Cache**
   - If state seems corrupted, clear cache and cookies
   - Then log in again to reset session state

3. **Restart the Application**
   - Stop both frontend and backend servers (press `Ctrl+C` in the launcher window)
   - Restart: double-click `Start-Timberloop.cmd`, or run `node 04-FRONTEND/app/scripts/launch.mjs` from the project root

4. **Check Console for Errors**
   - Open Developer Tools (F12)
   - Look for red error messages
   - Note the error and search for solutions

5. **Reset Your Data** (Last Resort)
   - Delete `04-FRONTEND/server/data/timberloop.db`
   - Clear browser `localStorage`
   - Register a new account
   - Note: This resets all progress and settings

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

### Reporting Bugs

When reporting bugs, please include:

1. **Browser and Version** (Chrome, Firefox, Safari, Edge)
2. **Operating System** (Windows, macOS, Linux, mobile OS)
3. **Steps to Reproduce** - Exact steps that cause the issue
4. **Error Messages** - Any visible error text
5. **Console Output** - Screenshots of Developer Tools errors
6. **Expected vs Actual Behavior** - What should happen vs what happens
7. **Screenshots** - If applicable, show the issue visually

### Accessibility Help

If you experience accessibility issues:

1. **Screen Reader Compatibility** - The application has semantic HTML but may have gaps
2. **Keyboard Navigation** - Most interactive elements are keyboard-accessible
3. **Contrast Settings** - Adjust your OS contrast settings if needed
4. **Focus Indicators** - Visible focus states on interactive elements
5. **Report Issues** - Contact maintainers about specific accessibility barriers

### Emergency Reset Procedure

If the application behaves unexpectedly:

1. Close all browser tabs/windows
2. Clear browsing data (cache, cookies, localStorage)
3. Restart your computer if issues persist
4. Revisit the application and log in again
5. If problems continue, contact support with detailed information

---

## Quick Reference Commands

### Development Commands Cheat Sheet

All commands run from the project root, except the npm commands, which run in `04-FRONTEND/app/config` (or `04-FRONTEND/server`).

| Action | Command |
|---|---|
| Start the app (API + web, opens the browser) | `node 04-FRONTEND/app/scripts/launch.mjs` (or double-click `Start-Timberloop.cmd` on Windows) |
| Start without the browser | `node 04-FRONTEND/app/scripts/dev.mjs` |
| Install frontend deps (fresh clone only) | `cd 04-FRONTEND\app\config`, then `npm ci`, then `move node_modules ..\node_modules` |
| Install backend deps (fresh clone only) | `cd 04-FRONTEND\server`, then `npm ci` |
| Build production | `cd 04-FRONTEND/app/config`, then `npm run build` |
| Run tests | `cd 04-FRONTEND/app/config`, then `npm test` |
| Run lint | `cd 04-FRONTEND/app/config`, then `npm run lint` |
| Reset data | Delete `04-FRONTEND/server/data/timberloop.db` + clear `localStorage` |

### Environment Variables Cheat Sheet

| Variable | Required? | Default | Description |
|---|---|---|---|
| `PORT` | No | `3001` | Backend port |
| `FF_DB_PATH` | No | `04-FRONTEND/server/data/timberloop.db` | SQLite path |
| `FF_CORS` | No | `http://localhost:5199` | CORS origins |
| `OMNIROUTE_API_KEY` | No (AI optional) | - | AI API key |
| `OMNIROUTE_BASE_URL` | No (AI optional) | `http://localhost:20128/v1` | AI base URL |
| `OMNIROUTE_MODEL` | No (AI optional) | `auto` | AI model name |

### Browser Shortcuts

| Shortcut | Action |
|---|---|
| `F12` | Open Developer Tools |
| `Ctrl+Shift+R` (or `Cmd+Shift+R`) | Hard reload (bypass cache) |
| `Ctrl+Shift+Delete` (or `Cmd+Shift+Delete`) | Clear browsing data |
| `Ctrl+L` (or `Cmd+L`) | Focus address bar |
| `Esc` | Stop loading/remove focus |

---

## Troubleshooting Tables

### Session Issues

| Symptom | Possible Cause | Fix |
|---|---|---|
| Timer won't start | Page not fully loaded | Refresh page |
| Session fails immediately | Tab switching detected | Avoid switching tabs |
| Timer stuck at 0:00 | Browser freeze | Refresh page |
| XP not awarded | Sync delay | Wait 30-60 seconds, refresh |

### Forest Issues

| Symptom | Possible Cause | Fix |
|---|---|---|
| No trees in forest | No sessions completed | Complete focus sessions |
| Trees frozen at sapling | Session not marking as complete | Check console for errors |
| Forest layout broken | Corrupted state | Reset localStorage + SQLite |
| Performance lag | Too many trees/ops | Refresh; reduce browser tabs |

### Theme Issues

| Symptom | Possible Cause | Fix |
|---|---|---|
| Dark mode won't toggle | LocalStorage corrupted | Clear localStorage, refresh |
| System theme not following | matchMedia not supported | Use light/dark mode manually |
| Accent color not saving | State persistence failed | Check application state, refresh |

### AI Coach Issues

| Symptom | Possible Cause | Fix |
|---|---|---|
| Coach unresponsive | No internet connection | Check connection, refresh |
| "Model unavailable" | No API key configured | Set OMNIROUTE_API_KEY in server/.env |
| Retrieval errors | KB temporarily down | Wait and retry later |
| Short/useless answers | Poor query match | Rephrase question, try again |

---

## Contact Information

- **GitHub Issues**: Open an issue on the repository
- **Email**: (maintainer email if available)
- **Discord**: (server Discord if available)
- **Support Hours**: (if applicable, e.g., "9am-5pm PST Mon-Fri")

---

*This help manual is designed to help you navigate and troubleshoot Focus Forge effectively. For the most current information, always refer to the latest version of the application and its associated documentation files.*