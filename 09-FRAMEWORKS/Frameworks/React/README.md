# React Conventions — Timberloop / Focus Forge

This directory contains React-specific patterns, conventions, and guidance for the Timberloop project.

## Component Structure

```
/src
  /Components
    /Reusable      # Button, Input, Modal, etc.
    /Pages         # Page-level components
    /UI            # Low-level UI components
    /Forest        # Forest3D, tree-related components
    /Session       # Session timer and controls
    /Shop          # Shop and species components
  /State           # Zustand stores
  /Pages           # Route page components
  /App.jsx         # Root app component
  /main.jsx        # Entry point
```

## Hooks Discipline

- **Custom hooks** start with `use` prefix (e.g., `useSession`, `useForest`)
- **Side effects** are isolated in dedicated hooks
- **Data fetching** hooks return normalized data shapes
- **UI state** hooks manage local/interaction state only

## Server/Client Component Boundaries

- Page components in `/Pages/` are **client components** (require interactivity)
- Data-fetching and rendering logic moves to **server components** where possible
- `use` hooks bridge server data into client UI
- Avoid sending large Three.js models to the client; lazy-load via dynamic import

## Form Handling

- Use React Router `<Form>` or `react-hook-form` for validated forms
- Server-side validation via Express middleware
- Zod or yup schemas for runtime validation
- Client-side validation as UX guard, not security boundary

## State Management (Zustand)

- **Cached state** (UI-local): theme, form inputs, viewport state → stored in Zustand with short TTL
- **Authoritative state** (backend-synced): focus sessions, forest progression, user progress → synced via API
- Store files live in `04-FRONTEND/State/` with clear naming: `sessionStore.js`, `forestStore.js`, etc.
- Never store authentication tokens or user profiles in localStorage

## Styling Approach

- Tailwind CSS utility-first classes within JSX
- Component-specific styles in CSS modules or styled-components (as needed)
- Responsive breakpoints follow the design system layout.md conventions
- Dark mode respects `prefers-color-scheme` and application theme

## Testing Guidelines

- Vitest + React Testing Library for component tests
- 23/23 frontend test suite target
- Mock API responses with MSW or manual mock data
- No browser-specific tests in headless CI (no Playwright by default)