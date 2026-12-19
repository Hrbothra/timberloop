/** @type {import('vite').UserConfig} */
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwind from '@tailwindcss/vite';
import timberloopPlugin from './timberloop-plugin.mjs';

export default defineConfig({
  plugins: [
    react(),
    tailwind(),
    timberloopPlugin(),
    // Add project-specific plugins here
  ],
  
  // Personalized configuration
  server: {
    port: 5173,
    open: true,
    strictPort: true,
    host: true,
    proxy: {
      // Proxy API requests to backend during development
      '/api': {
        target: 'http://localhost:3001',
        changeOrigin: true,
        secure: false,
        rewrite: (path) => path,
      },
    },
  },
  
  // Personalized build settings
  build: {
    // Chunk splitting for 3D/forest assets
    rollupOptions: {
      output: {
        manualChunks(id) {
          // Split Three.js related chunks
          if (id.includes('three') || id.includes('drei')) {
            return 'vendor-three';
          }
          // Split Timberloop-specific chunks
          if (id.includes('store') || id.includes('session')) {
            return 'vendor-state';
          }
          if (id.includes('forest')) {
            return 'vendor-forest';
          }
        },
      },
    },
    
    // Code splitting hints
    chunkSizeWarningLimit: 500, // Warn if chunk exceeds 500 kB
    
    // Minification settings
    minify: 'esbuild',
    esbuildOptions: (opts) => {
      // Preserve process.env for client-side use
      if (opts.define) {
        opts.define['process.env'] = JSON.stringify(process.env);
      }
    },
  },
  
  // Environment configuration
  envPrefix: ['VITE_'],
  
  // CSS configuration
  css: {
    // Preprocessor configuration
    preprocessorOptions: {
      scss: {
        quietDeps: true,
      },
    },
  },
  
  // Optimizations
  optimizeDeps: {
    include: [
      'zustand',
      'react-router-dom',
      'three',
      'react-three-fiber',
      'drei',
    ],
    exclude: ['@ffmpeg/'],
  },
});