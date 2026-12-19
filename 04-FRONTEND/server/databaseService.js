import { db as appSqlite, DB_PATH as SQLITE_PATH, clampInt, getDbStats as sqliteStats } from './db.js'
import { Pool } from 'pg'
import { toSqliteSql } from './services/sqlPlaceholders.js'

const USE_POSTGRES = process.env.USE_POSTGRES === 'true'

let pgPool = null
if (USE_POSTGRES) {
  pgPool = new Pool({
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT || 5432),
    database: process.env.DB_NAME || 'timberloop',
    user: process.env.DB_USER || 'postgres',
    password: process.env.DB_PASS || '',
    max: Number(process.env.DB_POOL_MAX || 20),
    idleTimeoutMillis: Number(process.env.DB_POOL_IDLE_TIMEOUT || 30_000),
    connectionTimeoutMillis: Number(process.env.DB_POOL_CONNECTION_TIMEOUT || 5_000),
    statement_timeout: Number(process.env.DB_STATEMENT_TIMEOUT || 5_000),
    application_name: 'timberloop-server',
  })
  pgPool.on('error', (err) => {
    console.error('[database-service] PostgreSQL pool error:', err.message)
  })
}

export const IS_POSTGRES = USE_POSTGRES
export const DB_TYPE = IS_POSTGRES ? 'PostgreSQL' : 'SQLite'
export const DB_PATH = IS_POSTGRES
  ? `${process.env.DB_HOST || 'localhost'}:${process.env.DB_PORT || 5432}/${process.env.DB_NAME || 'timberloop'}`
  : SQLITE_PATH

export const db = appSqlite

export async function query(text, params = []) {
  if (IS_POSTGRES) {
    return params.length ? pgPool.query(text, params) : pgPool.query(text)
  }
  const cleanSql = toSqliteSql(text)
  const stmt = appSqlite.prepare(cleanSql)
  if (cleanSql.trim().toUpperCase().startsWith('SELECT') || cleanSql.trim().toUpperCase().startsWith('PRAGMA')) {
    const rows = params.length ? stmt.all(...params) : stmt.all()
    return { rows, rowCount: rows.length }
  } else {
    const result = params.length ? stmt.run(...params) : stmt.run()
    return { rows: [], rowCount: result.changes, lastInsertRowid: result.lastInsertRowid }
  }
}

export async function queryOne(text, params = []) {
  if (IS_POSTGRES) {
    const result = params.length ? await pgPool.query(text, params) : await pgPool.query(text)
    return result.rows[0] ?? null
  }
  const cleanSql = toSqliteSql(text)
  const stmt = appSqlite.prepare(cleanSql)
  const row = params.length ? stmt.get(...params) : stmt.get()
  return row ?? null
}

export async function queryMany(text, params = []) {
  if (IS_POSTGRES) {
    const result = params.length ? await pgPool.query(text, params) : await pgPool.query(text)
    return result.rows
  }
  const cleanSql = toSqliteSql(text)
  const stmt = appSqlite.prepare(cleanSql)
  const rows = params.length ? stmt.all(...params) : stmt.all()
  return rows ?? []
}

export async function execute(text, params = []) {
  if (IS_POSTGRES) {
    const result = params.length ? await pgPool.query(text, params) : await pgPool.query(text)
    return { rowCount: result.rowCount, command: result.command }
  }
  const cleanSql = toSqliteSql(text)
  const stmt = appSqlite.prepare(cleanSql)
  const result = params.length ? stmt.run(...params) : stmt.run()
  return { rowCount: result.changes, command: 'EXECUTE' }
}

export async function withTransaction(fn) {
  if (IS_POSTGRES && fn.length > 0) {
    const client = await pgPool.connect()
    try {
      await client.query('BEGIN')
      const result = await fn(client)
      await client.query('COMMIT')
      return result
    } catch (err) {
      try { await client.query('ROLLBACK') } catch { /* ignore */ }
      throw err
    } finally {
      client.release()
    }
  } else {
    // SQLite runs on one synchronous connection, but the callback is async
    // (it awaits password hashing and other work). Await it before COMMIT —
    // the previous synchronous helper committed before any awaited statement
    // ran and never supplied the `client` the callback expects.
    appSqlite.exec('BEGIN IMMEDIATE')
    try {
      const client = {
        query: (text, params = []) => query(text, params),
      }
      const result = await fn(client)
      appSqlite.exec('COMMIT')
      return result
    } catch (err) {
      try { appSqlite.exec('ROLLBACK') } catch { /* already rolled back */ }
      throw err
    }
  }
}

export async function getDbStats() {
  if (IS_POSTGRES) {
    try {
      const result = await pgPool.query('SELECT version()')
      return {
        type: 'PostgreSQL',
        version: result.rows[0]?.version,
        pool: {
          count: pgPool.totalCount,
          idleCount: pgPool.idleCount,
          waitingCount: pgPool.waitingCount,
        }
      }
    } catch (err) {
      return { type: 'PostgreSQL', error: err.message }
    }
  }
  return sqliteStats()
}

export async function healthCheck() {
  try {
    if (IS_POSTGRES) {
      await pgPool.query('SELECT 1 as result')
      return { healthy: true, type: 'PostgreSQL' }
    } else {
      appSqlite.prepare('SELECT 1').get()
      return { healthy: true, type: 'SQLite' }
    }
  } catch (err) {
    return { healthy: false, type: DB_TYPE, error: err.message }
  }
}

export async function close() {
  if (pgPool) {
    await pgPool.end()
  }
}

export { clampInt }

export default {
  get db() {
    return appSqlite
  },
  DB_PATH,
  query,
  queryOne,
  queryMany,
  execute,
  withTransaction,
  clampInt,
  getDbStats,
  close,
  healthCheck,
  IS_POSTGRES,
  DB_TYPE
}
