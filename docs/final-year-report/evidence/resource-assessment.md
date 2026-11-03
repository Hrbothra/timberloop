# Resource Assessment

## Measured storage snapshot

| Item | Size | Interpretation |
|---|---:|---|
| PostgreSQL main DB | Not measured | Requires active PostgreSQL instance. |
| PostgreSQL sidecars | Not measured | WAL/checkpoint behavior depends on pg configuration. |
| Application code (`dist`) | 7,480,486 B / about 7.13 MiB | Frontend production build only. |

Storage must be calculated from retained sessions, messages, audit logs, media/frame policy, backups and WAL/checkpoint behavior. No concurrent-user claim is made.

## Planning scenarios (ESTIMATED)

| Scenario | CPU/RAM | Storage/network | Assumptions and uncertainty |
|---|---|---|---|
| Minimum local development | 2 cores, 4 GiB RAM | 2 GiB free disk; localhost | Node, Vite, PostgreSQL, browser and source maps; depends heavily on browser/IDE. |
| Small deployment | 2 vCPU, 4-8 GiB RAM | 20-50 GiB persistent disk; CDN/object cache recommended | Single Node/PostgreSQL instance, backups and log retention; no concurrency guarantee. |
| Growth-oriented deployment | 4+ vCPU app tier, 8-16 GiB RAM, managed relational DB/object storage | Start 100 GiB+ with monitoring/retention | Requires load testing, horizontal design, backup RPO/RTO and model-provider sizing before capacity commitments. |

Method: scenarios are operational starting points, not benchmark-derived capacity. Storage must be calculated from retained sessions, messages, audit logs, media/frame policy, backups and WAL/checkpoint behavior. No concurrent-user claim is made.