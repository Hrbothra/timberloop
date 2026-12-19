import { DatabaseSync } from 'node:sqlite'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import fs from 'node:fs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

export const DB_PATH =
  process.env.FF_DB_PATH || path.join(__dirname, 'data', 'timberloop.db')

// Ensure directory exists
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true })

export const db = new DatabaseSync(DB_PATH)

// Pragmas tuned for performance and concurrency
db.exec('PRAGMA journal_mode = WAL')
db.exec('PRAGMA foreign_keys = ON')
db.exec('PRAGMA busy_timeout = 5000')
db.exec('PRAGMA synchronous = NORMAL')
db.exec('PRAGMA cache_size = -64000')
db.exec('PRAGMA mmap_size = 268435456')
db.exec('PRAGMA page_size = 4096')
db.exec('PRAGMA temp_store = MEMORY')

// Polyfill PostgreSQL NOW() function in SQLite
if (typeof db.function === 'function') {
  db.function('now', () => new Date().toISOString())
}

export function clampInt(v, lo = 0, hi = Number.MAX_SAFE_INTEGER) {
  const n = Number(v)
  return Math.max(lo, Math.min(hi, Number.isFinite(n) ? Math.floor(n) : 0))
}

export function withTransaction(fn) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const res = fn()
    db.exec('COMMIT')
    return res
  } catch (err) {
    try {
      db.exec('ROLLBACK')
    } catch {
      // rollback may have already completed
    }
    throw err
  }
}

export function getDbStats() {
  try {
    const pageCount = db.prepare('PRAGMA page_count').get().page_count
    const pageSize = db.prepare('PRAGMA page_size').get().page_size
    const cacheSize = db.prepare('PRAGMA cache_size').get().cache_size
    return {
      type: 'SQLite',
      pageCount,
      pageSize,
      cacheSize,
      sizeInBytes: pageCount * pageSize,
      cacheSizeInBytes: cacheSize > 0 ? cacheSize * pageSize : Math.abs(cacheSize) * 1024,
    }
  } catch (err) {
    return { type: 'SQLite', error: err.message }
  }
}

export default {
  db,
  withTransaction,
  clampInt,
  getDbStats,
  DB_PATH,
}
