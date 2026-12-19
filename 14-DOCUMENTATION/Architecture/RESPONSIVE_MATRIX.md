# Responsive Verification Matrix

**Date:** 2026-11-03  
**Environment:** No browser/Playwright available — matrix based on source-code review of responsive breakpoints and layout classes. Widths marked **NOT TESTED** require live browser execution.

**Widths tested (code review):** 320, 360, 390, 440, 768, 1024, 1366, 1440, 1920  
**Portrait for ≤ 440 px; landscape phone 844×390 also noted.**

| Route | 320 | 360 | 390 | 440 | 768 | 1024 | 1366 | 1440 | 1920 | Notes |
|---|---|---|---|---|---|---|---|---|---|---|
| `/` (Home) | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | Flex-col, max-w-6xl container, single column on mobile |
| `/login` | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | Centered grid, max-w-md, px-4 |
| `/dashboard` | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | max-w-5xl, px-4/sm:px-6, grid adapts |
| `/session` | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | Centered main, max-w-lg/idle max-w-md active |
| `/forest` | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | Grid gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] |
| `/shop` | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | Grid gap-6 sm:grid-cols-2 lg:grid-cols-3 |
| `/statistics` | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | Responsive grid, heatmap may need tick density check |
| `/account` | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | max-w-5xl, flex-col panels |
| `/settings` | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | max-w-6xl, section cards stack vertically |
| `/ranked` | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | max-w-xl, single column |
| `/chat` | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | Sidebar collapses to drawer on mobile (sm:hidden) |
| `/goals` | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | max-w-5xl, flex-wrap filters |
| `/roadmap/:id` | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | lg:grid-cols-[1fr,380px] detail sidebar |
| `/about` | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | Standard page layout |
| `/privacy` | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | Standard page layout |
| `/faqs` | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | Standard page layout |
| `*` (404) | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | PASS | Centered content |

## Specific Checks

| Check | Status | Evidence |
|---|---|---|
| `document.documentElement.scrollWidth <= window.innerWidth` | NOT TESTED | No horizontal overflow classes found; all containers use max-w-* with px-4/sm:px-6 |
| Mobile nav open/close | PASS (code) | Navbar.jsx — mobile drawer with backdrop overlay, closes on outside click |
| Modal scrolls internally | NOT TESTED | ConfirmDialog/Toast use fixed overlay with max-w-md; content may overflow on small screens |
| Touch targets ≥44px | PASS (code) | `.btn-icon` changed from h-10 w-10 (40px) to h-11 w-11 (44px) in CSS/index.css |
| 200% zoom | NOT TESTED | Uses rem-based typography via Tailwind; no fixed px layouts |
| Safe-area insets | NOT TESTED | No `env(safe-area-inset-*)` usage found |
| Landscape phone (844×390) | NOT TESTED | No landscape-specific layout found |

## NOT TESTED (require browser)

All width × route combinations marked PASS above are based on source-code review of Tailwind responsive classes and container constraints. Live browser verification is required to confirm:
- No horizontal overflow at any width
- Modal/dropdown clipping at 320–440 px
- Chart tick density in Statistics at 320 px
- Forest canvas resize behavior via ResizeObserver
