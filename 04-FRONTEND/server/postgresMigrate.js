import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { execute, IS_POSTGRES, query, queryOne } from './databaseService.js'

const migrationsDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'migrations', 'postgres')

export async function migratePostgres() {
  if (!IS_POSTGRES) throw new Error('PostgreSQL migrations require USE_POSTGRES=true.')

  await query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    version INTEGER PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
  )`)

  const files = fs.readdirSync(migrationsDir).filter((file) => /^\d+_.+\.sql$/.test(file)).sort()
  let current = 0
  for (const file of files) {
    const version = Number(file.slice(0, file.indexOf('_')))
    const applied = await queryOne('SELECT version FROM schema_migrations WHERE version = $1', [version])
    if (applied) {
      current = Math.max(current, version)
      continue
    }

    await query(fs.readFileSync(path.join(migrationsDir, file), 'utf8'))
    await execute('INSERT INTO schema_migrations (version) VALUES ($1)', [version])
    current = Math.max(current, version)
  }

  return current
}
