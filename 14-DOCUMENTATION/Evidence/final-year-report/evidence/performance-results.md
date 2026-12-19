# Performance Results & Telemetry Benchmark

## 1. Test Environment & Measurement Conditions

- **Operating System**: Windows 11 Enterprise (x64)
- **Runtime**: Node.js v26.11.1, npm v10.9.0
- **Database Engine**: SQLite 3 (Node.js `node:sqlite` `DatabaseSync`) with WAL journal mode (`PRAGMA journal_mode = WAL`, `PRAGMA busy_timeout = 5000`)
- **Web Server**: Express 4.21.2 on `http://localhost:3001`
- **Frontend Server**: Vite v5.4.21 preview on `http://localhost:5173`
- **Measurement Date**: 2026-11-03
- **Benchmarking Protocol**: Sequential HTTP client sampling with microsecond-resolution hardware monotonic timer (`process.hrtime.bigint()`), 100 iterations per target endpoint following warm-up.

---

## 2. API Response Latency Benchmarks (Empirical)

All latencies measured over 100 consecutive requests to the active local server instance.

| Endpoint | Method | Auth Required | Iterations | Min (ms) | Mean (ms) | p50 Median (ms) | p95 (ms) | Max (ms) | Status Code |
|---|---|---|---:|---:|---:|---:|---:|---:|---:|
| `/api/health` | GET | None | 100 | 0.29 | 0.79 | 0.48 | 1.13 | 24.66 | 200 OK |
| `/api/goals` | GET | Bearer Token / Cookie | 100 | 0.43 | 0.60 | 0.57 | 0.84 | 1.17 | 200 OK |
| `/api/shop/catalog` | GET | None | 100 | 0.23 | 0.40 | 0.33 | 0.54 | 5.19 | 200 OK |

### Key Latency Observations
1. **Sub-millisecond Median Latency**: Both unauthenticated health probes and authenticated database queries resolve with a median response time under `0.60 ms`.
2. **Database Query Efficiency**: `/api/goals` performs session resolution, token hash comparison, user retrieval, and an indexed SQL query (`SELECT * FROM goals WHERE user_id = ? ORDER BY priority DESC`), achieving p95 latency of `0.84 ms`.
3. **P95 Predictability**: Across all tested endpoints, 95% of requests complete in `<= 1.13 ms`, demonstrating stable SQLite in-memory page caching without GC pause interference.

---

## 3. Server Process Memory & Resource Footprint

Measurements captured from Node.js V8 runtime engine during active request processing:

| Metric | Raw Bytes | Megabytes (MiB) | Description |
|---|---:|---:|---|
| **Process RSS** | 59,068,416 B | ~56.33 MiB | Total resident set size in physical RAM |
| **V8 Total Heap** | 6,164,480 B | ~5.88 MiB | Memory allocated by V8 for JavaScript heap |
| **V8 Used Heap** | 5,439,272 B | ~5.19 MiB | Memory actively occupied by JS objects |
| **External Memory** | 2,103,845 B | ~2.01 MiB | C++ memory bound to JS objects (e.g. SQLite handles) |
| **ArrayBuffers** | 138,123 B | ~0.13 MiB | Raw buffer allocations |

**Resource Assessment Note**: The total memory footprint remains below `65 MiB` under baseline operating conditions, confirming high feasibility for deployment on low-cost entry-tier cloud instances (e.g. AWS t4g.nano, Fly.io 256MB micro-VMs, or Raspberry Pi single-board computers).

---

## 4. Frontend Production Asset Footprint (Vite 5 Build)

Command: `npm run build --prefix 04-FRONTEND`
- **Modules Transformed**: 1,097
- **Total Build Time**: 7.25 seconds
- **Total Distribution Directory Footprint**: 7.48 MB (including web fonts, icons, code-split chunks, and `.map` debugging symbols)

### Bundle Composition Table

| Artifact Chunk | Uncompressed Size | Gzipped Size | Purpose / Category |
|---|---:|---:|---|
| `dist/assets/index-BR2WMML8.js` | 383.18 kB | 123.95 kB | Core Application Runtime, React, Zustand, Routing |
| `dist/assets/ForestPage-CEsdQPhR.js` | 848.55 kB | 228.88 kB | 3D Canvas, Three.js, React Three Fiber (lazy-loaded) |
| `dist/assets/AccountPage-BgEqNu8h.js` | 23.55 kB | 6.79 kB | Account Settings & Profile management |
| `dist/assets/SessionPage-CnQOGPCa.js` | 20.50 kB | 6.71 kB | Focus Timer & session controls |
| `dist/assets/RoadmapPage-ymydoUld.js` | 18.90 kB | 5.63 kB | Interactive Roadmap DAG view & milestone nodes |
| `dist/assets/DashboardPage-DN17rxuk.js` | 14.50 kB | 3.44 kB | Executive Dashboard overview |
| `dist/assets/GoalsPage-Bb8K3zg5.js` | 13.44 kB | 4.48 kB | Goals management & CRUD modals |
| `dist/assets/ChatbotPage-LNXyjal_.js` | 10.93 kB | 3.50 kB | AI Coach conversation stream |
| `dist/assets/SettingsPage-Ct8bk1X4.js` | 10.92 kB | 3.82 kB | Client preferences & theme toggle |
| `dist/assets/ShopPage-DRz_QlZC.js` | 7.51 kB | 2.66 kB | Species unlock shop |
| `dist/assets/index-CrsAnRqH.css` | 79.02 kB | 12.84 kB | Tailwind CSS global styling |

### Chunk Optimization Analysis
- **Code Splitting**: The largest bundle chunk (`ForestPage` at 848.55 kB) is dynamically imported (`React.lazy()`). Initial page loads for `/dashboard`, `/session`, and `/goals` download only `index.js` (~124 kB gzipped) + page-specific chunks (~4 kB gzipped), ensuring fast First Contentful Paint (FCP) on mobile networks.
- **Three.js Isolation**: The 3D rendering pipeline is entirely decoupled from the core productivity timer; non-3D routes incur zero WebGL parsing or shader compilation overhead.
