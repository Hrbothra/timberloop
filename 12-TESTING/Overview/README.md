# Tests — Timberloop / Focus Forge

Evidence-based test infrastructure. Every suite here runs for real; nothing
is aspirational. Last full green run: `bash 12-TESTING/run-all.sh` →
**ALL SUITES PASSED**.

## Quick start

```bash
# One command: boots API + Vite, runs everything, tears down.
# Prereq: docker Postgres up (`docker start focus-forge-postgres`).
cd 04-FRONTEND
npm run test:all

# Skip the slow suites during iteration:
bash ../12-TESTING/run-all.sh --skip-build --skip-browser
```

## Suites

| Suite | Command | What it proves |
|---|---|---|
| **Unit/integration** | `cd 04-FRONTEND/server && npx vitest run` | Embedding provider contract (384 dims, deterministic, unit-norm, malformed rejection) + pgvector retrieval (exact/loose/unrelated/empty/long queries, top-K, threshold, cache, latency, backend=pgvector) |
| **Smoke** | `cd 04-FRONTEND && npm run test:smoke` | Store integration: auth flow, session lifecycle, reward economy, tree planting, shop (26 checks) |
| **Lint gate** | `cd 04-FRONTEND/server && npx eslint "**/*.js" --max-warnings 0` | Static analysis incl. security plugin (flat config, ESLint 9) |
| **API journey** | `npm run test:api` | 17-check HTTP journey: register→login→session→stats→forest→shop→chat (grounded), plus adversarial probes: unauthenticated 401, cross-user 404, injection probe, malformed id 400, oversized 413, health-after-abuse |
| **Retrieval quality** | `npm run test:eval` | MRR@5 / Hit@5 of the hybrid pgvector pipeline on the 96-case eval set (baseline: python lexical 0.389) |
| **Production build** | `npm run build` | Vite production bundle compiles |
| **Browser E2E** | `npm run test:e2e` | Real Chromium via Playwright: register via UI, dashboard, session lifecycle over same-origin API, grounded coach reply in the real chat UI, unauthenticated rejection — **fails on any console error or failed request** |

## Layout

```
12-TESTING/
├── run-all.sh                 # umbrella runner (exit code = CI signal)
├── Integration/api-journey.sh # HTTP API journey + security probes
├── E2E/browser-qa.mjs         # Playwright browser QA
├── Performance/eval-mrr.mjs   # retrieval quality eval (MRR/Hit@5)
├── E2E, Integration, Unit...  # older per-feature specs (see stub note below)
└── README.md                  # this file
```

## Windows notes

- The journey script normalizes MSYS paths via `cygpath -m` — bash/curl
  accept `/d/...` but Windows `node.exe` resolves it to `D:\d\...`.
- `run-all.sh` keeps its scratch in `<repo>/.qa-run` (not `/tmp`) for the
  same reason; it is cleaned up on success.
- Playwright browsers: `cd 04-FRONTEND && npx playwright install chromium`.

## Known gaps

- The pre-existing per-feature spec folders (`Unit/`, `Test-Cases/`,
  `UI/`, older `E2E/` scripts) are unexecuted documentation, not wired into
  `run-all.sh`. Promote cases into the wired suites as they get implemented.
- `eval-mrr.mjs` is informational (does not fail the run); wire a
  regression threshold once the baseline is stable across machines.
