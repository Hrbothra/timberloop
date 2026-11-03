import { Pool } from 'pg'

const pool = new Pool({
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 5432),
  database: process.env.DB_NAME || 'focusforge_test',
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASS || '',
})

export default async function globalSetup() {
  let client
  try {
    client = await pool.connect()

    // Create test database if it doesn't exist
    try {
      await client.query(`CREATE DATABASE ${process.env.DB_NAME || 'focusforge_test'}`)
    } catch {
      /* database may already exist — ignore */
    }

    client.release()
    client = await pool.connect()

    // Run migrations
    const { readdirSync, readFileSync } = await import('node:fs')
    const { join } = await import('node:path')
    const migrationsDir = join(process.cwd(), 'migrations', 'postgres')
    const files = readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort()

    for (const file of files) {
      const sql = readFileSync(join(migrationsDir, file), 'utf8')
      await client.query(sql)
    }

    // Create schema_migrations tracking table
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `)

    console.log(`[global-setup] Test database ready with ${files.length} migrations`)
  } catch (err) {
    console.error('[global-setup] PostgreSQL unavailable:', err.message)
    console.error('[global-setup] Tests requiring PostgreSQL will be skipped')
  } finally {
    if (client) client.release()
    await pool.end()
  }

  return async () => {
    // Teardown: close all connections (best-effort, may already be closed)
    try {
      await pool.end()
    } catch { /* pool may already be closed */ }
  }
}