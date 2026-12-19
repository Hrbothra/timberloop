# Deliverable 17: Testing Strategy

## Overview
A robust testing strategy is essential to ensure TIMBERLOOP’s correctness, security, performance, and maintainability. This document defines the types of tests, their scope, tools, and execution cadence. The strategy supports the phased implementation roadmap, enabling confidence when refactoring or adding features.

## Testing Pyramid (Guideline)
```
          UI / End‑to‑End (E2E)
                 |
          Integration / Contract
                 |
                 Unit (most numerous)
```
- Aim for ~70% unit, 20% integration/contract, 10% E2E.
- Prioritize tests that give the highest confidence per effort (e.g., service layer tests, API contracts).

## Test Types & Scope

### 1. Unit Tests
- **Purpose**: Validate individual functions, methods, or classes in isolation.
- **Scope**:
  - Service layer methods (e.g., `PointsService.award`, `SessionService.validateTransition`).
  - Utilities (e.g., `clampInt`, validation helpers).
  - Redux‑like logic (if any pure reducers).
  - Event handlers (ensure they emit correct events).
- **Tools**:
  - Vitest (or Jest) – fast, ESM native, compatible with Vue/React.
  - Mocking: `vi.mock` for dependencies (db, external APIs).
  - Snapshot testing for pure functions returning complex objects (optional).
- **Coverage Goal**: ≥80% overall, ≥90% for critical services (auth, session, points, forest, achievement).
- **Execution**: On every commit (pre‑push) and in CI on each pull request.

### 2. Integration Tests
- **Purpose**: Verify that multiple components work together correctly (e.g., service + db, API controller + service).
- **Scope**:
  - Service‑database interactions (using a test PostgreSQL instance or transaction rollback).
  - API endpoint behavior (request → controller → service → db → response) – also called contract tests.
  - Event flow: verify that emitting an event triggers the expected handler(s).
  - Authentication flows (login → token validation → protected endpoint).
- **Tools**:
  - Vitest with `supertest` for API endpoint testing.
  - Test PostgreSQL database spun up via Docker in CI (or use an in‑memory SQLite for faster unit‑style integration, but prefer PostgreSQL parity).
  - `testcontainers`‑like approach if needed.
- **Execution**: In CI on each pull request; also run nightly against a staging‑like DB.

### 3. Contract Tests (API)
- **Purpose**: Ensure the API contract (Deliverable 6) is respected and that backend and frontend expectations remain aligned.
- **Scope**:
  - Request/response schemas, status codes, error formats.
  - Versioning (if introduced).
  - Security headers presence.
- **Tools**:
  - `pact` or `dredd` for contract testing; alternatively, write explicit tests that validate JSON schemas using `ajv` or `zod`.
  - Can be combined with integration tests.
- **Execution**: In CI; also useful for generating mock servers for frontend development.

### 4. UI / Component Tests
- **Purpose**: Validate rendering, user interactions, and state updates of React components in isolation.
- **Scope**:
  - Individual components (e.g., `SessionTimer.jsx`, `ForestTree.jsx`).
  - Forms with validation.
  - Modal dialogs and toast notifications.
- **Tools**:
  - React Testing Library (RTL) with Vitest.
  - `jest-dom` for assertions.
  - Mock API calls via `msw` (Mock Service Worker) or manual mocks.
- **Execution**: On each commit; part of unit test suite.

### 5. End‑to‑End (E2E) Tests
- **Purpose**: Validate critical user journeys from the UI through the API to the database.
- **Scope**:
  - Full login → start session → complete session → verify points and forest update.
  - Goal creation → roadmap generation → approval → link session → node completion.
  - Shop purchase → points deduction → item unlock.
  - AI Coach conversation → receipt of suggestion.
  - Streak increment over multiple days (mock time).
- **Tools**:
  - Cypress (preferred) or Playwright.
  - Test against a deployed staging environment (docker‑compose) or use `cypress-react-unit-test` for hybrid.
  - Use `cypress-session` to persist login.
  - Mock time with `cypress-clock` for streak tests.
- **Execution**: Nightly against staging; on demand before releases. Keep suite relatively small (<15 critical flows) to maintain speed.

### 6. Performance Tests
- **Purpose**: Ensure response times, throughput, and resource usage meet budgets.
- **Scope**:
  - API latency under concurrent load (e.g., 50‑100 simultaneous session completions).
  - Forest rendering time (initial load and per‑tree addition).
  - Bundle size (JS/CSS) and load time.
- **Tools**:
  - k6 or Artillery for load testing APIs.
  - Lighthouse (CI‑integrated) for performance audits of built assets.
  - Bundle analysis (`rollup-plugin-visualizer` or `webpack-bundle-analyzer`).
  - BrowserStack/Local device lab for real‑device performance (optional).
- **Execution**: Weekly against staging; before major releases.

### 7. Security Tests
- **Purpose**: Verify that security controls are effective and no obvious vulnerabilities exist.
- **Scope**:
  - Authentication bypass attempts.
  - CSRF token validation.
  - Input validation (SQLi, XSS payloads).
  - Rate limiting effectiveness.
  - Security headers presence.
  - Dependency vulnerabilities.
- **Tools**:
  - OWASP ZAP (automated scan) in CI or nightly.
  - `npm audit` and `Dependabot` alerts.
  - Custom scripts to try common payloads (e.g., `' OR 1=1--`) and expect sanitization/error.
  - Secure headers checker (e.g., `secure-headers` package).
- **Execution**: ZAP scan nightly; `npm audit` on each push; manual pentest before major release.

### 8. Smoke / Sanity Tests
- **Purpose**: Quick verification that the system is usable after a deploy.
- **Scope**:
  - Health endpoint returns `ok`.
  - Login works with test credentials.
  - One session can be started and completed.
  - Forest loads without error.
- **Tools**: Simple shell script or Cypress smoke test.
- **Execution**: On every deploy to staging/production (canary).

## Test Data & Environment
- **Test Database**: Separate PostgreSQL schema (or database) for testing; reset before each test suite (use transactions or truncate).
- **Test Users**: Factory‑generated users with known passwords (hashed in fixtures).
- **Mock Time**: Use libraries like `lolex` (for Jest/Vitest) or built‑in date mocking to control `now()` for streak and daily cap tests.
- **External Services**: Mock the OmniRoute/LLM endpoint with `msw` or `nock`; simulate success, failure, and latency.
- **File Uploads**: Use temporary directories; validate file type and size in tests.

## Coverage & Quality Gates
- **Unit Test Coverage**: Enforced ≥80% overall via CI (nyc, c8, or vitest `--coverage`).
- **No New Warnings**: ESLint must pass with zero errors.
- **Security Scan**: Must not introduce new high‑severity vulnerabilities (per `npm audit`).
- **Build Success**: Must produce production‑ready bundles (<150KB gzipped JS, <50KB gzipped CSS).
- **E2E Pass Rate**: 100% of critical flows must pass on staging before release.

## Test Execution Cadence
| Trigger | Tests Run |
|---------|-----------|
| `git push` / PR | Unit, UI component, lint, build, security (`npm audit`) |
| Nightly (scheduled) | Integration, contract, E2E smoke, performance lite, ZAP scan |
| Pre‑Release | Full test suite (unit, integration, UI, E2E, performance, security) |
| On Demand (e.g., after major refactor) | Targeted test suites + exploratory testing |

## Test Maintenance
- **Test Ownership**: Each service or feature team owns its tests.
- **Test Naming**: Use descriptive names: `should award points when session completed and under daily cap`.
- **Test Isolation**: Ensure tests do not leave side effects (clean DB, clear mocks).
- **Updating Tests**: When specifications change, update tests first (TDD‑like) before implementing code.
- **Flaky Tests**: Investigate and fix promptly; quarantine if needed temporarily.

## Example Test Suite Layout
```
/src
  /services
    __tests__/
      pointsService.test.js
      sessionService.test.js
  /controllers
    __tests__/
      authController.test.js
  /components
    __tests__/
      SessionTimer.test.jsx
      ForestTree.test.jsx
  /api
    __tests__/
      auth.routes.test.js
      session.routes.test.js
  /cypress/
    e2e/
      login-session-forest.cy.js
      goal-roadmap-shop.cy.js
      ai-coach.cy.js
  /tests/
    performance/
      load.test.k6.js
    security/
      zap-scan.js
```

## Tools Summary
| Purpose | Tool |
|---------|------|
| Unit/UI/Component | Vitest + React Testing Library |
| Mocking (API, Timers) | MSW, lolex |
| Integration/Contract | Supertest + Vitest |
| E2E | Cypress (or Playwright) |
| Performance | k6, Artillery, Lighthouse |
| Security Scan | OWASP ZAP, npm audit |
| Code Quality | ESLint, Prettier |
| Coverage | c8 / vitest --coverage |
| CI/CD | GitHub Actions (or similar) |

## Conclusion
By following this testing strategy, TIMBERLOOP will achieve high confidence in correctness, resilience to regressions, and readiness for production. The strategy scales with the project: early phases emphasize unit and contract tests; later phases add richer integration, E2E, and performance tests as features stabilize.

---
*Execute this strategy continuously to protect the project’s quality and deliver a reliable, secure, and engaging user experience.*