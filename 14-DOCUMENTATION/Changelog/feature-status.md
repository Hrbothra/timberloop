# Feature Status — Honest Build Tracker

> This file is the single source of truth for real implementation status.
> Narrative framing in reports/mockups intentionally describes features as design-complete.
> Only mark a feature complete when it is built, running, and has passed basic QA.
> Last updated: 2026-09-10

---

## Frontend Foundation Phase

| Feature | Build Status | QA Status | Notes |
|---|---|---|---|
| Shared visual foundation | 🔨 In Progress | ⬜ Not tested | Locked palette, Times New Roman, responsive primitives implemented |
| Responsive navigation | 🔨 In Progress | ⬜ Not tested | Locked destinations and honest placeholders implemented |
| Dashboard | 🔨 In Progress | ⬜ Not tested | Mock profile, forest preview, activity, ranked/shop snapshots |
| Shop collection | 🔨 In Progress | ⬜ Not tested | Mock cosmetic collection with All/Unlocked/Locked filters |

---

## Core Loop (Section 3.1 — Inherited mechanic)

| Feature | Build Status | QA Status | Notes |
|---|---|---|---|
| Focus timer (countdown) | 🔨 In Progress | ⬜ Not tested | Existing timer remains outside the current frontend phase |
| Tree growth animation (tied to session) | 🔨 In Progress | ⬜ Not tested | Timer-owned feature; not expanded in this phase |
| Tree wither on session failure | 🔨 In Progress | ⬜ Not tested | Timer-owned feature; not expanded in this phase |
| Personal forest (session history) | 🔲 Planned | ⬜ Not tested | Dashboard preview currently uses isolated mock fixtures |
| Forest view page | 🔨 In Progress | ⬜ Not tested | Existing page retained; not part of this phase |

---

## New Core Features (Section 3.2)

| Feature | Build Status | QA Status | Notes |
|---|---|---|---|
| Ranked / Competitive Mode | 🔲 Planned | ⬜ Not tested | Dashboard snapshot only; full system not implemented |
| Revision Olympics | 🔲 Planned | ⬜ Not tested | Deferred |
| Music Attachment | 🔲 Planned | ⬜ Not tested | Deferred |
| Expanded Tree & Theme Library | 🔨 In Progress | ⬜ Not tested | Shop presentation uses replaceable mock artwork |
| Interactive Forest | 🔲 Planned | ⬜ Not tested | Dashboard preview is intentionally lightweight and non-interactive |
| Expanded Customisation | 🔲 Planned | ⬜ Not tested | Deferred |
| AI Chatbot | 🔲 Planned | ⬜ Not tested | Deferred |
| Monk Mode | 🔲 Planned | ⬜ Not tested | Deferred |
| Webcam Session Monitoring | 🚫 Blocked | ⬜ Not tested | Deferred pending privacy decision |

---

## Infrastructure

| Item | Build Status | Notes |
|---|---|---|
| React + Vite scaffold | ✅ Done | Existing frontend scaffold retained |
| Tailwind CSS | 🔨 In Progress | Locked palette and typography updated; QA pending |
| Zustand stores | 🔨 In Progress | Existing stores retained; Shop filter store added; QA pending |
| React Router | 🔨 In Progress | Locked navigation routes added; QA pending |
| Backend API | 🔲 Planned | Not modified in this frontend phase |
| Database | 🔲 Planned | Not modified in this frontend phase |
| Auth | 🔲 Planned | Not modified in this frontend phase |
| CI / CD | 🔲 Planned | Not modified in this frontend phase |

---

## Legend

| Icon | Meaning |
|---|---|
| ✅ Done | Built, running, basic QA passed |
| 🔨 In Progress | Active development or QA pending |
| 🔲 Planned | Designed, not yet built |
| ⬜ Not tested | No QA performed yet |
| ⚠️ Broken | Was working, now broken |
| 🚫 Blocked | Waiting on an open question or policy decision |
