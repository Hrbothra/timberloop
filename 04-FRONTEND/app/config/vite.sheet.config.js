import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

// Dev-only config for the procedural tree comparison sheet in app/audit.
// It is not part of the production build (entry/index.html stays the only input).
const __dirname = path.dirname(fileURLToPath(import.meta.url))

export default defineConfig({
  plugins: [react()],
  root: path.resolve(__dirname, '..'),
  publicDir: false,
  cacheDir: path.resolve(__dirname, '../node_modules/.vite-sheet'),
  server: {
    host: '127.0.0.1',
    port: 5199,
    strictPort: true,
  },
})
