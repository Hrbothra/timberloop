import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// Strict layout: config lives in app/config, entry files (index.html, main.jsx,
// App.jsx) in the leaf folder app/entry, and source in app/src.
export default defineConfig({
  plugins: [react()],
  root: path.resolve(__dirname, '../entry'),
  publicDir: path.resolve(__dirname, '../public'),
  envDir: path.resolve(__dirname, '../env'),
  cacheDir: path.resolve(__dirname, '../node_modules/.vite'),
  resolve: {
    alias: {
      '@': path.resolve(__dirname, '../src'),
    },
  },
  css: {
    postcss: path.resolve(__dirname, './postcss.config.js'),
  },
  server: {
    port: 5173,
    open: false,
    proxy: {
      // Forward API traffic to the local backend so the browser talks to a
      // same-origin /api path.
      '/api': {
        target: process.env.VITE_PROXY_TARGET || 'http://127.0.0.1:3001',
        changeOrigin: true,
      },
    },
  },
  build: {
    outDir: path.resolve(__dirname, '../dist'),
    emptyOutDir: true,
    // Source maps expose the original source code. Keep them off in the
    // production build; set VITE_SOURCEMAP=true only for a private debug build.
    sourcemap: process.env.VITE_SOURCEMAP === 'true',
    chunkSizeWarningLimit: 1000,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [{
            name: 'three',
            test: /[\\/]node_modules[\\/](?:three|@react-three[\\/](?:fiber|drei))[\\/]/,
          }],
        },
      },
    },
  },
})
