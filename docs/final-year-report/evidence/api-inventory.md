# API Inventory and Data Interactions

| Area | Operations | Primary persistence | Status |
|---|---|---|---|
| Health | `GET /api/health` | SQLite health/retriever metrics | VERIFIED (200 local probe) |
| Auth | register, login | `users`, `accounts`, `sessions`, `auth_attempts`, `audit_events` | IMPLEMENTED |
| User | `GET /api/user/me` | `users`, `accounts` | IMPLEMENTED |
| Sessions | active, by ID, start, complete, fail | `focus_sessions`, `accounts`, `trees`, `audit_events`, `integrity_events` | IMPLEMENTED |
| Forest | list, plant | `trees`, `accounts`, `audit_events` | IMPLEMENTED |
| Shop | inventory, catalog, buy | `shop_purchases`, `accounts`, `audit_events` | IMPLEMENTED |
| Ranked | leaderboard, match | `ratings`, `ranked_matches`, `accounts` | IMPLEMENTED |
| Chat | create/list/get conversation, message | `chat_conversations`, `chat_messages`, `knowledge_embeddings` | PARTIAL (provider/retriever unavailable in probe) |
| Webcam | verify | `integrity_events` where applicable | PROTOTYPE |
| Statistics | summary, daily | derived from sessions/trees/accounts | IMPLEMENTED |
| Offline | replay session | `offline_sync_logs` and focus data | PARTIAL |
| Monk Mode | config read/write, enforce | `monk_mode_configs` | PARTIAL |
| Audit | trail | `audit_events` | IMPLEMENTED |

The fresh declaration scan found 32 Express method declarations. Four early POST declarations (`/api/forest`, `/api/ranked`, `/api/chat`, `/api/shop`) attach route-specific middleware and do not provide a resource response on their own. The table lists 28 material resource operations.
