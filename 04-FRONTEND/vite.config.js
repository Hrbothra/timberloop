import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'path'

export default defineConfig({
  plugins: [react()],
  root: '.',
  resolve: {
    alias: {
      // Allow imports like: import Foo from '@/Components/Foo'
      '@': path.resolve(__dirname, '04-FRONTEND'),
    },
  },
  css: {
    postcss: './postcss.config.js',
  },
  server: {
    port: 5173,
    open: true,
    proxy: {
      // Forward API traffic to the local backend so the browser talks to a
      // same-origin /api path. This is what makes HttpOnly session cookies
      // flow correctly (cookies are host-bound, not port-bound) and mirrors
      // the production Nginx proxy.
      '/api': {
        target: process.env.VITE_PROXY_TARGET || 'http://localhost:3001',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: 'dist',
    sourcemap: true,
  },
})
