# Timberloop — Image List and Visual Briefs

Companion to `14-DOCUMENTATION/TimberloopCompleteMasterDocument.md`. This file lists every image to make or source for the Timberloop report package and states how each image must look. No image in this list has been produced yet unless its row says otherwise.

Last updated: 2026-12-24.

Status: PLANNED for all new images. Existing assets are labeled in Section 8.

## 1. Summary register

| Group | IDs | Count | Current state |
|---|---|---|---|
| Photos to source or make | PH-01 to PH-04 | 4 | PLANNED. Optional. Photos are mood and context only, never evidence. |
| Real app screenshots to capture | SS-01 to SS-27 | 27 | PLANNED. Capture from the running app only. |
| Charts from real data | CH-01 to CH-10 | 10 | PLANNED. Replace the chart placeholders in the master document. |
| Diagrams to draw | DG-01 to DG-20 | 20 | PLANNED. Draw as vector figures from verified code and audit facts. |
| Existing assets to reuse or review | EX-01 to EX-06 | 6 | CONFIRMED, PARTIAL, or CONFLICTING as noted. |

Use only these status labels: CONFIRMED, PARTIAL, MOCKED, PLANNED, DEPRECATED, CONFLICTING, UNVERIFIED, UI ONLY.

- CONFIRMED: known from code, data, or the December 23, 2026 verification audit.
- PARTIAL: some real parts work, and some parts are local-only, missing, or not exercised.
- MOCKED: placeholder or synthetic substitute.
- PLANNED: not made yet.
- DEPRECATED: old and not for use.
- CONFLICTING: two sources disagree.
- UNVERIFIED: not tested.
- UI ONLY: visible in the UI, but not backed by server behavior.

## 2. Rules that apply to every image

### 2.1 Evidence rules

1. Use the real app for screenshots. Do not generate screenshots with an image model. Do not paint over UI text, numbers, or charts.
2. Use real data for charts. Read it from the database or endpoint named in the brief. Do not invent points to fill a series.
3. Do not invent user names, emails, testimonials, team photos, awards, or user-testing photos.
4. Label partial or unverified features in the caption. Do not present a screenshot as proof of more than it shows.
5. Do not show real personal data. Use seeded demo accounts. Redact tokens and third-party emails.
6. Do not use old screenshots as current proof without recapturing them. Check the route, build, and data state first.
7. If an image shows a feature marked PARTIAL or UNVERIFIED, its caption must say so.
8. Photos are not evidence. If a photo is AI-assisted, its caption must say so. Never present an AI photo as a real user, tester, team member, or product screen.

### 2.2 Current visual system

Use the current app tokens and the current UI name, Timberloop. Do not use the older design-system palette or legacy Focus Forge branding for new images.

Table — Current tokens to use

| Token | Light | Dark | Use |
|---|---|---|---|
| brand-500 | #3E844E | (fixed) | Focus marks, area fill, chart line |
| --c-focus (focus ring) | #3E844E | #7FCA91 | Keyboard focus ring only; not a chart line in dark mode |
| brand-600 | #2F6C41 | (fixed) | Primary buttons, completed steps, positive marks |
| accent-500 / --c-reward | #D08A3C | (fixed) | XP, rewards, clay accents |
| info | #4A8FC2 | (fixed) | Secondary data line, external services in diagrams |
| canvas | #ECF1E8 | #101A12 | Page background |
| surface | #FFFFFF | #182419 | Cards, panels, figure background |
| surface2 | #F6F9F2 | #1C2C1E | Inset areas, group bands |
| ink | #1C2B22 | #E8EFE8 | Titles, main labels |
| muted | #5E7264 | #A8BBA9 | Secondary labels |
| faint | #57705F | #839D85 | Captions, ticks |
| line | #DDE6DA | #2A3D2C | Borders, axes |
| line2 | #E7EEE3 | #243526 | Gridlines, soft lines |

Source: `04-FRONTEND/app/src/CSS/tokens.css` and `04-FRONTEND/app/config/tailwind.config.js`.

Typography: Montserrat for UI sans text, Iowan Old Style or Palatino or Georgia for display headings, JetBrains Mono or system monospace for numbers. Keep one font family per figure type.

Conflict note: `14-DOCUMENTATION/Architecture/design-system-Timberloop.md` lists an older palette (#1a3a2f, warm paper #f8f6f0, Inter) and `04-FRONTEND/app/src/assets/og-image.svg` uses old cream #F4EFE3. Status: CONFLICTING with current tokens. Do not use those values in new images. Use the running UI and the tokens above.

Name note: current UI, manifest display name, and routes use Timberloop. Legacy folders, package names, and some docs use Focus Forge. New images and captions use Timberloop only.

### 2.3 Output sizes, filenames, and folders

Table — Output rules

| Type | Size and format | File name |
|---|---|---|
| Desktop screenshot | Viewport 1440×900, DPR 2 (2880×1800 px), PNG | fig-ss-04-dashboard.png |
| Narrow screenshot | Viewport 768×900, optionally 320×720, PNG | fig-ss-25-narrow-dashboard.png |
| Chart | SVG source plus PNG at 2× width (at least 1440 px wide), transparent or surface background | fig-ch-01-daily-focus.png |
| Diagram | SVG source plus PNG at 2× width, light surface background | fig-dg-01-system-architecture.png |
| Photo, 3:2 | 3000×2000 px, JPEG or WebP, sRGB | fig-ph-03-focus-detail.jpg |
| Photo, A4 cover | 2480×3508 px, 300 dpi, JPEG, sRGB | fig-ph-01-cover-desk.jpg |

- Suggested output root: `14-DOCUMENTATION/Evidence/` with `screenshots/`, `figures/`, and `photos/` subfolders. Create folders only when images exist.
- Add a short `README.md` or caption list in each new folder with scenario, date, build, route, browser, environment, and status. This also satisfies the repository folder rule.
- Do not commit a placeholder image. Replace the chart placeholders in the master document only when the real image exists.
- Keep source files (SVG, diagram project file) next to the exports unless a license forbids it.

## 3. Anti-AI-slop rules for photos

These rules follow current photography-brief practice: describe a real photograph, not a list of praise words. Apply them to every photo, whether sourced, shot by the team, or generated.

### 3.1 Write a shot brief, not a keyword pile

Use full sentences and answer six things:

1. Subject and action. Who or what, doing what, in what state.
2. Setting. A real place, time of day, and why the objects are there.
3. Camera and lens. Framing, height, distance, and angle. Use one realistic lens: 35 mm for a room, 50 mm for natural perspective, 85 mm or macro for a detail.
4. Light. One main source, its direction, softness, and time of day. State what it lands on.
5. Surface and detail. Real materials, visible wear, and one or two small imperfections.
6. Constraints. What must stay out: text, logos, screens, people, hands, or clutter.

### 3.2 Words and looks to reject

Do not use these words as prompts or acceptance reasons: "ultra realistic", "photorealistic", "8K", "4K", "masterpiece", "award-winning", "hyper-detailed", "stunning", "cinematic lighting", "perfect", "HDR", "neon", "trending on ArtStation". They push images toward a glossy average look.

Reject any candidate with these tells:

| Tell | What to look for |
|---|---|
| Smooth plastic look | Skin, leaves, fabric, or wood without pores, weave, veins, or grain. |
| Light from nowhere | Bright on every side, shadows pointing in different directions, no clear source. |
| Floating objects | No contact shadow where a cup, pot, or laptop meets the desk. |
| Impossible reflections | A window, lamp, or room reflected in a screen or mug that is not in the scene. |
| Perfect symmetry | Dead-center subject, mirrored props, spotless set. Real rooms are off-balance. |
| Over-saturated grade | Teal-orange split, glowing highlights, crushed shadows, HDR halo. |
| Garbled text | Warped letters, fake UI, gibberish book titles, or logos on objects. |
| Bad hands or faces | Extra fingers, melted ears, blank eyes, duplicated people in the background. |
| Wrong scale | A mug as tall as a plant pot, a phone as wide as a laptop. |
| Too clean | No crumbs, dust, creases, scratches, or used surfaces. |

### 3.3 Photo rules by source

- Prefer a real photo: own capture or a properly licensed stock photo. Record photographer, source URL, license name, and download date in the caption or asset manifest.
- Do not use "found on Google" images. Do not use watermarked previews.
- Do not use AI-generated people as users, testers, students, or staff. If a human is needed, use a real, licensed photo or a real team photo with consent. No identifiable person may look like they endorse the project.
- AI generation is acceptable only for non-evidence mood photos (for example, a desk still life), and the caption must include "AI-assisted illustration". It must not show the app UI, the Timberloop logo, readable text, or a person who looks like a real user.
- If a photo needs to show the app, capture the real app and composite it on the device. Caption it as a composite and keep the real screenshot unaltered. Do not ask a model to imagine the interface.
- For academic honesty, photos should stay optional. Use them on the cover or chapter openers only if the layout has a photo slot.

### 3.4 Photo brief template

```
Subject and action:
Setting and time:
Camera and lens:
Light:
Materials and imperfections:
Palette:
Leave space for:
Must not show:
```

## 4. Photo briefs (PH-01 to PH-04)

These four photos are optional. They set mood for a cover or chapter opener. They are never proof of a feature, a user, or research. If the report uses a typographic cover with no photo slot, skip all four.

### PH-01 — Cover backdrop: quiet desk by a window

- Use: optional report cover band or full-bleed cover background. Keep the left third calm for the title.
- Type: real photo (own or licensed). AI-assisted only as a labeled illustration.
- Status: PLANNED.
- Size: A4 portrait 2480×3508 px at 300 dpi, or 3:2 landscape 3000×2000 px for a chapter opener.
- Shot brief: A real, quiet study desk beside a window on an overcast late morning. Camera at seated eye level, 35–50 mm equivalent, slightly off-center. The desk holds a plain ceramic mug, a closed linen-bound notebook, and a small potted sapling with matte green leaves. Daylight enters from camera left through a thin curtain and casts a soft shadow to the right. The oak surface shows its grain and one small scratch. Walls are warm cream, leaves are deep green, wood is bare and natural. A little natural grain. Leave the left third low-detail and quiet for the report title.
- Must show: real wood grain, soft contact shadows, one light direction, natural leaf marks, a used but tidy desk.
- Must not show: a screen, app UI, readable text, logos, people, artificial dew, glowing light, perfect symmetry, floating objects, or extra props.
- Caption and credit: `Mood photograph, not product evidence. Credit: [photographer, source, license, date]. AI-assisted: yes/no.` If generated, write `AI-assisted illustration; not a photograph of the product, team, or users.`
- Alt text: `A small potted tree, notebook, and mug on a wooden desk beside a window in soft daylight.`

### PH-02 — Context photo: studying at a desk

- Use: optional introduction or problem-context opener.
- Type: real licensed stock or own photo. Do not generate people or hands.
- Status: PLANNED.
- Size: 3:2 landscape, 3000×2000 px.
- Shot brief: Candid view from behind and slightly to the side of one adult seated at a plain wooden desk. The laptop screen is tilted away and out of focus so no interface is readable. A phone lies face down. An open notebook has soft, illegible handwriting. One hand rests on the page only if the photo is real. 35 mm equivalent at f/4, standing height, subject in the right third, daylight from a window on the right. Plain muted clothing, no visible face, no logos. The room looks lived in: a cable at the edge, a glass of water, slight shadow falloff.
- Must show: natural window light, realistic posture, illegible screen and notes, a normal room.
- Must not show: readable UI or code, glowing blue light, fake graphs, brand logos, perfect posture, a headset cliché, HDR, or extra fingers.
- Caption and credit: `Context photograph. The person is not a Timberloop user, tester, or employee. Credit: [photographer, source, license, date].`
- Alt text: `A person studying at a wooden desk in daylight, seen from behind; the screen content is not visible.`

### PH-03 — Detail still life: timer, notebook, and sapling

- Use: optional section divider or close-up for the focus loop.
- Type: own photo or licensed stock. AI-assisted only if labeled.
- Status: PLANNED.
- Size: 3:2 landscape, 3000×2000 px.
- Shot brief: A close still life on an oak desk in morning window light from the left. A young sapling in a plain terracotta pot sits beside an open dot-grid notebook with faint, illegible pencil notes and a brushed-steel kitchen timer or a phone lying face down. Camera 30 degrees above the desk, 50 mm or macro lens, f/2.8, focus on the pot rim and leaf veins. Leaf surfaces show real veins and one small dry edge. The wood has grain and a little dust. Soft contact shadows sit under every object. Natural clay, cream, and green tones echo accent-500 (#D08A3C) without a painted prop.
- Must show: real leaf texture, terracotta pores, paper fibre, consistent left light, contact shadows.
- Must not show: plastic leaves, fake dew drops, readable text, app UI, floating items, brand marks, a phone screen, or oversaturated color.
- Caption and credit: `Mood photograph, not product evidence. Credit: [photographer, source, license, date]. AI-assisted: yes/no.`
- Alt text: `Close-up of a sapling in a terracotta pot beside an open notebook and a small timer on a wooden desk.`

### PH-04 — Chapter opener: real grove in soft light

- Use: optional opener for the forest, growth, or sustainability chapter.
- Type: own photo or licensed stock (check license). No AI people or fake places.
- Status: PLANNED.
- Size: 3:2 landscape, 3000×2000 px.
- Shot brief: A real grove or forest edge on an overcast day. 35 mm at eye level, no people, no path leading to a glowing object. Young trees and leaf litter in the foreground, soft depth, muted greens, slight mist in the distance. Ground is uneven with real leaf litter. Leave the top third calm and low-contrast for a chapter label. Color stays honest, close to what the camera records.
- Must show: real species, natural light, soft depth, ground texture, slight grain.
- Must not show: fantasy light, sun stars, fake lens flare, teal-orange grade, HDR halos, overly clean paths, or people.
- Caption and credit: `Mood photograph, not product evidence. Credit: [photographer, source, license, date]. AI-assisted: yes/no.`
- Alt text: `A quiet grove of young trees on an overcast day with soft depth and leaf litter on the ground.`

## 5. Screenshot briefs (SS-01 to SS-27)

### 5.1 Capture setup (same for every screenshot)

- Run the app with the verified build: frontend on Vite (or production preview), backend on Express, SQLite or PostgreSQL. Use an isolated database, not real user data.
- Use seeded demo accounts (`demo@timberloop.app`, `admin@timberloop.app`) and run real app actions for sessions, purchases, goals, and duels. If a seeded workspace is used, say `seeded demo workspace` in the caption. Do not type fake values into the DOM.
- Viewport 1440×900, DPR 2, light theme, default accent, default timer background. Only SS-26 uses dark mode. Use one browser frame style for all shots, or crop to the viewport for all shots. Hide bookmarks bar, extensions, downloads bar, and OS notifications.
- Dismiss the cookie banner before capture. Hide the mouse cursor. Do not capture mid-animation or loading skeletons unless the brief says so.
- Admin and account shots: show only seeded accounts. Mask or avoid other emails and tokens. Never show a real email verification or reset token in the URL bar.
- Captions must state: figure number and title, route, state, date, build commit or date, environment (SQLite/PostgreSQL, local Ollama or fallback, local SMTP or auto-verify, synthetic camera media where relevant), and status label.
- Caption example: `Figure SS-08. Completed 5-minute focus session. Route /session. Captured 2026-12-24 on build [date]. SQLite, local stack. 5-minute completion is CONFIRMED; longer durations were not run in the audit.`

### 5.2 Screenshot list, part 1

| ID | Screen, route, state | Must show | Look and preparation | Status and caption note |
|---|---|---|---|---|
| SS-01 | Sign in. `/login`, login mode, logged out, desktop. | Left brand panel: Timberloop mark, eyebrow `A quieter way to focus`, heading `Grow a forest, one focused session at a time.`, mature oak tree art, three bullets (`5 minutes to 2 hours per session`, `Five growth stages per tree`, `One living record of your effort`). Right form: `Welcome back`, `Sign in to see your trees and progress.`, `Sign in` / `Create account` toggle, Email, Password, `Forgot password?`, `Remember me`, `Sign in` button, and `New to Timberloop? Create an account`. | Blank fields, or the demo email only. Light theme, full page, no cookie banner. Balance left panel and form card; do not crop the brand panel. | CONFIRMED. Caption: sign-in page, desktop 1440×900, seeded local stack. |
| SS-02 | Create account. `/login`, register mode, desktop. | Left brand panel as SS-01. Right form: `Start your forest`, `New users start fresh — an empty forest ready to grow.`, fields `Display name` (placeholder `How should we know you?`), `Email`, `Password` (placeholder `At least 8 characters`), `Remember me`, button `Create account & start focusing`, and `Already have an account? Sign in`. | Same framing as SS-01. Blank fields. Do not show a success toast. Only show an email notice if the local SMTP path actually produced it. | CONFIRMED. Caption must say whether registration ran with local SMTP (`we will email a verification link`) or auto-verified without SMTP. |
| SS-03 | Public landing page. `/home`, desktop. (Supporting.) | Brand bar (Timberloop, `Launch app`), hero `Find your focus, grow a forest.` with mature oak tree art, `How the loop works` with three steps, `What grows` cards for Oak, Cherry, Pine, green CTA band `Your first sapling is minutes away`, footer line. | Full page or tall viewport. Light theme. No logged-in navbar should appear on this public page. Capture at a width that keeps the three steps in one row. | CONFIRMED as a UI page. Caption: public landing page. |
| SS-04 | Dashboard, populated. `/dashboard`, desktop. | Top nav: brand, `Dashboard`, `Focus`, `Goals`, `Forest`, `Shop`, `Insights`, `Ranked`, `Coach`, `Search` shortcut, bell, tree count. Header: greeting eyebrow, `Your dashboard`, tagline, Level chip, XP chip. Start card: `Ready when you are`, `Grow something today.`, session length chips, `Begin 25-minute session`, `View forest`, tree art. Four stat cards: Current streak, Sessions, Focused time, Level. `Recent sessions` list, `Your forest` preview, `Milestones`, collection and ranked cards. | Use a demo account with real completed 5-minute sessions so XP, tree count, and recent sessions are populated. If seeded, the caption says so. Wait for data to load. Do not show the cookie banner or the onboarding tour. | CONFIRMED for dashboard and session data; seeded data is CONFIRMED only as demo state. Caption: state data source (real runs or seeded workspace). Do not imply 25-minute completion; the start card is only a setting. |
| SS-05 | Focus session setup. `/session`, idle state, desktop. | Eyebrow `PLANT A SEED`, heading `What will you grow today?`, helping copy, terrarium seed illustration, duration chips 5m to 60m, `Custom` field (5–120 min), `Which tree will you grow?` selector with current owned species (for example English Oak), and `Start — 25 min` button. | Default 25 min or 5 min. Use the real rendered species name. Center the timer composition. No active timer. | CONFIRMED for the setup UI. Caption: only the 5-minute completion was run in the audit; longer durations were not. |
| SS-06 | Active focus session. `/session`, running, desktop. | Eyebrow `Focusing`, heading `Stay focused!`, intent chip, terrarium with tree and green progress ring, countdown timer, duration label, `Your [species] is growing…`, `Pause` and `Abandon` buttons. Right column: Focus intention and tasks. | Capture at a clear elapsed point (for example 04:12 remaining) from a real 5-minute session. Do not show the synthetic test face. If the top-right `Zen view` and `Pop-out mini window` buttons appear, crop them out or note in the caption that they were not verified. | CONFIRMED for timer run with synthetic camera media. Caption must say the camera check used synthetic test video, not a real person. Zen and mini controls are not verified. |
| SS-07 | Paused session. `/session`, paused, desktop. | Eyebrow `Paused`, heading `Paused — come back and finish`, tree and progress ring, timer, copy `Paused. The pause limit is 60 seconds.`, `Resume` and `Abandon` buttons. | Capture right after pausing a real session. Keep the same framing as SS-06 so the pair compares cleanly. | CONFIRMED for pause and resume. Caption note: the pause limit copy is visible, but limit enforcement was not verified in the audit. |
| SS-08 | Completed session and reward. `/session`, completed, desktop. | Eyebrow `Session complete`, heading `Beautiful work.`, intent chip, completed tree with full progress ring, `00:00` timer, `Session complete. Your tree has joined the forest.`, buttons `Short break · 5m`, `Long break · 15m`, `View My Forest`. Right panel `Journey reward` with real XP and seed chips, `Focus: …`, `5 min`, `Oak planted`, journey progress. | Capture immediately after a real 5-minute completion. Use the actual reward values shown by the app (the audit saw +30 XP and +10 cosmetic points for a 5-minute completion). Do not edit the numbers. | CONFIRMED for a 5-minute completion and tree planting. Caption: exact duration, XP, and tree from that run. Longer durations were not run. |
| SS-09 | Forest, 3D view. `/forest`, populated, desktop. | Eyebrow `Your living collection`, heading `Your forest`, summary line with tree count, focused time, XP, `New session` button, view buttons `3D Forest` (active) and `Field Grid`, terrain with server trees, right `Tree details` panel with Species, Life stage bar, Planted, Focus time, `Share tree image`, Remove control, and hint `Drag to look · tap a tree to inspect`. | Wait for the 3D scene to finish loading. Select one real tree so the detail panel is filled. Frame the full forest canvas and detail panel. Use real trees from the isolated database. | PARTIAL. Caption: 3D forest renders server trees; purchased species, inventory, and some profile stats are local-only and can disagree with server trees. |
| SS-10 | Forest, Field Grid. `/forest`, grid view, desktop. (Supporting.) | `Field Grid` active, health filters `All (N)`, `Living (N)`, `Withered (N)`, tree cards with tree art, species name, `Living · Xm`. | Select `Field Grid` with at least two real trees. Keep filter counts visible. | PARTIAL, same local/server limit as SS-09. Caption: grid view of server trees. |
| SS-11 | Empty forest. `/forest`, fresh account, desktop. | Header copy `Plant your first tree to begin this land.`, empty terrain, overlay `Your forest is waiting`, helping copy, buttons `Plant your first tree` and `Explore your dashboard`, hint `Drag to look · tap a tree to inspect`. | Use a fresh demo account with zero trees. Do not display any tree art in the scene. This is the honest empty state, not a missing-data error. | CONFIRMED as empty-state UI; overall forest is PARTIAL. Caption: fresh demo account with zero server trees. |
| SS-12 | Tree Collection (shop). `/shop`, species gallery, desktop. | Eyebrow `Collection`, heading `Tree Collection`, helping line, `Collection progress` with bar, `X of 101 species unlocked`, `% complete`, balances `Focus XP` and `Cosmetics`, search field, filters `All` / `Owned` / `Locked`, species cards with tree art, name, rarity chip, description, and `Unlock (price)` or owned action. | Use a demo account with one to three owned species from real actions. Frame the header, balances, filters, and first two rows of cards. Use actual rendered copy. | CONFIRMED for catalog and species Unlock. Caption: species buy is verified; cosmetic buy/equip was API-only in the audit; the 101-item inventory count is a known defect and must not be presented as cleaned up. |
| SS-13 | Unlock reveal after species purchase. `/shop`, success state. (Optional.) | `Unlocked` eyebrow, `New tree unlocked!`, large tree art, species name, rarity chip, description, `Continue` button, and the toast `Tree unlocked` if visible. | Capture only after a real `Unlock (price XP)` click on a species card in the demo account. Wait for the flip animation to finish. Record the before and after XP values in the caption. | CONFIRMED for species unlock (the audit went owned species 2→3 and XP 925→700 on the admin account). Do not use this to claim cosmetic purchase in UI. |
| SS-14 | Goals. `/goals`, populated, desktop. | Eyebrow `Productivity`, heading `Goals`, subtitle `Define what you want to achieve and map the path to get there.`, `+ New Goal` button, status tabs All / Active / Paused / Completed / Abandoned, search field, priority filter, goal cards with title, status, progress, priority, and roadmap action. | Create one to three real goals, including at least one with a roadmap for SS-15. Capture at 1440 px, not 320 px. | CONFIRMED for goal create, edit, pause, resume, complete, and delete. Caption: seeded or real demo goals. Note `/goals` overflows by 3 px at 320 px wide. |

### 5.3 Screenshot list, part 2

| ID | Screen, route, state | Must show | Look and preparation | Status and caption note |
|---|---|---|---|---|
| SS-15 | Roadmap graph. `/roadmap/:goalId`, populated, desktop. | `Back to Goals`, goal title, category chip, description, sticky progress header, graph canvas with roadmap nodes (treeitems), completed and incomplete steps, zoom and `Fit map` controls, node detail panel with title, notes, state, and add-step control. | Open the goal from SS-14. Use a real saved roadmap. Pick a zoom where labels do not overlap. Select one step so the detail panel is visible. | CONFIRMED for graph display and edit (add, select, complete, edit title and notes, delete, zoom, drag, fit). PARTIAL for AI roadmap display (timeout mismatch) and dependency/reorder editing (not clicked). Caption: `Template roadmap` unless the shown graph is a saved AI roadmap. |
| SS-16 | AI Focus Coach. `/chat`, conversation open, desktop. | Eyebrow `Coach`, heading `AI Focus Coach`, helping copy, context goals bar `Your goals in this chat:`, left conversation list with `New conversation`, chat thread with a real user question and real answer, composer and send button, and `+ Queue as task` where present. | Use a real reply from the local Ollama path (`lfm3-vl:latest`, about 34–36 s) or the built-in fallback. Do not compose a fake answer. Capture after the reply finishes. Frame sidebar and thread. | CONFIRMED with limits: local Ollama only; fallback works when Ollama is off; remote providers were not tested; the UI does not show the model name. Caption must name the path used (local model and model name, or built-in fallback). |
| SS-17 | Statistics. `/statistics`, populated, desktop. | Eyebrow `Progress`, heading `Statistics`, subtitle `A plain look at the focus work you have actually completed.`, summary band with `Completed sessions`, `Total focus time`, `Trees grown`, `Best session`, `Recent sessions` list with Completed/Failed rows, `This week` strip, `Start another session` button, footer `Statistics reflect only sessions completed in this app.` | Use real completed and failed sessions in local/demo history so the page is populated. Do not show the empty `No data yet` state for this figure. Frame the summary band and recent list. | CONFIRMED for the page UI; PARTIAL for data source, because the page reads local stats and forest stores that can disagree with server totals. Do not use old screenshots with a different chart layout. |
| SS-18 | Account overview. `/account`, top, desktop. | Display name, equipped title chip if present, `Joined …`, `Edit` and `Sign out` buttons, `Overview` stat cards (`Total XP`, `Focus time`, `Sessions`, `Day streak`, `Species X / 101`), and `Focus Goal` level ring card. | Use the demo account. No personal email in frame. Frame from the profile header down to the level card. | CONFIRMED for account page, export, delete, and sign out; PARTIAL for profile edit (local-only). Caption must not imply that Edit writes to the server. |
| SS-19 | Account activity and analytics. `/account`, lower sections, desktop. (Supporting.) | `Activity` heatmap with legend, `Weekly focus` bar chart, `Time of day` distribution, `Species Collection`, `Session History` timeline, `Data & privacy` with `Download JSON` and delete controls, `Achievements` panel. | Capture one or two sections at readable size, not one tiny full-page strip. Use real session history so the heatmap and bars have data. | PARTIAL: per-session charts use local history; server totals are authoritative for overview fields. Caption: existing in-app charts, not the planned CH-01 chart. Export is CONFIRMED; import and clear-all were not clicked in the audit. |
| SS-20 | Settings, top. `/settings`, desktop. | Eyebrow `Preferences`, heading `Settings`, sections `Default focus duration` (duration chips, short and long break fields) and `Website rules` (block or allow-only mode, list of rules, save control). | Use safe example rules only (`example.com`), never real personal sites. Frame the top two sections. | CONFIRMED for local site rules and settings; PARTIAL for server sync (three fields dropped) and extension needs the app tab open; `localhost` cannot be added. Caption: rules are read by the extension from local storage. |
| SS-21 | Settings, appearance and timer background. `/settings`, middle, desktop. | `Appearance` section with `Mode` buttons `System`, `Light`, `Dark`, accent color swatches; `Timer background` swatches; optional `Your data` section heading. | Use Light mode and default accent for this shot. Keep consistent spacing and panel width. | CONFIRMED: theme, accent, and timer background persist after reload. Caption: appearance settings. |
| SS-22 | Ranked Mode. `/ranked`, populated, desktop. | Eyebrow `Competitive`, heading `Ranked Mode`, subtitle `See where you stand. Ratings start at 1000 and change after every verified duel.`, cards `Your rating`, `Your rank`, `Record`; `Focus duels` panel with `Minutes`, `Create duel`, open duel rows and join/cancel actions, rule note; `Leaderboard` panel with sort buttons and player rows. | Use real seeded ranked data plus a real duel result if available. Hide emails; player display names only. Do not show an open duel row for a user who does not exist. | CONFIRMED for leaderboard, duel create, join, 5-minute run, and submit settlement; PARTIAL for cooldown and daily payout cap (not exercised). Known defect: first valid submission settles the duel and ignores the other player. Caption must not call settlement fair. |
| SS-23 | Admin operations. `/admin`, admin account, desktop. | Eyebrow `Admin`, heading `Operations overview`, `Signed in as admin@timberloop.app · live data from the seeded workspace.`, eight stat cards (Users, Focus time, Trees planted, Goals, Roadmap steps, Coach messages, Shop purchases, Total sessions), `Focus minutes · last 7 days` bar chart, `Top users by XP`, `Recent admin activity`, `Users` table with search and role action. | Use the seeded admin workspace. Mask or avoid non-demo emails in Top users and Users table. Frame dashboard cards and one chart, or crop around the table with a consistent crop. | CONFIRMED for admin overview, access denial, and role change. System and audit endpoints were not viewed in the browser. Caption: seeded workspace; state whether it is SQLite or PostgreSQL. |
| SS-24 | Site-block extension page. `blocked.html` on a test host, desktop. | `Timberloop Focus Guard`, `This website is blocked`, message `blocked.test is on your blocked list for this focus session.`, `Go back` button, dark green centered card. | Capture in a real browser during a running session with the unpacked extension loaded and the test host mapped. Crop to the page or use the same browser frame as other shots. | CONFIRMED with limits: headless Chromium, mapped test host `blocked.test`, app tab must stay open, extension redirects after navigation starts; it is not a network firewall. Caption text mirrors the real message. |
| SS-25 | Narrow dashboard. `/dashboard`, 768×900, populated. (Supporting.) | Responsive dashboard with collapsed navigation, stacked cards, start card, stats, recent sessions, and forest preview, with no horizontal overflow. | Capture at 768×900, the width verified in the audit. Optionally add a 320×720 version. Do not use `/goals` at 320 px as a clean example: it overflows by 3 px. | PARTIAL for mobile layout overall (audit clean except `/goals` at 320 px). Caption: dashboard at 768×900, no horizontal overflow; all-route mobile layout is not claimed. |
| SS-26 | Dark mode dashboard. `/dashboard`, dark theme, populated. | Same populated dashboard as SS-04 after `Settings → Appearance → Dark` and a reload; dark canvas and surface, readable cards, tree count, XP, and recent sessions. | Wait for theme persistence check. Use the same viewport and crop as SS-04. Do not change accent color or content between the two shots. | CONFIRMED: dark mode added `html.dark`, persisted after reload, and dark colors came from `tokens.css`. Caption: dark theme after reload. |
| SS-27 | Email action result. `/auth/email-action`, verified or reset state, desktop. (Optional.) | Card `Timberloop account`, heading `Verify your email` with `Your email is verified. You can sign in now.` and `Back to sign in`; or the reset variant `Choose a new password` with New password, Confirm password, `Reset password`. | Capture from a real link sent through the local SMTP catcher. Hide or blur the token in the address bar and do not show the email address. | CONFIRMED with limits: local SMTP catcher only; no public mail provider. Caption: local SMTP path, token redacted. |

## 6. Chart briefs (CH-01 to CH-10)

These charts replace the placeholders in `TimberloopCompleteMasterDocument.md`. Use real data. If a query returns too few rows, show the small true chart or a labeled empty state. Do not fill it with invented values. Chart 1 also has detailed layout notes in the master document.

Common chart rules: light surface background, 1–2 px lines, 12 px labels, direct labels where possible, no 3D, no shadows, no gradients for data, no clip art. Export SVG plus 2× PNG. Caption each chart with data source, query date, user scope, and status label.

| ID | Chart and source | Real data state and what it shows | How it should look | Status and caption note |
|---|---|---|---|---|
| CH-01 | Chart 1 — Daily focus minutes, sessions, and XP. Source: `GET /api/stats/daily?days=N`. | Verified user row: 2026-12-21, sessions 1, completed 1, xp 0, focusMinutes 0. Earlier pass: two 5-minute sessions with 30 XP each. Shows daily focus area, sessions line, and XP dots over a full window. | Follow the Chart 1 layout notes in the master document: 720×300 viewBox; left margin 48, right 48, top 20, bottom 36; baseline y=264; focus area brand-500 at 18% fill with 2 px top stroke; sessions line info 1.5 px; XP dots accent-500 with surface ring and 3–7 px radius; dot only when xp > 0; blank days flat; independent 0-to-peak XP height; hover line and tooltip; data table toggle. | PLANNED chart; data CONFIRMED. Caption: query, user, date, status. |
| CH-02 | Chart 2 — Species unlock map. Source: shop catalog and shop inventory. | Grid of species tiles grouped by canopy family. Each tile shows species name or id, owned or locked state, rarity (common, rare, legendary, starter), and unlock cost in XP. Catalog has 101 species; do not draw every tile at readable size in one figure unless it is a poster. | Equal tiles, 5–6 columns on desktop, 2–3 on narrow. Owned tiles: solid brand-600 border and filled tree art; locked tiles: dashed line border and muted treatment. Small rarity marker, plain text cost `225 XP`. Legend above the grid. Group headers for canopy families. | PLANNED. Catalog and species unlock CONFIRMED; owned inventory is PARTIAL/local in places; 101-item count defect must be noted. Caption: source and count date. |
| CH-03 | Chart 3 — Roadmap progress stacked diagram. Source: `GET /api/goals/:id/roadmap` and goal state. | One real roadmap from the demo goal, for example the verified 16-node template roadmap after edits. Shows phases as horizontal bars with completed and incomplete steps, step counts, and real dependency arrows only where dependencies exist. | One horizontal bar per phase, steps left to right in order. Completed steps solid brand-600; incomplete steps hollow with line border; phase title, `done/total`; thin curved dependency arrows in muted ink. No arrows when the roadmap has no real dependency rows. | PLANNED; roadmap display CONFIRMED, dependency editing not exercised. Caption: goal id, roadmap source (template or saved AI), date. |
| CH-04 | Chart 4 — Ranked rating path. Source: `ranked_matches` and `ratings`. | Real data at last read: `ranked_matches` was empty; one rating row showed 1140 with 7 wins, 2 losses, 1 draw. Do not invent a match path. If no match history is returned, show the current rating as a single labeled state or an explicit `No rated matches` panel. | Step line, rating on the vertical axis, match time on the horizontal axis. Wins: upward step with filled marker; losses: downward step with hollow marker; starting rating shown as a horizontal band; rated matches only, practice excluded. | PARTIAL. Caption: match counts and date read; cooldown and daily cap not exercised. |
| CH-05 | Chart 5 — Forest growth stage distribution. Source: `trees` table and stage field. | Real DB counts across all users at last read: small 45, mature 12, sapling 0, bush 0, shrub 0. Shows tree count per stage. | Horizontal stage ladder in order: sapling, bush, shrub, small, mature. One row per stage; row length proportional to count; small tree icon at left; count at row end; second line for alive versus total when available. Zero rows stay visible as zero, not dropped. | PLANNED chart; data CONFIRMED. Caption: `trees` table, all users, date. |
| CH-06 | Chart 6 — Session outcome mix. Source: `focus_sessions` outcome values. | Real counts from the database at query time for completed, failed, abandoned, and other outcomes. Center of donut shows total sessions and completed sessions, using real numbers only. | Single-ring donut; completed segment solid brand-600; other outcomes use muted green, clay accent, and line gray in a fixed order; center holds `N sessions` and `M completed`; plain labels outside, no invented percentages. | PLANNED. Caption: query, date, scope (one user or all users). |
| CH-07 | Chart 7 — Daily streak window. Source: streak query in the summary path. | Last 30 UTC days from the chosen user, starting today and moving backward. Marks days with at least one completed session and days inside the current streak. | 30 small day cells in a single row or calendar strip. Completed days solid brand-600; streak days get a stronger 2 px border; days outside the streak are dimmed; empty days surface2 with line border; month and day labels below, thinning to avoid overlap. | PLANNED. Caption: user, timezone basis (UTC), date. |
| CH-08 | Chart 8 — Account economy snapshot. Source: `GET /api/stats/summary` account and totals fields. | Compact scorecard for one account: XP, cosmetic currency, wither, trees, trees alive, purchases, current streak, rating. Values only from the summary response. | Equal cards in a 4×2 grid on desktop, 2×4 on narrow. Each card: small uppercase label in muted, large number in ink, no invented target or progress bar. Streak and rating cards each keep their own card. | PLANNED; field shapes CONFIRMED from the summary path and account view. Caption: user, date, endpoint. |
| CH-09 | Chart 9 — 24-hour session timeline. Source: completed sessions with non-null `ended_at` from the stats path. | One chosen day of completed sessions. Verified example: 5-minute session ended 04:43 UTC, so hour 4 is active. Shows which UTC hours had a completed session end. | Horizontal strip of 24 small cells labeled 0 to 23. Active hour solid brand-600; inactive cells surface2 with line border. Label `UTC` on the axis. If local time is used, convert first and label the timezone. | PLANNED. Caption: user, day, timezone, count of completed sessions. |
| CH-10 | Chart 10 — Roadmap dependency graph skeleton. Source: `roadmap_nodes` and `roadmap_dependencies` for one roadmap. | Directed acyclic graph from the real roadmap rows. Node label is node id or title; node phase and step state; edge direction and satisfied or waiting state. If the roadmap has no dependencies, show nodes with no edges; do not draw fake arrows. | Left-to-right topological layout starting from earliest nodes. Rounded node boxes with title and small phase tag; satisfied dependencies solid brand-600 arrows; waiting dependencies dashed accent-500 arrows; waiting nodes outlined dashed; legend bottom-left. | PLANNED. Dependency data was not exercised in UI; service rejects cycles. Caption: goal id and roadmap source. |

## 7. Diagram briefs (DG-01 to DG-20)

These follow the diagram list in `PROJECT_REPORT.md` (appendix C). Draw only what the current code and the December 23, 2026 audit support.

### 7.1 Shared diagram style

- Draw in vector software (draw.io, Figma, or Excalidraw). Export SVG plus 2× PNG. Use a light `surface` background.
- Title top-left: `Figure DG-xx — Title`. Legend bottom-left; keep one legend per diagram, not per node.
- Nodes: rounded rectangles (8–12 px radius), surface fill, 1.5 px line border, 12–14 px sans labels (Montserrat). Client side uses `brand-600` or `ink`; server side uses `brand-600`; external systems (Ollama, SMTP, extension) use `info` blue; reward, XP, and economy nodes use `accent-500`; data stores use a simple box or cylinder in `surface2`.
- Connectors: 1.5 px muted lines with consistent arrowheads. Use 90-degree bends or clean curves. Put the label on the line, not on top of another node.
- Group bands: `surface2` fill with a small `muted` label. No drop shadows, no 3D, no gradients, no clip art, no vendor logos. Use text names for services.
- Mark future or unverified parts with a dashed border and a small `PLANNED` or `UNVERIFIED` tag. Never draw them as current.
- Never use an image model to render diagram text. Generate text-warped diagrams fail review.

### 7.2 Truth notes before drawing

- `14-DOCUMENTATION/Architecture/ARCHITECTURE.md` is older and conflicts with the current runtime: it describes event-driven domain services, PostgreSQL as the database, JWT as future work, React Query/SWR as future work, and CDN hosting (Netlify/Vercel). Status: CONFLICTING. Do not copy it as current.
- Current runtime from code and audit: React 18 + Vite, Tailwind, Zustand, `State/api.js` as the single HTTP boundary, React Router, Three.js/React Three Fiber; Express routes and services; SQLite default with PostgreSQL opt-in; session cookies; local Ollama with built-in fallback; local SMTP; unpacked Chromium extension using local storage; PWA service worker; local Docker stack on port 8090.
- `04-FRONTEND/server/migrate.js` and `04-FRONTEND/server/migrations/postgres/` are the current table source. Older SQL files under `04-FRONTEND/server/data/pg_schema.sql` list legacy names such as `saplings` and `species_catalog`; do not draw from them without checking current migrations.

### 7.3 Diagram list, part 1

| ID | Diagram | What it must show (source of truth) | Layout and look rules | Status |
|---|---|---|---|---|
| DG-01 | Overall system architecture | Four zones left to right. Client: React UI, Zustand stores, `State/api.js`, 3D forest (R3F), PWA service worker, browser extension. Edge: Vite proxy in dev or Nginx proxy in Docker. Server: Express routes, services, security middleware, AI modules, retriever. Data and external: SQLite default / PostgreSQL opt-in, local Ollama, SMTP, `07-AI/Knowledge/knowledge.json`. | Left-to-right layered columns with group bands. One arrow across `State/api.js` to `/api`. Put `local Ollama` and `SMTP` in the external band with `info` blue. Mark remote AI providers and public hosting as `UNVERIFIED` dashed boxes or omit them. | PLANNED. Facts CONFIRMED from code and audit. |
| DG-02 | Application workflow | Main user path: open app → sign in/register → dashboard → choose duration/tree → focus session running (pause/resume or abandon) → complete → XP and tree planted → forest/account. Include the failed/abandoned branch with no tree. Include site-block extension during a session as a note, not a second main path. | Horizontal flow with rounded start and end caps, diamonds for `Paused?`, `Completed?`, and `Abandoned?`. Brand green for the success path, muted gray for the abandon path, clay accent for reward nodes. Keep one page side; split into two rows if needed. | PLANNED. Main path CONFIRMED for 5-minute completion. |
| DG-03 | Use case diagram | Actors: User, Admin, Extension/Browser, AI model (local Ollama), SMTP. System boundary `Timberloop`. Use cases: register/sign in/reset, run focus session, pause/resume/abandon, view forest, buy species, manage goals, generate/view roadmap, chat with coach, manage site rules, ranked duel/leaderboard, settings, export/delete account, admin overview and roles. | Simple stick-figure actors outside the boundary, ovals inside, thin association lines. Place Reward/XP as a small note on the focus use case, not as an actor. Use plain line icons only if needed; no clip art. | PLANNED. Actor roles CONFIRMED from routes and audit. |
| DG-04 | Activity diagram | Focus session lifecycle with swimlanes `User`, `SessionPage`, `API server`, `Database`. Start → create active session → running loop (timer plus optional local face check) → pause/resume or abandon or complete → server validation → reward and tree write or failed close → forest update. | Two or four vertical swimlanes, rounded action boxes, diamonds for user and server decisions. Show parallel client timer and camera check bars inside the client lane. Put a small note: `camera missing or denied stays silent (PARTIAL)`. | PLANNED. Lifecycle CONFIRMED; camera failure PARTIAL. |
| DG-05 | Data Flow Diagram — Level 0 | One process `Timberloop system` in the center. External entities: `User`, `Admin`, `SMTP service`, `Local Ollama model`, `Browser extension`. Flows: credentials and session actions from User; admin actions; email messages; prompts and answers; site rules and session state. | Context style: process circle or rounded box in the center, external entities as rectangles at the edges, labeled arrows with nouns. Do not show data stores at level 0. No crossing arrows; arrange external entities around the center. | PLANNED. Entities CONFIRMED. |
| DG-06 | Data Flow Diagram — Level 1 | Processes: Auth, Focus Sessions, Forest and Rewards, Shop, Goals and Roadmaps, AI Coach, Ranked, Admin, Settings/Site Rules. Data stores: users/accounts, focus_sessions, trees, shop_purchases/cosmetic_purchases, goals/roadmaps/roadmap_nodes, chat, ratings/ranked_matches, audit_events. Flows between them. | Grid of numbered process bubbles or rounded boxes (P1 to P9) with two open-ended data-store bars. Number every flow `F1`, `F2`. Keep the main flows readable: account/session/reward path in the center, coach and ranked on the side, admin below. | PLANNED. Tables CONFIRMED from current migrations. |
| DG-07 | Entity Relationship Diagram | Core entities from current migrations: `users`, `accounts`, `sessions`, `focus_sessions`, `trees`, `shop_purchases`, `cosmetic_purchases`, `goals`, `roadmaps`, `roadmap_nodes`, `roadmap_dependencies`, `ratings`, `ranked_matches`, `chat_conversations`, `chat_messages`, `milestones`, `audit_events`. Show PK/FK and main one-to-many relations: users to sessions, focus_sessions, trees, goals, ratings, chat conversations, purchases. | Crow's-foot notation or plain 1:N labels if the tool lacks crow's foot. One page, max about 14 entities. White entity boxes with brand-600 header strip, PK bold, FK marked. Group auth, focus/forest, learning, social, and economy into light bands. Do not copy legacy `saplings`/`species_catalog` tables without checking current migrations. | PLANNED. Current migration schema source CONFIRMED; verify exact FKs before export. |
| DG-08 | Class diagram (where applicable) | The app is a functional React/JavaScript codebase with little class hierarchy. Do not invent classes. Either mark this diagram `Not applicable` or replace it with a module dependency diagram: Pages → Components → Zustand stores → `State/api.js` → Express routes → services → database service. | If used as a module dependency diagram: clean boxes in layers, arrows pointing inward, one highlighted `State/api.js` boundary. No fake UML attributes and methods. | PLANNED as optional. Skip unless the report rubric requires a class diagram. |
| DG-09 | Component diagram | Components: browser UI (Pages, domain Components, UI primitives), state (Zustand stores, `State/api.js`), service worker/PWA, extension; server (routes, services, security, retriever, AI adapter); data (SQLite/PostgreSQL abstraction); external (Ollama, SMTP). Show interfaces `/api/*` and storage keys for the extension. | Nested or side-by-side component boxes with small component icons drawn as plain rectangles. Show `State/api.js` as the only network boundary and the extension storage as a separate local path, not connected to the API. | PLANNED. Boundaries CONFIRMED from architecture rules. |
| DG-10 | Sequence diagram — authentication | Lifelines: User browser, AuthPage, api.js, Express auth route, database, local SMTP. Flows: register (with or without SMTP verify), login, session cookie set, unverified login 401, logout, forgot/reset token. Show `Set-Cookie` and CSRF handling. | Standard sequence diagram, at most 6 lifelines, activation bars, solid arrows for calls, dashed for returns. Use an `alt` frame for `SMTP configured` versus `no SMTP: auto-verify` and `valid` versus `invalid token`. Keep messages short. | PLANNED. Auth flow CONFIRMED in audit with local SMTP. |

### 7.4 Diagram list, part 2

| ID | Diagram | What it must show (source of truth) | Layout and look rules | Status |
|---|---|---|---|---|
| DG-11 | Sequence diagram — focus session | Lifelines: User, SessionPage, PresenceCam (local MediaPipe), api.js, sessions route/service, database, reward logic. Flow: start → active row → timer running → optional gaze warning or auto-stop → pause/resume → complete or abandon → server validation → XP, seeds, tree insert → response → UI. | Standard sequence diagram with 6–7 lifelines. Put PresenceCam as a local client note (`camera stays on device; no frame leaves the browser`). Show the server check before reward as a self-call box. Add an `alt` for completed versus failed or abandoned. | PLANNED. Flow CONFIRMED for 5-minute session; real webcam use UNVERIFIED. |
| DG-12 | Sequence diagram — AI Coach | Lifelines: User, ChatbotPage, api.js, chat route, coachContext, retriever, Ollama adapter, fallback, database. Flow: question → goal context → retrieval (pgvector → Python lexical → local lexical) → model call (`lfm3-vl:latest`) → fallback on failure or timeout → save conversation → reply. | Sequence diagram, max 8 lifelines. Put model call in a shaded box labeled `local Ollama only`. Short dashed return arrows. Mark the fallback branch with an `alt` frame. Do not draw remote model providers as active. | PLANNED. Chat CONFIRMED with local Ollama and fallback; live retrieval quality not checked in browser (PARTIAL). |
| DG-13 | Focus timer state diagram | States: `IDLE`, `RUNNING`, `PAUSED`, `SHORT_BREAK`, `LONG_BREAK`, `COMPLETED`, `FAILED`/ended. Transitions: start, pause, resume, abandon, timer end, start break, skip break, reset, gaze stop. Note active-session recovery from `/api/session/active` and that pause limit is not enforced. | State machine with rounded state boxes and labeled transition arrows. Use brand green for active/completed states, muted gray for paused/break, danger for failed. Keep one start arrow and one end state ring. Put small notes beside the relevant transition. | PLANNED. Transitions CONFIRMED; pause limit and Zen/mini are not wired or not verified. |
| DG-14 | Tree growth flowchart | Session completion → eligible reward check → tree planted for the focus time with species and growth stage → tree appears in forest and account stats. Show stage order sapling, bush, shrub, small, mature and that a 5-minute completed session produced an oak at stage small with `focus_minutes=5`. Show server trees versus local species inventory note. | Vertical or L-shaped flowchart with diamonds for `Completed?` and `Reward eligible?`. Trees drawn as simple 2D line icons at each stage, not clip art. Put the verified 5-minute example in a small callout box with a `CONFIRMED example` tag. | PLANNED. 5-minute completion and tree row CONFIRMED; full growth curve not exercised. |
| DG-15 | Gamification and reward flowchart | Complete verified session → reward eligibility → XP award (for example 30 XP for 5 minutes) and cosmetic points (for example 10) → tree planting → streak, level, milestones, journey tier → daily cap 300 XP check → ranked rating only for verified duel. Failed or abandoned sessions get no tree or reward. | Flowchart with side branches. Use accent-500 for reward nodes, brand-600 for success, muted gray for no-reward outcomes. Keep the math in plain text labels. Add a footnote that duel settlement currently uses first valid submission. | PLANNED. Rules CONFIRMED from code and audit; partial durations and daily cap not all exercised. |
| DG-16 | Shop purchase flowchart | User selects species → check XP balance → `Unlock` call → server verifies and deducts XP → adds owned species or purchase row → UI toast and unlock reveal. Show insufficient XP branch and idempotent repeat. Show cosmetics as a separate API-only branch. | Simple top-down flowchart with balance diamond and two outcome boxes. Use brand-600 for success, danger for insufficient funds, muted dashed box for `Cosmetic buy/equip: API-only in audit`. Add a note that admin accounts pay normal prices. | PLANNED. Species buy CONFIRMED; cosmetic UI PARTIAL/API-only. |
| DG-17 | AI retrieval workflow | Question → coach context → retriever chain: pgvector embeddings in PostgreSQL → optional Python semantic retriever → local lexical fallback → prompt assembly → local Ollama (`lfm3-vl:latest`) → reply; if model off or slow → built-in fallback → save conversation. Add a note that roadmap generation uses a separate timeout path (server 30 s default, client 60 s, local model about 80 s). | Left-to-right pipeline with three small retriever boxes stacked as fallbacks, a decision diamond for `model available?`, and two reply paths. Use blue for external/model nodes and green for successful output. | PLANNED. Coach and fallback CONFIRMED; retrieval quality not live-checked (PARTIAL); roadmap timeout mismatch documented. |
| DG-18 | Database architecture | `databaseService.js` abstraction with SQLite default file (for example `04-FRONTEND/server/data/timberloop.db`) and PostgreSQL opt-in (`USE_POSTGRES=true`, pgvector/pgvector:pg16 in Docker). Migrations under `server/migrations/postgres/` and `server/migrate.js`. Group tables by domain: accounts/auth, focus/forest, goals/roadmaps, shop/economy, coach/knowledge, ranked, audit/integrity. | Two stacked or side-by-side database boxes with a shared abstraction bar above. Draw tables as small labeled cards inside domain bands; no columns except keys if needed. Use plain cylinder only once; avoid clip art. Label SQLite `default` and PostgreSQL `opt-in`. | PLANNED. SQLite/PostgreSQL split and 114/114 PostgreSQL tests CONFIRMED. |
| DG-19 | Frontend/backend communication | Browser: Pages → Components → Zustand stores → `State/api.js` → HTTP `/api` via Vite proxy (dev) or Nginx proxy (Docker) → Express routes → services → database/external. Show the extension as local-storage-only, not part of the HTTP path. Also show PWA service worker cache for the app shell, not API data. | Four vertical layers with one thick arrow labeled `HTTPS /api`. Request and response shape note: `{ ok, data }` or `{ ok: false, error }`. Keep extension and service worker in side boxes, not inline. | PLANNED. Can be merged with DG-01 if the report has tight space; if merged, keep the network boundary callout. |
| DG-20 | Deployment architecture | Local dev: Vite dev server plus Express on port 3001; one-click local launchers; Docker stack (frontend Nginx, backend, PostgreSQL pgvector) at `127.0.0.1:8090`; optional production Compose file. Client devices: browser/PWA, unpacked extension, local webcam and MediaPipe; local Ollama on host for AI. | Three horizontal bands: `Local dev`, `Docker stack (verified locally)`, `Production hosting (PLANNED, not verified)`. Draw the production band with dashed borders and label it `not verified`. Do not add cloud vendor logos or invented regions. Show ports and service names exactly. | PLANNED. Local dev and Docker stack CONFIRMED; public hosting and PWA install prompt UNVERIFIED. |

Status for all diagrams: PLANNED. Source facts are CONFIRMED from code plus the December 23, 2026 audit unless the row says PARTIAL or UNVERIFIED. Re-check labels against current code before export.

## 8. Existing assets to reuse or review (EX-01 to EX-06)

| ID | Asset and path | How to use it | Status |
|---|---|---|---|
| EX-01 | BrandMark component, `04-FRONTEND/app/src/Components/BrandMark.jsx` | Use the real vector mark on covers, diagrams, and section labels. It is a simple circular tree emblem drawn in `currentColor`. Do not redraw or generate a 3D logo. | CONFIRMED. |
| EX-02 | App icons and favicons, `04-FRONTEND/app/public/icons/` and `public/assets/favicon.svg` | Reuse the existing mark small on the cover or title page if needed. Do not present an icon as a product screenshot. | CONFIRMED. |
| EX-03 | Social card source, `04-FRONTEND/app/src/assets/og-image.svg` | 1200×630 card with the Timberloop name and mark. It uses old cream `#F4EFE3` and older taglines. Refresh it with current tokens before external use, or leave it out of the report. | CONFLICTING with current tokens and copy. |
| EX-04 | Existing captures, `04-FRONTEND/screenshots/`, `04-FRONTEND/audit-shots/`, `04-FRONTEND/audit/baseline/`, `04-FRONTEND/audit/after/`, `04-FRONTEND/audit/tree-sheets/` | Reference only. Many show the cookie banner, empty demo states, or older layouts. Do not insert them into the report as current proof without checking date, route, and data. Prefer the SS list above. | PARTIAL. Do not treat as final evidence. |
| EX-05 | Runtime forest art, `TreeArt.jsx`, `Terrarium.jsx`, `Forest3D.jsx`, `treeMesh.js`, `forestScenery.js` | These are the real app visuals. Capture them in SS-09 to SS-11 and reuse the 2D tree art for CH-02 tiles. Do not replace them with generated tree images. | CONFIRMED as runtime UI. |
| EX-06 | Legacy capture helper, `12-TESTING/scripts/scripts/capture_screenshots.cjs` | Seeds demo data and writes to `docs/final-year-report/screenshots`. Check that its routes and labels still match the current app before use; prefer a fresh capture run that follows Section 5.1. | PARTIAL. Not a guarantee of current UI. |

## 9. Acceptance checklist before any image enters the report

### 9.1 For every image

- [ ] The image matches its brief and figure ID.
- [ ] The caption has: figure number, title, route or source, date, build, environment, and status label.
- [ ] No real personal data, tokens, or third-party emails are visible.
- [ ] The image is not a placeholder, a mock, or a generated screenshot passed off as real.
- [ ] The image is sharp at print size and has no cropped labels or controls.
- [ ] Alt text is written.
- [ ] File name follows Section 2.3, and the output folder has a short README or caption list.

### 9.2 For screenshots

- [ ] Captured from the running app on an isolated database.
- [ ] Cookie banner, onboarding tour, OS notifications, cursor, and browser clutter are absent.
- [ ] Light theme, viewport, and zoom match the other screenshots unless the shot is SS-21 or SS-26.
- [ ] Data is real or clearly labeled as seeded demo data.
- [ ] Partial or unverified features are labeled in the caption.
- [ ] The caption does not claim a longer session than was run, a fair duel settlement, or a working untested control.

### 9.3 For photos

- [ ] One clear light source and direction; shadows agree with it.
- [ ] Contact shadows exist; nothing floats.
- [ ] Materials show real texture (wood grain, paper, leaf veins, ceramic); no plastic finish.
- [ ] No readable text, logos, fake UI, screens, or garbled symbols.
- [ ] No AI-generated people claimed as users, testers, or staff.
- [ ] Color is honest: muted greens, cream, clay; no HDR, neon, or teal-orange grade.
- [ ] Framing is slightly off-center and leaves the planned space for text.
- [ ] Source, photographer, license, and date are recorded, or the caption says `AI-assisted illustration`.
- [ ] Faces, hands, reflections, scale, and background objects pass a zoomed-in inspection.

### 9.4 For charts and diagrams

- [ ] Data comes from the named query, endpoint, or table. Query date and scope are in the caption.
- [ ] Small data is shown honestly; zero rows and empty states are not filled with invented values.
- [ ] Colors come from current tokens; no old palette, gradients, 3D, or drop shadows.
- [ ] Labels are readable at print size and do not overlap.
- [ ] Diagram labels match the current code and audit; planned items are dashed and marked.
- [ ] Exported as SVG plus 2× PNG.

### 9.5 Final rule

If an image fails a check, do not use it. Fix it or drop it. An honest smaller figure is better than a polished image that implies something untrue.

Status: PLANNED. This file is a production list and brief. No new image files have been created yet.

