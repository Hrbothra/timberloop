# Layout & Responsive Design — Timberloop / Focus Forge

This document defines the layout system, grid, and responsive breakpoints for the project.

## CSS Grid System

The application uses a mobile-first responsive grid based on CSS Grid with the following defined breakpoints:

| Breakpoint | Label | Min Width | CSS `min-width` |
|---|---|---|---|
| `xxs` | Extra extra small | 320px | `(min-width: 320px)` |
| `xs` | Extra small | 375px | `(min-width: 375px)` |
| `sm` | Small | 640px | `(min-width: 640px)` |
| `md` | Medium | 768px | `(min-width: 768px)` |
| `lg` | Large | 1024px | `(min-width: 1024px)` |
| `xl` | Extra large | 1280px | `(min-width: 1280px)` |
| `2xl` | 2 extra large | 1536px | `(min-width: 1536px)` |

## Grid Container

```css
/* Root-level container */
.max-w-full {
  max-width: 100%;
}

.prose {
  max-width: 65ch;
  margin-left: auto;
  margin-right: auto;
}

/* Centered content container */
.container {
  width: 100%;
  padding: 0 1rem;
  margin: 0 auto;
}

@media (min-width: 640px) {
  .container { padding: 0 1.5rem; }
}

@media (min-width: 768px) {
  .container { padding: 0 2rem; max-width: 768px; }
}

@media (min-width: 1024px) {
  .container { padding: 0 3rem; max-width: 1024px; }
}

@media (min-width: 1280px) {
  .container { max-width: 1280px; }
}
```

## Page Layout Patterns

### Session Page Layout
```
┌──────────────────────────────────────┐
│          Top Bar (persistent)        │
├──────────────────────────────────────┤
│  Session Controls + Timer Display    │
├──────────────────────────────────────┤
│          Forest 3D View              │
│          (adaptive width)            │
└──────────────────────────────────────┘
```

### Dashboard Layout
```
┌──────────────────────────────────────┐
│              Header                   │
├──────────────────────────────────────┤
│  Grid: Stats cards | Forest overview │
│          (2 columns on mobile, 3 on lg+) │
└──────────────────────────────────────┘
```

### Shop Layout
```
┌──────────────────────────────────────┐
│  Header + Search                     │
├──────────────────────────────────────┤
│  Grid: Species cards                 │
│    - 1 column (xs)                   │
│    - 2 columns (sm+)                │
│    - 3 columns (md+)                │
│    - 4 columns (lg+)                │
└──────────────────────────────────────┘
```

## Accessibility Notes

- Color contrast ratios meet WCAG AA for all text vs. background combinations
- Focus outlines maintain visibility on all interactive elements
- Touch targets minimum 44px × 44px on all breakpoints
- Content reflows gracefully; no horizontal scrolling on narrow viewports