import { defineConfig } from 'vitest/config';
import { config as loadEnv } from 'dotenv';
import { fileURLToPath } from 'node:url';

// Load local database defaults from server/.env (existing env vars win).
// Tests always run against the dedicated test database.
loadEnv({ path: fileURLToPath(new URL('./.env', import.meta.url)), quiet: true });

const testDbName = process.env.TEST_DB_NAME || 'timberloop_test';
const dbHost = process.env.DB_HOST || 'localhost';
const dbPort = process.env.DB_PORT || '5432';
const dbUser = process.env.DB_USER || 'postgres';
const dbPass = process.env.DB_PASS || 'postgres';
// Pin DB_NAME for globalSetup and test workers so the dev database is never used.
process.env.DB_NAME = testDbName;

export default defineConfig({
  test: {
    globals: true,
    environment: 'node',
    // Point all tests at the PostgreSQL test database.
    // Tests that require PostgreSQL will be skipped if the database is unreachable.
    env: {
      DATABASE_URL: process.env.DATABASE_URL || `postgres://${dbUser}:${dbPass}@${dbHost}:${dbPort}/${testDbName}`,
      DB_HOST: dbHost,
      DB_PORT: dbPort,
      DB_NAME: testDbName,
      DB_USER: dbUser,
      DB_PASS: dbPass,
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
        '**/*.test.{js}',
      ],
    },
  },
});
