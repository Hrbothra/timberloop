# Architecture Rules — Focus Forge

> **Standing reference.** Governs module boundaries, data-flow direction, and service isolation.
> Last updated: 2026-09-10

---

## 1. Layered Architecture

```
┌─────────────────────────────────────────────────────┐
│  04-FRONTEND  (React + Zustand)                     │
│  Pages → Components → Hooks → State (Zustand)       │
├─────────────────────────────────────────────────────┤
│  05-BACKEND  (API + Business Logic + Services)      │
│  Routes → Controllers → Services → Validation       │
├─────────────────────────────────────────────────────┤
│  06-DATABASE  (Models + Migrations + Queries)       │
├─────────────────────────────────────────────────────┤
│  Isolated Services (each in their own boundary)     │
│  ├── Webcam Monitoring Service                      │
│  ├── AI Chatbot Service                             │
│  └── Real-time (WebSocket) Service                  │
└─────────────────────────────────────────────────────┘
```

## 2. Data-Flow Direction

- Dependencies **always** point downward: Frontend → Backend → Database.
- The AI service and the Webcam service must **never** directly share data — all cross-service communication goes through an explicit API boundary with audit logging.
- Frontend components **never** call the database directly.

## 3. Service Isolation (Section 7 enforcement)

| Service | May access | Must NOT access |
|---|---|---|
| AI Chatbot | User sessions (session ID, duration, notes) | Raw webcam frames/clips |
| Webcam Monitor | Session state (active/inactive flag) | Chat transcripts, ranked stats |
| Ranked System | Session metadata (duration, completion) | Webcam raw data, chat logs |

## 4. State Management

- **Global state** → Zustand stores in `04-FRONTEND/State/`
- **Server state / async** → Fetch hooks in `04-FRONTEND/Hooks/`
- **Local UI state** → React `useState` / `useReducer` inside the component
- Do not use Zustand for purely local UI state (e.g. modal open/close).

## 5. TBD Boundaries

Backend framework and database are **TBD** (see `02-PRODUCT/Product-Decisions/open-questions.md`). No `05-BACKEND/` or `06-DATABASE/` code should be merged until those decisions are confirmed and recorded in `13-DOCUMENTATION/Decisions/`.
