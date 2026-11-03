# Code Conventions — Focus Forge

> **Standing reference.** Every contributor — human or AI — must follow these rules without exception.
> Source of truth: Section 4 of the project specification prompt.
> Last updated: 2026-09-10

---

## 1. HTML Section Structure (non-negotiable)

The main HTML body **must** be organised as a series of distinct `<section>` elements — one per logical page area.

### Rule
```html
<!-- ✅ CORRECT — each distinct area is its own <section> with an identifying comment -->
<body>
  <nav><!-- structural chrome — lives outside sections --></nav>

  <!-- ── SECTION: Hero / Landing ── -->
  <section id="hero" aria-label="Hero">
    <!-- ... -->
  </section>

  <!-- ── SECTION: Active Session Timer ── -->
  <section id="session" aria-label="Focus Session">
    <!-- ... -->
  </section>

  <footer><!-- structural chrome — lives outside sections --></footer>
</body>
```

```html
<!-- ❌ WRONG — undifferentiated divs with no sectioning or comments -->
<body>
  <div class="wrapper">
    <div class="hero">...</div>
    <div class="timer">...</div>
  </div>
</body>
```

### Exceptions — structural chrome
The following live **outside** the sectioned content:
- `<nav>` / `<header>` — top navigation bar
- `<aside>` — sidebar (if present)
- `<footer>` — site-wide footer

### Section ID naming convention
- IDs use **kebab-case** and describe the page area, not a component: `id="focus-session"`, `id="personal-forest"`, `id="leaderboard"`.

---

## 2. Section Comments (non-negotiable)

Every `<section>` must carry an identifying comment **immediately above it**, using this exact format:

```html
<!-- ── SECTION: <Human-readable purpose> ── -->
<section id="..." aria-label="...">
```

This applies equally to JSX inside React components — use `{/* ── SECTION: ... ── */}` comments.

---

## 3. Component Naming

| Thing | Convention | Example |
|---|---|---|
| React components | `PascalCase` | `TreeDisplay`, `SessionTimer` |
| Files (components) | Match component name | `TreeDisplay.jsx` |
| CSS / Tailwind utility classes | Tailwind utilities preferred over custom class names | — |
| Custom CSS classes (when needed) | `kebab-case` with `ff-` prefix | `ff-tree-container` |
| JS/JSX variables | `camelCase` | `sessionDuration`, `isWithered` |
| Constants | `SCREAMING_SNAKE_CASE` | `MAX_SESSION_MINUTES` |
| Zustand stores | `use<Domain>Store` | `useSessionStore`, `useForestStore` |

---

## 4. Folder Placement

All source code **must** respect the mandatory project folder structure (Section 2 of the spec). Key mappings:

| Code type | Folder |
|---|---|
| React page components | `04-FRONTEND/Pages/` |
| Reusable UI components | `04-FRONTEND/Components/` |
| Zustand stores | `04-FRONTEND/State/` |
| Custom React hooks | `04-FRONTEND/Hooks/` |
| Utility / helper functions | `04-FRONTEND/Utils/` |
| Global CSS | `04-FRONTEND/CSS/` |
| Backend API routes | `05-BACKEND/API/` |
| Business logic | `05-BACKEND/Business-Logic/` |
| Database models | `06-DATABASE/Models/` |
| Chatbot prompts | `07-AI/Prompts/` |

Do **not** create files outside these folders without updating this rule book and the architecture overview.

---

## 5. Brand-Name Tokens

The working name "Focus Forge" is a placeholder. **Every** user-facing string, meta tag, document title, or config value that embeds the brand name must be:
1. Placed in a central config / constants file, or
2. Marked with the comment `// FOCUS-FORGE-BRAND` inline.

This makes a global rename a single-pass find-replace, not a scattered hunt.

---

## 6. TODO Discipline

Use structured TODO comments rather than free-form text:

```js
// TODO(product): confirm ranked-mode matchmaking formula with product owner
// TODO(tbd): webcam data retention period — see open-questions.md §3
// TODO(privacy): webcam consent flow must gate this call
```

Tags: `product`, `tbd`, `privacy`, `security`, `performance`, `accessibility`.

---

## 7. Privacy & Security Guards

Any code that touches:
- Webcam / microphone access
- Session recordings or logs
- Auth tokens / credentials
- Personally identifiable data (username, email, ranked stats)

…must include a comment citing which Section 7 constraint it satisfies, and must never log sensitive values to the console.

---

## 8. Status vs. Narrative Framing

**Never** write "feature X is working" in code comments or commit messages unless it is actually working and has passed basic QA. Narrative framing (for stakeholders/reports) belongs in `01-REPORT-DATA/` only. Actual build status is in `13-DOCUMENTATION/Changelog/feature-status.md`.
