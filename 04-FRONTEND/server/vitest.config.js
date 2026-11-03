import { defineConfig } from 'vitest/config';

const testDbName = process.env.TEST_DB_NAME || 'focusforge_test';

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    // Point all tests at the PostgreSQL test database.
    // Tests that require PostgreSQL will be skipped if DATABASE_URL is not set.
    env: {
      DATABASE_URL: process.env.DATABASE_URL || `postgres://postgres:postgres@localhost:5432/${testDbName}`,
      DB_HOST: process.env.DB_HOST || 'localhost',
      DB_PORT: process.env.DB_PORT || '5432',
      DB_NAME: process.env.DB_NAME || testDbName,
      DB_USER: process.env.DB_USER || 'postgres',
      DB_PASS: process.env.DB_PASS || 'postgres',
      NODE_ENV: 'test',
      USE_POSTGRES: 'true',
    },
    fileParallelism: false,
    // globalSetup runs migrations against the test database before tests.
    // If PostgreSQL is unavailable, the setup will fail and tests will be skipped.
    globalSetup: './test/globalSetup.js',
    coverage: {
      provider: 'v8',
      reporter: ['text', 'json', 'html'],
      exclude: [
        'node_modules/',
        'dist/',
        'scripts/',
        '**/*.config.js',
        'vitest.config.js',
        '**/*.test.{js}',
      ],
    },
  },
});