# Forest Forge — Change Log & Team Notes

This file records implementation changes, the concepts used, and why each change exists. It also captures agreed follow-up requirements so future work stays aligned.

## 2026-09-07 — Domain foundation started

### Added: `package.json`

- **What changed:** Added a minimal Node package definition with ES module support and `npm test` / `npm run test:watch` scripts.
- **Concept applied:** Small, framework-independent test harness before a larger frontend migration.
- **Why:** The existing project is a static HTML/CSS/JavaScript prototype with no build or test command. A repeatable test entry point lets the team validate domain behavior before introducing React/Next.js and server infrastructure.
- **Current status:** The package is intentionally minimal; production dependencies and framework configuration are not installed yet.

### Added: `src/domain/focus.js`

- **What changed:** Added a framework-independent focus-session state machine in plain ES modules.
- **Concepts applied:**
  - Task-first invariant: a session cannot be created without a task.
  - Server-authoritative shape: timestamps and terminal outcomes are explicit fields.
  - State transitions: `running`, `paused`, `completed`, and `failed`.
  - Strict-but-recoverable policy: bounded pause count/duration and explicit failure reasons.
  - Clock-anomaly handling: backwards time cannot grant focus credit.
  - Pomodoro baseline: 25-minute focus, 5-minute short break, 15-minute long break after four cycles.
- **Why:** The future API, browser client, and later browser extension must share one deterministic policy instead of duplicating timer rules in DOM code.

### Added: `src/domain/tasks.js`

- **What changed:** Added task creation, validation, focus-minute tracking, explicit completion/archive transitions, and timezone-aware planned focus blocks.
- **Concepts applied:**
  - Explicit task statuses rather than implicit UI state.
  - Manual completion: tracked focus time does not silently complete a task.
  - Timezone-aware planning using IANA timezone names.
  - One-level parent reference validation at the domain boundary.
- **Why:** The first deep product release is task-first and includes a full planning workspace. Keeping task rules outside the current `app.js` makes them reusable by a future API and multiple clients.

### Added: `src/domain/rewards.js`

- **What changed:** Added focus reward calculation and recoverable forest consequence handling.
- **Concepts applied:**
  - Full, partial, and no-reward eligibility bands.
  - XP and cosmetic currency are separate from competitive score.
  - Temporary wither is capped and never destroys a tree.
  - Successful focus repairs wither.
- **Why:** The economy must feel strategic while avoiding pay-to-win competition and permanent loss. Competitive scoring is deliberately zero in this first foundation until ranking rules are approved.

### Added: `src/domain/events.js`

- **What changed:** Added immutable, versioned domain events and deterministic focus-outcome event generation.
- **Concepts applied:**
  - Append-only event records.
  - Aggregate type/id and idempotency keys.
  - Deep-freezing payloads to prevent accidental mutation.
  - Separate events for session start, terminal outcome, task minutes, and forest rewards.
- **Why:** Future ranked seasons, friend challenges, team leagues, audits, and analytics need trustworthy historical facts. Events also provide a migration seam from the local prototype to a server-authoritative backend.

### Added: `test/domain.test.js`

- **What changed:** Added Node tests for the task-first invariant, completion, pause/resume, pause timeout, clock rollback, early end, reward separation, recoverable wither, task tracking, timezone-aware planning, event immutability, and deterministic event lists.
- **Concept applied:** Behavior-first testing around business invariants rather than DOM snapshots.
- **Why:** These rules are high-impact and must remain stable while the current static UI is migrated to a production architecture.
- **Verification note:** The first test run reported 12 passing tests and 1 failing pause/resume assertion. The assertion was corrected to account for the paused interval, but the follow-up test command was interrupted/rejected, so the final suite status is still unverified.

## Follow-up product and UX requirements — not implemented yet

These are recorded from the latest product direction and should be planned before the next implementation pass:

- Custom 404 page.
- A clear above-the-fold CTA on public/marketing pages.
- A unique meta title per page.
- A unique meta description per page.
- Open Graph image and social sharing metadata.
- `sitemap.xml`.
- `robots.txt`.
- Thank-you page.
- Terms page.
- Privacy policy page.
- Cookie consent banner.
- Analytics installation with consent-aware loading where required.
- Complete favicon set and web manifest icons.
- Alt text for every meaningful image; decorative images must be explicitly marked decorative.
- Responsive mobile breakpoints.
- Sticky mobile CTA where it supports the primary conversion/action without obscuring content.
- Loading states for navigation, data fetches, mutations, and focus-session transitions.
- Form error, validation, submission, and recovery states.
- Clean color themes; avoid unnecessary gradients, excessive scroll effects, hero-copy bloat, and neon backgrounds.
- Use only a browser-safe/public database key on the client. Never expose a service-role/admin key; privileged database operations must stay server-side.

## Implementation guidance for the next pass

- Treat SEO metadata, error pages, legal pages, consent, analytics, accessibility, and responsive behavior as shared application infrastructure rather than page-by-page afterthoughts.
- Define the analytics event taxonomy and consent behavior before wiring a provider.
- Keep the public database key in an environment variable and enforce row-level authorization/server validation; “public” must not mean “unrestricted.”
- Do not ship the deferred social competition or browser-blocking UI until the core task/focus/forest journey is stable, but preserve the immutable event contract.
