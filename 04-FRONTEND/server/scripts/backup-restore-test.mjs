/* global process, console */
/**
 * backup-restore-test.mjs — proves the SQLite backup and restore path works.
 *
 * Creates a throwaway database, writes sample rows, takes an online backup
 * with VACUUM INTO, restores it to a new file (what a disaster recovery run
 * does), then checks integrity and row counts on the restored copy.
 *
 * Run from 04-FRONTEND/server:  npm run test:backup
 */
import assert from 'node:assert/strict'
import { copyFileSync, existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'

const TMP = mkdtempSync(path.join(tmpdir(), 'timberloop-backup-'))
const SOURCE = path.join(TMP, 'source.db')
const BACKUP = path.join(TMP, 'backup.db')
const RESTORED = path.join(TMP, 'restored.db')

const results = []
function check(name, fn) {
  try {
    fn()
    results.push({ name, ok: true })
    console.log(`PASS  ${name}`)
  } catch (err) {
    results.push({ name, ok: false, error: err.message })
    console.log(`FAIL  ${name}\n      ${err.message}`)
  }
}

try {
  const source = new DatabaseSync(SOURCE)
  source.exec(`
    PRAGMA journal_mode = WAL;
    CREATE TABLE users (
      id TEXT PRIMARY KEY,
      email TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE TABLE focus_sessions (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      outcome TEXT
    );
  `)
  const insertUser = source.prepare('INSERT INTO users (id, email, created_at) VALUES (?, ?, ?)')
  const insertSession = source.prepare('INSERT INTO focus_sessions (id, user_id, outcome) VALUES (?, ?, ?)')
  for (let i = 1; i <= 3; i++) insertUser.run(`user-${i}`, `user-${i}@example.test`, '2026-12-21T00:00:00.000Z')
  insertSession.run('s-1', 'user-1', 'completed')
  insertSession.run('s-2', 'user-2', 'failed')

  const escapedBackup = BACKUP.replace(/'/g, "''")
  source.exec(`VACUUM INTO '${escapedBackup}'`)
  source.close()

  check('online backup creates a backup file', () => {
    assert.ok(existsSync(BACKUP), 'backup file was not created')
  })

  // Restore = copy the backup to a fresh path and open it as a database.
  copyFileSync(BACKUP, RESTORED)
  const restored = new DatabaseSync(RESTORED)

  check('restored database passes PRAGMA integrity_check', () => {
    const row = restored.prepare('PRAGMA integrity_check').get()
    assert.equal(row.integrity_check, 'ok')
  })

  check('restored rows match the source data', () => {
    assert.equal(restored.prepare('SELECT COUNT(*) AS c FROM users').get().c, 3)
    assert.equal(restored.prepare('SELECT COUNT(*) AS c FROM focus_sessions').get().c, 2)
    const completed = restored.prepare("SELECT COUNT(*) AS c FROM focus_sessions WHERE outcome = 'completed'").get().c
    assert.equal(completed, 1)
    assert.equal(restored.prepare('SELECT email FROM users WHERE id = ?').get('user-2').email, 'user-2@example.test')
  })

  restored.close()
} finally {
  try { rmSync(TMP, { recursive: true, force: true }) } catch { /* best effort */ }
}

const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} backup/restore checks passed`)
if (failed.length) process.exitCode = 1
