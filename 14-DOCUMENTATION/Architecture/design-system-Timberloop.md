# Timberloop Design System — Master

## Pattern: Minimal Single Column
- Large typography, lots of whitespace, single-focus sections
- Mobile-first responsive design

## Style: Minimalism & Swiss
- Clean geometric forms
- High-contrast text (4.5:1 minimum)
- Sans-serif typography scale
- Essential elements only — no decorative clutter

## Color System (updated for forest/growth theme)
Primary: #1a3a2f (deep forest green)
On Primary: #f4f1ea (warm cream)
Secondary: #3d5a47 (moss green)
Accent/CTA: #e8b74d (warm gold — growth/reward)
Background: #f8f6f0 (warm paper)
Card/Surface: #eeebe4 (light earth)
Text: #1a1a1a (soft black)
Muted: #6b6358 (warm gray)
Success: #2d7a4e
Warning: #bfa530
Danger: #9e2f2f

## Typography Scale
Base: 16px (Inter variable)
Heading XL: 48px / 1.05
Heading L: 32px / 1.1
Heading M: 24px / 1.2
Body: 16px / 1.6
Small: 14px / 1.5
Caption: 12px / 1.4

## Spacing Scale (dense-to-spacious)
xs: 4px
sm: 8px
md: 16px
lg: 24px
xl: 48px
2xl: 96px

## Component Rules (from ui-ux-pro-max + p5 + framer)
- TreeDisplay: SVG + procedural p5 background, framer-motion scale/opacity
- Progress: green ring with gold interior fill at 32%/64%/100% stages
- Buttons: 44px min touch target, rounded-xl, shadow-sm, hover scale 1.03
- Cards: rounded-2xl, border 1px soft line, subtle shadow
- Toasts: slide-up from bottom, 3s auto-dismiss, reduced-motion respects
- Empty states: large illustration + single line of copy
- Modals: centered, backdrop blur-sm, keyboard ESC close
- Progress stages: sapling (<32%), bush (32-64%), shrub (64-100%), mature (100%)

## Accessibility Requirements
- Focus ring: 2px solid accent, 2px offset, visible always
- Reduced motion: disable p5 procedural loops, use instant transitions
- Screen reader: aria-label on tree stage, timer announcements
- Keyboard: full timer control via Space (start/pause), R (reset), Esc (close modal)
