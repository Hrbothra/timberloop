# Vite Conventions — Timberloop / Focus Forge

This directory contains Vite-specific configuration patterns, plugin conventions, and build optimization guidance.

## Configuration (`vite.config.js`)

```js
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    // Project-specific plugins
    // vitePluginReactIcons, // as needed
  ],
  
  // Root source directory
  resolve: {
    alias: {
      '@': '/04-FRONTEND/src',
      '@State': '/04-FRONTEND/State',
      '@Components': '/04-FRONTEND/Components',
      '@API': '/04-FRONTEND/src/api.js',
    },
  },
  
  // Development server
  server: {
    port: 5173,
    strictPort: true,
    host: true,
    open: true,
    cors: true,
  },
  
  // Build output
  build: {
    target: 'es2022',
    minify: 'esbuild',
    sourcemap: true,
    // Forest chunk optimization
    rollupOptions: {
      output: {
        // Manual chunk splitting for 3D dependencies
        manualChunks(id) {
          if (id.includes('three')) {
            return 'three';
          }
          if (id.includes('drei')) {
            return 'drei';
          }
        },
      },
    },
  },
  
  // Environment variables
  envPrefix: ['VITE_'],
  define: {
    'process.env': process.env,
  },
})
```

## Environment Variables

| Variable | Purpose | Default / Example |
|---|---|---|
| `VITE_API_BASE_URL` | API base endpoint | `http://localhost:3001` |
| `VITE_USE_POSTGRES` | PostgreSQL toggle (false = SQLite) | `false` |
| `VITE_THEME` | Theme preference | `system` |

## Build Metrics (target/benchmark)

| Metric | Target | Current (assessment) |
|---|---|---|
| Total modules | < 1,200 | 1,088 ✅ |
| Main JS chunk | < 400 kB | 375.96 kB ✅ |
| Forest JS chunk | < 500 kB | 847.80 kB ⚠️ |
| Gzip main JS | < 120 kB | 122.03 kB ⚠️ |
| Build duration | < 15s | 16.30 s ⚠️ |

## Optimization Priorities (from Chapter 6)

1. **Split forest bundle** — Lazy-load Three.js/models, reduce 847 kB forest chunk
2. **Production source maps** — Intentional policy for deploy artifacts
3. **Dependency analysis** — Remove unused peer dependencies
4. **Cache headers** — Configure nginx/CDN caching for static assets

## Development Workflow

```bash
# Start dev server
npm run dev

# Lint check
npm run lint

# Production build
npm run build

# Preview production build
npm run preview
```