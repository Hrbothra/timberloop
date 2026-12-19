import { defineConfig } from '@playwright/test'

/**
 * Audit runner. `npx playwright test` starts the API + Vite dev servers when
 * they are not already running, seeds a local audit session, then sweeps every
 * route for runtime errors, failed requests, accessibility violations, and
 * mobile overflow.
 */
export default defineConfig({
  testDir: '../../audit',
  testMatch: /.*\.spec\.ts/,
  timeout: 90_000,
  expect: { timeout: 7_000 },
  fullyParallel: false,
  workers: 1,
  retries: 0,
  reporter: [['list']],
  globalSetup: '../../audit/global-setup.mjs',
  use: {
    baseURL: 'http://127.0.0.1:5173',
    storageState: '../../audit/auth-state.json',
    screenshot: 'only-on-failure',
    trace: 'off',
  },
  projects: [
    { name: 'desktop', use: { viewport: { width: 1440, height: 900 } } },
    { name: 'mobile', use: { viewport: { width: 390, height: 844 } } },
  ],
  webServer: {
    command: 'node ../scripts/dev.mjs',
    url: 'http://127.0.0.1:5173',
    reuseExistingServer: true,
    timeout: 120_000,
  },
})
