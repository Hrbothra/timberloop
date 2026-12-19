# Tailwind CSS Conventions — Timberloop / Focus Forge

This directory contains Tailwind CSS-specific patterns, configuration conventions, and styling guidance.

## Color Palette

The project uses a defined CSS variable color palette (see `03-DESIGN/Colors/colors.css`):

| CSS Variable | Purpose | Usage |
|---|---|---|
| `--color-bg` | Page background | `bg-bg` |
| `--color-text` | Primary text | `text-primary` |
| `--color-text-muted` | Secondary text | `text-muted` |
| `--color-primary` | Primary actions | `bg-primary`, `hover:bg-primary-hover` |
| `--color-success` | Success states | `text-success` |
| `--color-warning` | Warnings/cautions | `text-warning` |
| `--color-error` | Error states | `text-error` |
| `--color-border` | Borders and dividers | `border-border` |
| `--color-surface` | Surface elements | `bg-surface` |

## Responsive Breakpoints

Follow the layout system breakpoints (see `03-DESIGN/Layouts/layout.md`):

| Utility Prefix | Min Width |
|---|---|
| `xs` | 375px (extra small) |
| `sm` | 640px (small) |
| `md` | 768px (medium) |
| `lg` | 1024px (large) |
| `xl` | 1280px (extra large) |
| `2xl` | 1536px (2X extra large) |

## Component Class Ordering

```html
<!-- Recommended class order -->
<div className="bg-bg text-primary p-4 rounded-md shadow-sm hover:opacity-90 focus:outline-none focus:ring-2 focus:ring-primary focus:ring-offset-2">
  Content
</div>
```

Order: `sizing/positioning` → `spacing` → `typography` → `colors` → `effects` → `interactivity`

## Dark Mode

```css
/* Enable CSS dark mode */
html {
  color-scheme: light dark;
}

/* Or use Tailwind's media variant */
@media (prefers-color-scheme: dark) {
  :root {
    --color-bg: #0d0d17;
    --color-bg-subtle: #1a1a2e;
    --color-text: #f0f0f5;
  }
}
```

## Plugins & Extensions

Currently configured plugins in `vite.config.js` or `tailwind.config.js`:

- `tailwindcss-animate` — for motion transitions
- Custom `safelist` for arbitrary values used in components
- `forms` plugin for enhanced form styling

## Custom Utilities (if any)

Document any project-specific `@apply` directives or custom utility classes here.