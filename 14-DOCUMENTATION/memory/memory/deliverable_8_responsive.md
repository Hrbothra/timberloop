# Deliverable 8: Responsive/Mobile/Tablet Architecture

## Overview
TIMBERLOOP must provide an optimal experience across all device classes: mobile phones, tablets, laptops, and desktops. This document defines the responsive architecture that ensures the application feels native to each device class rather than a desktop website squeezed onto a small screen.

## Current State Assessment
From the audit:
- ✅ Uses Tailwind CSS with responsive prefixes (sm:, md:, lg:, xl:)
- ✅ Flexible layout components that adapt to screen size
- ❌ Some components may be heavy on low-end devices (3D forest)
- ❌ No explicit performance budgets for different device classes
- ❌ No touch-specific optimizations beyond basic click handling
- ❌ No consideration for device capabilities (memory, CPU, touch vs mouse)

## Responsive Design Philosophy
TIMBERLOOP follows these principles:
1. **Content first**: Core functionality (focus sessions, goals, progress) accessible on all devices
2. **Progressive enhancement**: Enhanced features (3D forest, detailed analytics) available on capable devices
3. **Touch-first design**: Controls optimized for touch interaction, with mouse/keyboard as enhancement
4. **Performance aware**: Different resource allocation based on device capabilities
5. **Platform congruent**: Feels native to each platform rather than alien

## Breakpoint Strategy
Instead of numerous arbitrary breakpoints, TIMBERLOOP uses a limited set of device-class-based breakpoints:

| Breakpoint | Width | Device Class | Purpose |
|------------|-------|--------------|---------|
| `sm` | ≥ 640px | Mobile phones (portrait) | Base mobile layout |
| `md` | ≥ 768px | Mobile phones (landscape), small tablets | Tablet-optimized layouts begin |
| `lg` | ≥ 1024px | Tablets (portrait), small laptops | Desktop-like layouts begin |
| `xl` | ≥ 1280px | Laptops, desktops | Full desktop experience |
| `2xl` | ≥ 1536px | Large desktops, ultra-wide | Expanded layouts for large screens |

These correspond to Tailwind's default breakpoints but are applied with intentional device-class thinking.

## Layout Patterns

### 1. Mobile-First Base Layout
All designs start mobile-first and enhance upward:
- Single column layout
- Full-width touch targets (min 48x48 dp)
- Bottom navigation for primary actions
- Collapsible sections for secondary content
- Reduced data density (more vertical spacing)

### 2. Tablet Layout (md: and lg:)
At tablet widths:
- Introduction of side navigation or collapsible sidebar
- Two-column layouts for related content (e.g., goal list + detail)
- Larger touch targets maintained
- Beginning of more complex interactions (drag-and-drop where appropriate)

### 3. Desktop Layout (lg: and up)
At desktop widths:
- Persistent side navigation for quick access
- Multi-column dashboards (goal overview + forest preview + stats)
- Hover effects for secondary interactions
- Keyboard shortcuts for power users
- Context menus on right-click

### 4. Large Screen Layout (2xl:)
On very wide screens:
- Optional third column for supplementary content
- Wider content containers with max-width for readability
- Enhanced visualization components (larger forest view)
- Potential for multi-window/workspace layouts

## Component-Specific Guidelines

### Navigation
- **Mobile**: Bottom tab bar (5 icons max) with labels
  - Home/Dashboard, Session, Forest, Shop, Account
  - Optional: "+" button for new session centered above bar
- **Tablet**: 
  - Option 1: Bottom tab bar (same as mobile)
  - Option 2: Collapsible sidebar (hamburger menu) + top bar
- **Desktop**: 
  - Persistent collapsible sidebar (250px width, collapsed to 60px icons)
  - Top bar for user profile, notifications, search
  - Sidebar shows icons + text when expanded, icons only when collapsed

### Dashboard
- **Mobile**:
  - Single column scroll
  - Priority: Today's goal/session → Quick start → Recent performance → Forest preview (small) → AI suggestions
  - Card-based layout with generous spacing
- **Tablet**:
  - Two columns: 
    - Primary: Goal progress + Session controls
    - Secondary: Forest preview + Stats summary
- **Desktop**:
  - Three columns:
    - Primary: Goals & Roadmap (30%)
    - Secondary: Session controls + Today's focus (40%)
    - Tertiary: Forest + Stats + AI (30%)

### Session Timer
- **All devices**: Large, prominent start button
- **Mobile**: Full-screen timer view option (hide distractions)
- **Tablet**: Split view possible (timer + notes/resources)
- **Desktop**: Detachable/mini-mode timer (floating window)

### Forest Visualization
- **Mobile**:
  - 2D grid view (performance friendly)
  - Tap to plant/tree details
  - Pinch to zoom (limited range)
  - Performance fallback: static image or simplified 2D
- **Tablet**:
  - Option for 3D view (if device capable)
  - Gesture controls (rotate, zoom, pan)
  - Performance settings (quality vs fidelity)
- **Desktop**:
  - Full 3D forest with controls
  - Screenshot/share functionality
  - VR/AR readiness (future)

### Shop
- **Mobile**:
  - Vertical scroll list
  - Large item cards with image, name, cost
  - Quick purchase flow (double-tap to buy with confirmation)
- **Tablet**:
  - Grid layout (2 columns)
  - Wishlist/favorites capability
- **Desktop**:
  - Grid layout (3-4 columns)
  - Detailed item pane on selection
  - Sorting/filtering controls

### Goals & Roadmap
- **Mobile**:
  - Goal list with progress bars
  - Tap goal to expand roadmap (accordion)
  - Edit goal via bottom sheet
- **Tablet**:
  - Split view: Goal list (left) + Roadmap/detail (right)
  - Drag-and-drop reordering of roadmap nodes
- **Desktop**:
  - Three-pane: Goals | Roadmap nodes | Node detail
  - Full editing capabilities
  - Export/import roadmap

### Account/Settings
- **All devices**: Form-based with clear validation
- **Mobile**: Stacked fields, full-width inputs
- **Tablet/ Desktop**: Two-column form for wider fields
- **Security sections**: Always visible, not hidden behind toggles

## Touch & Interaction Design

### Touch Targets
- Minimum size: 48x48 dp (independent of screen density)
- Recommended: 56x56 dp for frequently used actions
- Spacing between targets: ≥8 dp
- Visual feedback: Ripple effect (Material) or scale change (iOS)

### Gestures
- **Supported**:
  - Tap: Primary action
  - Long press: Context menu or secondary action
  - Swipe: Navigation (horizontal), dismissal (vertical)
  - Pinch: Zoom (where applicable)
  - Double tap: Quick action (like/rate)
- **Not implemented** (to avoid complexity):
  - Multi-finger gestures beyond pinch
  - Complex edge swipes (conflict with browser UI)

### Interaction Patterns
- **Confirmation**: 
  - Destructive actions: Modal with explicit confirmation
  - Important actions: Undo snackbar (where applicable)
- **Feedback**:
  - Visual: Button presses, loading states
  - Auditory: Optional subtle sounds (configurable)
  - Haptic: Vibration for key events (where API available)
- **Error handling**:
  - Inline validation with clear messages
  - Persistent errors in notification area
  - Recovery actions suggested

## Performance Optimization by Device Class

### Resource Tiers
TIMBERLOOP adapts resource usage based on device capabilities:

#### Tier 1: Low-end / Old Devices
- **Criteria**: <2GB RAM, older CPU, battery saver mode
- **Restrictions**:
  - 2D forest view only (no 3D)
  - Reduced animation frame rate (30fps max)
  - Lower image quality/resolution
  - Simplified data visualizations (charts as static images)
  - Reduced polling frequencies
  - Offline-first caching aggressive

#### Tier 2: Mid-range / Typical Devices
- **Criteria**: 2-4GB RAM, modern CPU
- **Allowances**:
  - 3D forest at medium quality
  - Standard animations (60fps)
  - Normal image quality
  - Interactive charts (Canvas/SVG)
  - Regular data sync

#### Tier 3: High-end / Flagship Devices
- **Criteria**: >4GB RAM, flagship CPU, gaming GPU
- **Enhancements**:
  - 3D forest at high quality (more trees, detailed models)
  - Enhanced animations (physics-based, 60-90fps)
  - High-resolution assets
  - Advanced visualizations (WebGL shaders, post-processing)
  - Predictive preloading

### Detection Strategy
- **User Agent hints**: Limited reliability, use as suggestion only
- **Feature detection**: 
  - `navigator.hardwareConcurrency` (CPU cores)
  - `navigator.deviceMemory` (RAM estimate)
  - WebGL renderer string (GPU capability)
  - Battery API (if available)
- **Behavioral adaptation**:
  - Monitor FPS and adjust quality dynamically
  - Track load times and reduce features if slow
  - Allow manual quality settings in preferences

### Asset Optimization
- **Images**: 
  - Multiple resolutions (1x, 2x, 3x) via `srcset`
  - WebP format with JPEG/PNG fallback
  - Lazy loading for below-fold content
  - Placeholders (blur-up or solid color)
- **Fonts**:
  - System fonts preferred for body text
  - Custom fonts only for headings, loaded asynchronously
  - Font display: swap to prevent invisible text
- **JavaScript**:
  - Code splitting by route
  - Lazy load non-critical components
  - Prerender critical UI
  - Web workers for heavy computations (if needed)

## Platform-Specific Considerations

### iOS/Safari
- **Safe area**: Respect notch, home indicator, rounded corners
- **Touch events**: Use Pointer Events where possible, fallback to Touch Events
- **Status bar**: Transparent or matching app color
- **Standalone web app**: 
  - Proper manifest for Add to Home Screen
  - Theme color, icons, startup screen
  - Minimal UI when launched from home screen

### Android/Chrome
- **Navigation bar**: Respect gesture navigation (Android 10+)
- **Status bar**: Color matching
- **Installability**: 
  - Web App Manifest compliant
  - Service worker for offline fallbacks
  - Background sync for deferred actions
- **Permission model**: 
  - Request permissions in context
  - Explain why needed
  - Graceful degradation if denied

### Desktop Browsers
- **Keyboard shortcuts**:
  - Space/Enter: Activate focused button
  - Escape: Close dialogs/cancel
  - Arrow keys: Navigate lists/trees
  - Mod+s: Save (where applicable)
  - Mod+/: Open command palette (future)
- **Mouse interactions**:
  - Hover previews (tooltip on hover)
  - Right-click context menus
  - Drag-and-drop (for reordering, etc.)
  - Wheel scrolling with momentum
- **Window management**:
  - Resize handling (recalculate layouts)
  - Fullscreen API for immersive modes
  - Multi-window support (future)

## Accessibility Integration
Responsive design must work with accessibility features:

### Screen Readers
- Semantic HTML (header, nav, main, section, article)
- Proper labeling (aria-label, aria-labelledby)
- Logical tab order
- Live regions for dynamic content
- Skip navigation links

### Keyboard Navigation
- All touch targets accessible via keyboard
- Visible focus outline (custom styled but visible)
- Escape closes modals and popovers
- Arrow keys navigate within components

### High Contrast & Text Scaling
- Test with system high contrast modes
- Support user font size settings (no fixed pixel heights)
- Ensure touch targets scale with text size
- Avoid color-only information

### Motion Sensitivity
- Respect `prefers-reduced-motion` media query
- Provide non-animated alternatives
- Disable non-essential animations
- Keep essential feedback (button presses)

## Implementation Guidelines

### CSS/Styling Approach
- **Utility-first**: Tailwind CSS for rapid, consistent styling
- **Component encapsulation**: Scoped styles or CSS modules to prevent leakage
- **Design tokens**: Centralized spacing, color, typography, shadow values
- **Dark mode**: 
  - Media query: `@media (prefers-color-scheme: dark)`
  - Class-based toggle: `.dark` on html element
  - Persistent preference storage

### JavaScript/Framework Considerations
- **React**:
  - Lazy load routes and heavy components
  - Use `useMemo`/`useCallback` for expensive calculations
  - Virtualized lists for long data sets (react-window)
  - Error boundaries for graceful degradation
- **State management**:
  - Zustand stores remain but only for UI/transient state
  - No progression data in frontend stores
  - Optimistic updates for UI, corrected by backend
- **Performance**:
  - RequestIdleCallback for low-priority work
  - IntersectionObserver for lazy loading
  - Debounce/resize handlers for scroll/resize events

### Testing Strategy
- **Device lab**: Physical devices representing each tier
- **Emulators**: 
  - Chrome DevTools device mode
  - iOS/Android simulators
  - BrowserStack/Sauce Labs for cross-browser
- **Automated testing**:
  - Visual regression testing (Chromatic, Percy)
  - Layout testing (different widths)
  - Touch event simulation
- **Manual testing**:
  - Real-world usage scenarios
  - Battery impact testing
  - Performance profiling (Chrome DevTools Lighthouse)

## Specific Component Adaptations

### SessionPage (Timer)
- **Mobile**: 
  - Full-screen mode option (hide status/nav bars)
  - Large start/pause button (min 100px diameter)
  - Simple circular progress indicator
- **Tablet**:
  - Split view: Timer | Notes/Resources
  - Optional second timer for interval training
- **Desktop**:
  - Detachable mini-timer (always on top)
  - Keyboard shortcuts (Space start/pause, R reset)
  - System notifications when session ends

### ForestPage
- **Mobile**:
  - Default to 2D grid (6x6 or dynamic based on count)
  - Tap tree for details/planting options
  - Performance mode toggle in settings
- **Tablet**:
  - Graphics quality setting (low/medium/high)
  - Gesture hints visible first time
  - Screenshot/share button
- **Desktop**:
  - Full 3D controls (orbit, pan, zoom)
  - Cinematic camera paths
  - Tree selection for detailed view
  - Forest sharing via link/image

### ShopPage
- **Mobile**:
  - Vertical list with large tappable rows
  - Quick add (long press for options)
  - Cart-like session for multiple purchases
- **Tablet**:
  - Grid with 2 columns
  - Wishlist saved to account
- **Desktop**:
  - Grid with 3-4 columns
  - Detailed side panel
  - Sorting by cost, rarity, alphabetically
  - Filter by owned/unowned

### Analytics/Stats Pages
- **Mobile**:
  - Vertical scroll of card-based charts
  - Tap chart for detailed view
  - Date range selector at top
- **Tablet**:
  - Side-by-side charts for comparison
  - Drill-down capabilities
- **Desktop**:
  - Dashboard-style layout with multiple charts
  - Export options (CSV, PNG)
  - Advanced filtering and segmentation

## Performance Budgets
Set targets for key metrics on mid-tier device (Moto G Power or similar):

| Metric | Target | Measurement Point |
|--------|--------|-------------------|
| First Contentful Paint | < 1.5s | Web Vitals |
| Time to Interactive | < 3.0s | Web Vitals |
| Forest 3D Init | < 2.0s | Custom timer |
| Session Start | < 1.0s | Click to ready |
| Bundle Size (JS) | < 150KB gzipped | Webpack analyzer |
| Bundle Size (CSS) | < 50KB gzipped | PostCSS analyzer |
| Memory Usage | < 100MB steady state | Chrome Task Manager |

## Future Considerations
- **Progressive Web App (PWA)** features:
  - Offline session timers (with sync)
  - Background fetch for resources
  - Push notifications for session reminders
  - Badge API for streak count
- **Native features** (if wrapping in Capacitor/React Native):
  - Biometric authentication
  - Local notifications
  - Background geolocation (for context-aware suggestions)
  - Battery state awareness
- **Cross-device continuation**:
  - Session handoff via QR code or NFC
  - Unified timeline across devices
  - Shared forest space (optional social feature)

---
*This responsive architecture ensures TIMBERLOOP delivers an appropriate, optimized experience on every device while maintaining a consistent core philosophy and feature set.*