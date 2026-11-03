# Focus Forge — CI/CD Pipeline & Supply Chain Security

> **Focus Forge DevOps**  
> **Component:** Continuous Integration & Delivery Automation

---

## 1. Pipeline Overview

The CI pipeline is automated via GitHub Actions in `.github/workflows/ci.yml`. It runs automatically on every pull request and push targeting the `main` branch.

The pipeline enforces three parallel and sequential quality gates:

```
                  ┌──────────────────────────────────────────────┐
                  │          Pull Request / Push to Main         │
                  └──────────────────────┬───────────────────────┘
                                         │
                 ┌───────────────────────┴───────────────────────┐
                 ▼                                               ▼
  ┌──────────────────────────────┐                ┌──────────────────────────────┐
  │     frontend-verification    │                │     backend-verification     │
  │   - npm ci                   │                │   - npm ci                   │
  │   - ESLint                   │                │   - Prettier check           │
  │   - Smoke / Unit Tests       │                │   - ESLint                   │
  │   - Production Vite Build    │                │   - Syntax Build Check       │
  │                              │                │   - 25 Node.js Unit Tests    │
  └──────────────┬───────────────┘                └──────────────┬───────────────┘
                 │                                               │
                 └───────────────────────┬───────────────────────┘
                                         │ Both must pass
                                         ▼
                  ┌──────────────────────────────────────────────┐
                  │     docker-and-infrastructure-validation     │
                  │   - docker compose config (dev & prod)       │
                  │   - Build frontend Docker image (Nginx)      │
                  │   - Build backend Docker image (Node.js)     │
                  └──────────────────────────────────────────────┘
```

---

## 2. Supply-Chain Security & Integrity

* **Least-Privilege Token Permissions**:
  * The workflow specifies top-level `permissions: contents: read`. This revokes default write permissions on repository contents, issues, and pull requests, preventing unauthorized modifications from compromised dependencies or pull requests from forks.
* **Immutable Action Pinning**:
  * Every third-party GitHub Action is pinned to an immutable, full-length Git commit SHA with a human-readable version comment:
    * `actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2`
    * `actions/setup-node@1d0ff469b62b6d0ad9b0af0fb3b1e40be53ce9b9 # v4.2.0`
  * This protects against upstream tag hijacking and mutable tag poisoning.
* **Hermetic Dependency Installation**:
  * Builds utilize `npm ci` strictly against tracked `package-lock.json` files, preventing non-deterministic version resolution during CI builds.

---

## 3. Recommended Branch Protection Rules

For the GitHub repository settings:

1. **Require status checks to pass before merging**:
   - `Build & Test Frontend`
   - `Build, Lint & Test Backend`
   - `Validate Dockerfiles & Compose Configurations`
2. **Require branches to be up to date before merging**.
3. **Do not allow bypassing the above settings**.
