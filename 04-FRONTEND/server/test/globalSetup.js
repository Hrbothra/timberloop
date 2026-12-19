import { Pool } from 'pg'

const dbName = process.env.TEST_DB_NAME || 'timberloop_test'
const connection = {
  host: process.env.DB_HOST || 'localhost',
  port: Number(process.env.DB_PORT || 5432),
  user: process.env.DB_USER || 'postgres',
  password: process.env.DB_PASS || '',
}

export default async function globalSetup() {
  let admin
  let pool
  try {
    // Create the test database from the maintenance DB when it is missing.
    // A client cannot create the database it is connected to.
    admin = new Pool({ ...connection, database: 'postgres' })
    const exists = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName])
    if (exists.rowCount === 0) {
      await admin.query(`CREATE DATABASE "${dbName.replace(/"/g, '""')}"`)
    }
    await admin.end()
    admin = null

    pool = new Pool({ ...connection, database: dbName })

    // Run migrations
    const { readdirSync, readFileSync } = await import('node:fs')
    const { join } = await import('node:path')
    const migrationsDir = join(process.cwd(), 'migrations', 'postgres')
    const files = readdirSync(migrationsDir).filter((f) => f.endsWith('.sql')).sort()

    for (const file of files) {
      const sql = readFileSync(join(migrationsDir, file), 'utf8')
      await pool.query(sql)
    }

    // Create schema_migrations tracking table
    await pool.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `)

    console.log(`[global-setup] Test database "${dbName}" ready with ${files.length} migrations`)
  } catch (err) {
    console.error('[global-setup] PostgreSQL unavailable:', err.message)
    console.error('[global-setup] Tests requiring PostgreSQL will be skipped')
  } finally {
    if (admin) await admin.end().catch(() => {})
    if (pool) await pool.end().catch(() => {})
  }

  return async () => {
    // Teardown: connections are already closed above (best-effort).
  }
}
