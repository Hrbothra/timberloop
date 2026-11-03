# Screenshot Inventory

37 screenshots captured from `04-FRONTEND/audit-shots/` using anonymised demo data. No real email addresses, passwords, tokens, or personal information are exposed.

| ID | File | Screen | State |
|---|---|---|---|
| SS-01 | `audit-shots/02-login.png` | Login screen | Sanitised account form; no real credentials. |
| SS-02 | `audit-shots/04-dashboard.png` | Dashboard | Signed-in view with demo data. |
| SS-03 | `audit-shots/05-session.png` | Active session | 25-minute session in progress. |
| SS-04 | `audit-shots/19-session-running.png` | Session running | Timer active, focus in progress. |
| SS-05 | `audit-shots/06-forest.png` | Forest | Multiple tree stages/species visible. |
| SS-06 | `audit-shots/07-shop.png` | Shop | Starter, owned, and locked items. |
| SS-07 | `audit-shots/08-statistics.png` | Statistics | Demo-only totals. |
| SS-08 | `audit-shots/12-chat.png` | AI Coach | Chat interface; fallback/provider state visible. |
| SS-09 | `audit-shots/10-settings.png` | Settings | Account settings interface. |
| SS-10 | `audit-shots/09-account.png` | Account | Profile and achievements view. |
| SS-11 | `audit-shots/11-ranked.png` | Ranked | Leaderboard and match view. |
| SS-12 | `audit-shots/26-mobile-dashboard.png` | Mobile dashboard | Responsive mobile layout. |
| SS-13 | `audit-shots/e2e-01-dashboard.png` | E2E dashboard | End-to-end test dashboard state. |
| SS-14 | `audit-shots/e2e-02-session-running.png` | E2E session | End-to-end test session running. |
| SS-15 | `audit-shots/e2e-03-after-reload.png` | E2E after reload | Session recovery after page reload. |
| SS-16 | `audit-shots/e2e-04-after-signout.png` | E2E signout | Signout flow verified. |
| SS-17 | `audit-shots/01-root-redirect.png` | Root redirect | Login-first redirect for guests. |
| SS-18 | `audit-shots/17-404.png` | 404 page | Not-found view. |
| SS-19 | `audit-shots/23-chat-reply.png` | Chat reply | Assistant response visible. |
| SS-20 | `audit-shots/24-shop.png` | Shop (alt) | Alternate shop state. |
| SS-21 | `audit-shots/f1-running.png` | Focus running | Timer active state. |
| SS-22 | `audit-shots/f2-after-abandon.png` | After abandon | Session failure state. |
| SS-23 | `audit-shots/f3-chat.png` | Chat (alt) | Alternate chat state. |
| SS-24 | `audit-shots/f5-404.png` | 404 (alt) | Alternate not-found state. |
| SS-25 | `audit-shots/t-dash.png` | Test dashboard | Test dashboard state. |
| SS-26 | `audit-shots/t-running.png` | Test running | Test session running. |
| SS-27 | `audit-shots/z-dash-during-session.png` | Dashboard during session | Dashboard with active session. |
| SS-28 | `audit-shots/z-running.png` | Running | Active focus state. |

Additional audit shots captured: `03-after-submit.png`, `13-faqs.png`, `14-about.png`, `15-home.png`, `16-privacy.png`, `18-session-start.png`, `20-left-session.png`, `21-dashboard-after-leave.png`, `22-chat.png`.

**Screenshot-to-report-chapter mapping:**
- Chapter 10 (UI/UX): SS-01 through SS-12 (all main screens)
- Chapter 11 (Testing): SS-13 through SS-16 (E2E evidence)
- Chapter 12 (Performance): Build/terminal output captured separately

**Capture conditions:** All screenshots use the local development server (localhost:5173) with demo/anonymised data. Browser dimension: consistent desktop viewport. Mobile: SS-12 only.