# Control Inventory

**Date:** 2026-11-03  
**Method:** Source-code review of all 17 pages and 20+ components. No live browser execution available — actual result marked NOT TESTED where interaction cannot be verified without a browser.

---

## Navigation Controls

| Control | Location | Expected Behavior | Actual Result | Status |
|---|---|---|---|---|
| Timberloop brand link | Navbar.jsx:22 | Navigates to `/` | Not tested | NOT TESTED |
| Nav link: Home | Navbar.jsx:11 | Navigates to `/` | Not tested | NOT TESTED |
| Nav link: Dashboard | Navbar.jsx:12 | Navigates to `/dashboard` | Not tested | NOT TESTED |
| Nav link: Goals | Navbar.jsx:13 | Navigates to `/goals` | Not tested | NOT TESTED |
| Nav link: Chatbot Assistance | Navbar.jsx:14 | Navigates to `/chat` | Not tested | NOT TESTED |
| Nav link: Timer | Navbar.jsx:15 | Navigates to `/session` | Not tested | NOT TESTED |
| Nav link: Ranked | Navbar.jsx:16 | Navigates to `/ranked` | Not tested | NOT TESTED |
| Nav link: Shop | Navbar.jsx:17 | Navigates to `/shop` | Not tested | NOT TESTED |
| Mobile nav toggle | Navbar.jsx:100 | Opens/closes mobile drawer | Not tested | NOT TESTED |
| Mobile drawer overlay | Navbar.jsx:116 | Closes drawer on outside click | Not tested | NOT TESTED |
| Theme toggle | Navbar.jsx:84 | Switches light/dark theme | Not tested | NOT TESTED |
| Forest chip (navbar) | Navbar.jsx:87 | Navigates to `/forest` | Not tested | NOT TESTED |
| Back to Goals (roadmap) | RoadmapPage.jsx:92 | Navigates to `/goals` | Not tested | NOT TESTED |
| Start focusing (Ranked) | RankedPage.jsx:69 | Navigates to `/session` | Not tested | NOT TESTED |
| View forest (Ranked) | RankedPage.jsx:72 | Navigates to `/forest` | Not tested | NOT TESTED |

---

## Auth Controls (AuthPage.jsx)

| Control | Location | Expected Behavior | Actual Result | Status |
|---|---|---|---|---|
| Sign in / Create account mode toggle | AuthPage.jsx:167 | Switches auth mode | Not tested | NOT TESTED |
| Display name input (register) | AuthPage.jsx:197 | Accepts text input | Not tested | NOT TESTED |
| Email input | AuthPage.jsx:211 | Accepts email input, inputMode=email | Not tested | NOT TESTED |
| Password input | AuthPage.jsx:224 | Accepts password input | Not tested | NOT TESTED |
| Show/hide password toggle | AuthPage.jsx:237 | Toggles password visibility | Not tested | NOT TESTED |
| Remember me checkbox | AuthPage.jsx:242 | Toggles remember state | Not tested | NOT TESTED |
| Submit button | AuthPage.jsx:251 | Submits form, disabled while busy | Not tested | NOT TESTED |
| Create account link (login mode) | AuthPage.jsx:265 | Switches to register mode | Not tested | NOT TESTED |
| Sign in link (register mode) | AuthPage.jsx:272 | Switches to login mode | Not tested | NOT TESTED |

---

## Session Controls (SessionPage.jsx)

| Control | Location | Expected Behavior | Actual Result | Status |
|---|---|---|---|---|
| Duration quick buttons (5-120 min) | SessionPage.jsx:136 | Sets session duration | Not tested | NOT TESTED |
| Custom duration input | SessionPage.jsx:153 | Sets custom duration (MIN-MAX) | Not tested | NOT TESTED |
| Species picker buttons | SessionPage.jsx:177 | Selects tree species | Not tested | NOT TESTED |
| Start session button | SessionPage.jsx:201 | Starts focus session | Not tested | NOT TESTED |
| Background color picker | SessionPage.jsx:212 | Changes background color | Not tested | NOT TESTED |
| Custom color input | SessionPage.jsx:239 | Opens color picker | Not tested | NOT TESTED |
| Pause button | SessionPage.jsx:368 | Pauses active session | Not tested | NOT TESTED |
| Abandon button | SessionPage.jsx:369 | Fails/ends session | Not tested | NOT TESTED |
| Resume button | SessionPage.jsx:374 | Resumes paused session | Not tested | NOT TESTED |
| View My Forest (completed) | SessionPage.jsx:379 | Navigates to `/forest` | Not tested | NOT TESTED |
| Try again (failed) | SessionPage.jsx:382 | Resets session | Not tested | NOT TESTED |
| Add task input | SessionPage.jsx:301 | Adds todo task | Not tested | NOT TESTED |
| Add task button | SessionPage.jsx:311 | Submits task form | Not tested | NOT TESTED |
| Task checkbox | SessionPage.jsx:447 | Toggles task completion | Not tested | NOT TESTED |
| Remove task button | SessionPage.jsx:464 | Removes task | Not tested | NOT TESTED |
| Clear completed button | SessionPage.jsx:289 | Clears completed tasks | Not tested | NOT TESTED |

---

## Forest Controls (ForestPage.jsx)

| Control | Location | Expected Behavior | Actual Result | Status |
|---|---|---|---|---|
| New session button | ForestPage.jsx:57 | Navigates to `/session` | Not tested | NOT TESTED |
| Tree selection | Forest3D.jsx:152 | Selects tree, shows details | Not tested | NOT TESTED |
| Reset view button | Forest3D.jsx:278 | Resets camera to default | Not tested | NOT TESTED |
| Remove tree (confirm) | ForestPage.jsx:169 | Removes tree (2-step confirm) | Not tested | NOT TESTED |
| Remove tree (cancel) | ForestPage.jsx:183 | Cancels removal | Not tested | NOT TESTED |
| Plant your first tree (empty) | ForestPage.jsx:106 | Navigates to `/session` | Not tested | NOT TESTED |
| Explore dashboard (empty) | ForestPage.jsx:113 | Navigates to `/dashboard` | Not tested | NOT TESTED |

---

## Shop Controls (ShopPage.jsx)

| Control | Location | Expected Behavior | Actual Result | Status |
|---|---|---|---|---|
| Search input | ShopPage.jsx:154 | Filters species list | Not tested | NOT TESTED |
| Filter: All/Owned/Locked | ShopPage.jsx:167 | Filters collection view | Not tested | NOT TESTED |
| Buy/Add button | ShopPage.jsx:271 | Purchases species (double-purchase guarded) | Not tested | NOT TESTED |
| Start a focus session (empty) | ShopPage.jsx:215 | Navigates to `/session` | Not tested | NOT TESTED |

---

## Statistics Controls

| Control | Location | Expected Behavior | Actual Result | Status |
|---|---|---|---|---|
| (Statistics page reviewed - no interactive controls beyond navigation) | StatisticsPage.jsx | — | Not tested | NOT TESTED |

---

## AI Coach Controls (ChatbotPage.jsx)

| Control | Location | Expected Behavior | Actual Result | Status |
|---|---|---|---|---|
| New conversation button | ChatbotPage.jsx:183 | Creates new conversation | Not tested | NOT TESTED |
| Conversation list item | ChatbotPage.jsx:88 | Opens conversation | Not tested | NOT TESTED |
| Conversations toggle (mobile) | ChatbotPage.jsx:211 | Opens/closes drawer | Not tested | NOT TESTED |
| Message textarea | ChatbotPage.jsx:275 | Accepts text input | Not tested | NOT TESTED |
| Send button | ChatbotPage.jsx:289 | Sends message, disabled when empty/sending | Not tested | NOT TESTED |
| Retry button (send error) | ChatbotPage.jsx:266 | Retries failed send | Not tested | NOT TESTED |
| Retry connection (offline) | ChatbotPage.jsx:38 | Probes backend, reloads conversations | Not tested | NOT TESTED |
| Dismiss (offline) | ChatbotPage.jsx:48 | Dismisses offline state | Not tested | NOT TESTED |

---

## Goals Controls (GoalsPage.jsx)

| Control | Location | Expected Behavior | Actual Result | Status |
|---|---|---|---|---|
| + New Goal button | GoalsPage.jsx:86 | Opens goal form modal | Not tested | NOT TESTED |
| Status filter tabs | GoalsPage.jsx:100 | Filters goals by status | Not tested | NOT TESTED |
| Roadmap button (goal card) | GoalsPage.jsx:285 | Navigates to roadmap | Not tested | NOT TESTED |
| Edit button (goal card) | GoalsPage.jsx:292 | Opens edit modal | Not tested | NOT TESTED |
| Delete button (goal card) | GoalsPage.jsx:299 | Opens delete confirm dialog | Not tested | NOT TESTED |
| Pause/Complete/Abandon buttons | GoalsPage.jsx:319-358 | Changes goal status | Not tested | NOT TESTED |
| Resume/Re-open buttons | GoalsPage.jsx:338-358 | Changes goal status | Not tested | NOT TESTED |

---

## Roadmap Controls (RoadmapPage.jsx)

| Control | Location | Expected Behavior | Actual Result | Status |
|---|---|---|---|---|
| Create Roadmap button | RoadmapPage.jsx:173 | Creates roadmap for goal | Not tested | NOT TESTED |
| Add Step input | RoadmapPage.jsx:200 | Adds new node title | Not tested | NOT TESTED |
| Add Step button | RoadmapPage.jsx:208 | Submits new node | Not tested | NOT TESTED |
| Node selection | NodeTree.jsx | Selects node, shows detail | Not tested | NOT TESTED |
| Node close button | NodeDetail.jsx | Closes node detail panel | Not tested | NOT TESTED |

---

## Statistics/Account/Settings Controls

| Control | Location | Expected Behavior | Actual Result | Status |
|---|---|---|---|---|
| Theme mode buttons | SettingsPage.jsx:51 | Changes theme (system/light/dark) | Not tested | NOT TESTED |
| Accent color swatches | SettingsPage.jsx:69 | Changes accent color | Not tested | NOT TESTED |
| Background swatches | SettingsPage.jsx:104 | Changes timer background | Not tested | NOT TESTED |
| Duration buttons | SettingsPage.jsx:139 | Sets default focus duration | Not tested | NOT TESTED |
| Export JSON button | SettingsPage.jsx:223 | Exports data as JSON | Not tested | NOT TESTED |
| Export CSV button | SettingsPage.jsx:226 | Exports sessions as CSV | Not tested | NOT TESTED |
| Import backup button | SettingsPage.jsx:231 | Opens file picker | Not tested | NOT TESTED |
| Clear all data button | SettingsPage.jsx:242 | Opens delete confirm dialog | Not tested | NOT TESTED |
| Clear everything (confirm) | SettingsPage.jsx:260 | Clears all data | Not tested | NOT TESTED |

---

## Public Page Controls

| Control | Location | Expected Behavior | Actual Result | Status |
|---|---|---|---|---|
| Launch app button | HomePage.jsx:63 | Navigates to `/dashboard` | Not tested | NOT TESTED |
| Start focusing (CTA) | HomePage.jsx:142 | Navigates to `/session` | Not tested | NOT TESTED |
| About/Privacy/FAQs links | SettingsPage.jsx:275-277 | Navigates to respective page | Not tested | NOT TESTED |

---

## Decorative / Non-Functional Controls

| Control | Location | Status | Notes |
|---|---|---|---|
| Notification bell | Navbar.jsx:86 | Non-functional | Appears decorative — no click handler |
| Spotify iframe | SessionPage.jsx:351 | External embed | Requires Spotify subscription |
| Fireflies/butterflies | Forest3D.jsx:64-118 | Decorative animation | Paused when tab hidden |

---

## Controls Requiring Verification (NOT TESTED without browser)

**P0 (broken if not working):**
- Session start/pause/resume/complete flow
- Shop purchase (success + insufficient funds + double-click guard)
- Auth sign in / sign up
- Goal create / edit / delete

**P1 (high impact):**
- Mobile nav drawer open/close
- Send message / retry in AI Coach
- Password visibility toggle
- Forest tree selection + remove

**P2 (polish):**
- Notification bell (decorative — consider removing or wiring)
- All remaining controls listed above
