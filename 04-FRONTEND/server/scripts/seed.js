import bcrypt from 'bcryptjs'
import { randomUUID } from 'node:crypto'
import { db } from '../db.js'
import { migrate } from '../migrate.js'

const EMAIL = 'demo@focusforge.app'
const PASSWORD = 'password123'
const USERNAME = 'demo'

// Seeds a demo account. Idempotent: if the account already exists it is left
// untouched (no duplicate rows, no balance reset).
async function seed() {
  migrate()

  const existing = db.prepare(`SELECT id FROM users WHERE email = ?`).get(EMAIL)
  if (existing) {
    console.log(`[seed] demo user already exists (${EMAIL}) — skipped.`)
    return
  }

  const userId = randomUUID()
  const passwordHash = await bcrypt.hash(PASSWORD, 12)
  const now = new Date().toISOString()

  const insertUser = db.prepare(`INSERT INTO users (id, email, password_hash, username, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)`)
  const insertAccount = db.prepare(`INSERT INTO accounts (id, user_id, email, username, xp, cosmetic_currency, wither, created_at, updated_at)
    VALUES (?, ?, ?, ?, 0, 0, 0, ?, ?)`)
  const accountId = randomUUID()

  db.exec('BEGIN')
  try {
    insertUser.run(userId, EMAIL, passwordHash, USERNAME, now, now)
    insertAccount.run(accountId, userId, EMAIL, USERNAME, now, now)
    db.exec('COMMIT')
  } catch (err) {
    db.exec('ROLLBACK')
    throw err
  }

  console.log(`[seed] created demo user: ${EMAIL} / ${PASSWORD} (id=${userId})`)
}

seed().catch((err) => {
  console.error('[seed] failed:', err)
  process.exit(1)
})