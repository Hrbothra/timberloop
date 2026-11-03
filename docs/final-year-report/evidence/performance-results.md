# Performance Results

## Conditions

Windows workspace; Node v26.11.1 shown by test runner; local Vite build; no production network/CDN; no browser or GPU profiler. Date: 2026-11-03.

| Measure | Result | Method/limitation |
|---|---:|---|
| Production build | 16.30 s | `npm run build`; build time is not page-load latency. |
| Modules transformed | 1,088 | Vite output. |
| Main JS | 375.96 kB; 122.03 kB gzip | Vite output. |
| Forest chunk | 847.80 kB; 228.69 kB gzip | Vite output; warning above 500 kB. |
| Main CSS | 73.91 kB; 12.22 kB gzip | Vite output. |
| Total `dist` footprint | 7,480,486 B / about 7.13 MiB | Includes fonts, source maps and static assets. |
| Health latency | 9.488 ms, HTTP 200 | A single localhost curl returned this value, but an already-running service briefly occupied the same port during probing; provenance is insufficient for a reportable application latency claim. Treat as diagnostic only. |
| Browser page/forest performance | UNKNOWN | No permitted browser-profiler run/trace collected. |
| CPU/RAM | UNKNOWN | No profiler collected. |

The isolated startup log reported the Python retriever unavailable; therefore no coach latency is reported. Suggested next measurement: Chrome trace/Lighthouse on a production preview, R3F frame-time capture with representative forest counts, and repeated API percentiles after a warm-up on an exclusive port.
