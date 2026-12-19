import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import { migrate } from '../migrate.js'

function transactionFor(database) {
  return (callback) => {
    database.exec('BEGIN IMMEDIATE')
    try {
      const result = callback()
      database.exec('COMMIT')
      return result
    } catch (error) {
      database.exec('ROLLBACK')
      throw error
    }
  }
}

describe('SQLite migrations', () => {
  it('creates and idempotently upgrades the verified-email token schema', () => {
    const database = new DatabaseSync(':memory:')
    try {
      expect(migrate(database, transactionFor(database))).toBe(12)
      database.prepare(`INSERT INTO users (id, email, password_hash, username, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?)`).run('user-1', 'user@example.test', 'hash', 'user', '2026-01-01', '2026-01-01')
      database.prepare(`INSERT INTO auth_tokens (id, user_id, purpose, token_hash, expires_at)
        VALUES (?, ?, ?, ?, ?)`).run('token-1', 'user-1', 'password_reset', 'a'.repeat(64), '2027-01-01')

      expect(migrate(database, transactionFor(database))).toBe(12)
      expect(database.prepare("SELECT name FROM pragma_table_info('focus_sessions') WHERE name = 'last_active_at'").get()?.name).toBe('last_active_at')
      expect(database.prepare('SELECT COUNT(*) AS count FROM auth_tokens').get().count).toBe(1)
      expect(() => database.prepare(`INSERT INTO auth_tokens (id, user_id, purpose, token_hash, expires_at)
        VALUES (?, ?, ?, ?, ?)`).run('token-2', 'user-1', 'unknown', 'b'.repeat(64), '2027-01-01')).toThrow()
    } finally {
      database.close()
    }
  })
})
