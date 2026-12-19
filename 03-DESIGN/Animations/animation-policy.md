# Animation Policy — Timberloop / Focus Forge

This document defines the animation system, policies, and reusable patterns
for the project. All animations follow these conventions to ensure
performance, accessibility, and consistency.

## Animation Principles

1. **Performance-first** — Animations must not block the main thread. Use CSS
   transitions, reduced-motion media queries, and Three.js post-processing effects
   that respect `prefers-reduced-motion`.

2. **Purpose-driven** — Every animation must serve a UX purpose: feedback,
   attention direction, or state communication. No decorative-only animations
   without functional value.

3. **Respect `prefers-reduced-motion`** — All animation systems must check the
   user's reduced-motion preference and degrade gracefully.

4. **Sub-50ms feedback** — Interactive state changes (hover, press, focus) must
   provide visual feedback within 50ms to feel responsive.

---

## CSS Transition Patterns

### Base Transition Class

```css
/* ✅ Standard transition for interactive elements */
.transition-base {
  transition-property: color, background-color, border-color, transform;
  transition-timing-function: cubic-bezier(0.4, 0, 0.2, 1);
  transition-duration: var(--transition-duration, 200ms);
}

/* ✅ Hover state with reduced-motion fallback */
@media (prefers-reduced-motion: no-preference) {
  .hover-lift:hover {
    transform: translateY(-2px);
    transition: transform 200ms var(--transition-cubic, cubic-bezier(0.4, 0, 0.2, 1));
  }
}

@media (prefers-reduced-motion: reduce) {
  .hover-lift:hover {
    transform: none;
  }
}

/* ✅ Loading skeleton transition */
.loading-skeleton {
  animation: pulse 1.5s ease-in-out infinite;
  @keyframes pulse {
    0%, 100% { opacity: 1; }
    50% { opacity: 0.4; }
  }
}
```

### Reduced-Motion Media Query Mixin

```scss
/// @module animation-policy
/// Defines reduced-motion-aware animation utilities.

@mixin reduced-motion($property, $duration: 200ms) {
  @media (prefers-reduced-motion: reduce) {
    transition: $property $duration !important;
    animation: none !important;
    transform: none !important;
  }
  
  @media (prefers-reduced-motion: no-preference) {
    transition: $property $duration;
    animation: initial;
  }
}
```

---

## Three.js Animation Patterns

### Controlled Growth Animation (Forest Stage Transitions)

```js
// ✅ CORRECT — animated tree growth respecting reduced motion
import { useReducedMotion } from '@react-three/drei';

function TreeGrowth({ stage, onGrowthComplete }) {
  const { reducedMotion } = useReducedMotion();
  
  if (reducedMotion) {
    // Instant state change — no animation
    if (onGrowthComplete) onGrowthComplete();
    return null; // Render static tree
  }
  
  // Animated growth using Three.js
  useFrame((state, delta) => {
    // Interpolate growth progress
    // ... animation logic
  });
  
  // Callback when animation completes
  if (/* growth complete */) {
    if (onGrowthComplete) onGrowthComplete();
  }
  
  return <TreeMesh stage={stage} />;
}
```

### Pulse Animation for Reward Feedback

```js
// ✅ CORRECT — reward confirmation pulse
function RewardPulse({ xpGained, currencyGained }) {
  const [scale, setScale] = useState(1);
  
  useEffect(() => {
    // Trigger pulse on reward
    const target = 1.3;
    
    const animate = () => {
      if (scale < target) {
        setScale(prev => prev + 0.05);
        requestAnimationFrame(animate);
      }
    };
    
    animate();
    
    return () => {
      // Reset on unmount
      setScale(1);
    };
  }, [xpGained, currencyGained]);
  
  return (
    <mesh scale={scale}>
      {/* reward visual */}
    </mesh>
  );
}
```

---

## Accessibility Animations

### Focus-Visible Animation

```css
/* ✅ Accessible focus ring with reduced-motion awareness */
.focus-visible-ring {
  position: absolute;
  inset: -4px;
  border: 2px solid var(--color-primary);
  border-radius: inherit;
  opacity: 0;
  transition: opacity 150ms ease-out;
}

.focus-visible-ring:focus-visible {
  opacity: 1;
}

@media (prefers-reduced-motion: reduce) {
  .focus-visible-ring:focus-visible {
    opacity: 1;
    transition: none;
    border-width: 2px;
  }
}
```

### Loading Spinner (Reduced-Motion Safe)

```html
<!-- ✅ HTML -->
<span class="spinner" aria-label="Loading focus session" role="status">
  <span class="spinner-inner" aria-hidden="true"></span>
</span>

<!-- ✅ CSS -->
.spinner {
  width: 20px; height: 20px;
  @include reduced-motion(spin 1s linear infinite, 0s);
}

@keyframes spin {
  from { transform: rotate(0deg); }
  to { transform: rotate(360deg); }
}
```

---

## Performance Budget

| Animation Type | Max Duration | Max Frame Impact | Notes |
|---|---|---|---|
| Hover/lift | 200ms | Negligible | CSS transition |
| Growth transition | 500ms | Low | Three.js keyframe |
| Reward pulse | 300ms | Negligible | CSS transform |
| Loader skeleton | 1.5s | Negligible | CSS animation |
| Particle effect | 2s | Medium | Three.js, LOD required |
| Scene camera move | 1s | Low | OrbitControls damping |

---

## violation Checklist

- [ ] Animation respects `prefers-reduced-motion`
- [ ] Duration under budget for type (see table above)
- [ ] Serves a functional UX purpose
- [ ] Tested on low-powered devices (mobile)
- [ ] No animation blocks main thread > 16ms