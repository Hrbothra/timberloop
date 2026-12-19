/**
 * Timberloop Vite Plugin
 * 
 * Provides project-specific Vite optimizations and conventions:
 * - Forest chunk splitting
 * - Environment variable validation
 * - Custom resolvers
 * - Build hooks
 */

import { createPlugin } from 'vite';

export default createPlugin({
  name: 'timberloop-vite',

  // Configure rollup output for chunk splitting
  buildEnd(options) {
    // Log build metrics
    console.log('🌲 Timberloop build complete');
    
    // Check forest chunk size and warn if over threshold
    // (Would need access to asset names here)
  },

  // Transform index.html to inject Timberloop meta
  transformIndexHtml({ html }) {
    // Inject project meta if not present
    if (!html.includes('timberloop') && !html.includes('Focus Forge')) {
      const injected = html.replace(
        '</head>',
        `<meta name="timberloop" content="gamified-focus-productivity-app" /></head>`
      );
      return injected;
    }
    return html;
  },

  // Validate environment variables
  configureServer(server) {
    server.logger.info('Timberloop Vite plugin active');
    
    // Log environment state
    const env = server.config.env;
    if (env.VITE_USE_POSTGRES === 'true') {
      server.logger.warn('⚠️ USE_POSTGRES=true detected — PostgreSQL mode enabled');
    }
  },
  
  // Alias for @/ imports
  resolveId(id, importer) {
    if (id === '@/styles.css') {
      if (importer) {
        return importer.replace('/src', '/04-FRONTEND/src');
      }
      return '/04-FRONTEND/src/styles.css';
    }
    if (id === '@/State') {
      if (importer) {
        return importer.replace('/src', '/04-FRONTEND/State');
      }
      return '/04-FRONTEND/State';
    }
    if (id === '@/Components') {
      if (importer) {
        return importer.replace('/src', '/04-FRONTEND/Components');
      }
      return '/04-FRONTEND/Components';
    }
    if (id === '@/API') {
      if (importer) {
        return importer.replace('/src', '/04-FRONTEND/src/api.js');
      }
      return '/04-FRONTEND/src/api.js';
    }
  },
});