import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import Database from 'better-sqlite3'
import bcrypt from 'bcryptjs'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const DB_PATH = path.join(__dirname, '..', 'data', 'timberloop.db')
const db = new Database(DB_PATH)

const FAKE_USERS = [
  { username: 'ForestKing', email: 'forestking@demo.app', rating: 1450, xp: 8500, streak: 45, speciesCount: 12 },
  { username: 'FocusMaster', email: 'focusmaster@demo.app', rating: 1380, xp: 7200, streak: 38, speciesCount: 10 },
  { username: 'DeepWorkPro', email: 'deepworkpro@demo.app', rating: 1320, xp: 6800, streak: 32, speciesCount: 9 },
  { username: 'PomodoroQueen', email: 'pomodoroqueen@demo.app', rating: 1280, xp: 6200, streak: 28, speciesCount: 8 },
  { username: 'ZenCoder', email: 'zencoder@demo.app', rating: 1250, xp: 5900, streak: 25, speciesCount: 7 },
  { username: 'TreeHugger', email: 'treehugger@demo.app', rating: 1190, xp: 5200, streak: 22, speciesCount: 6 },
  { username: 'FlowState', email: 'flowstate@demo.app', rating: 1150, xp: 4800, streak: 19, speciesCount: 5 },
  { username: 'MindfulDev', email: 'mindfuldev@demo.app', rating: 1120, xp: 4500, streak: 17, speciesCount: 5 },
  { username: 'CodeGardener', email: 'codegardener@demo.app', rating: 1080, xp: 4100, streak: 15, speciesCount: 4 },
  { username: 'FocusNinja', email: 'focusninja@demo.app', rating: 1050, xp: 3800, streak: 12, speciesCount: 3 },
  { username: 'SessionSage', email: 'sessionsage@demo.app', rating: 1020, xp: 3400, streak: 10, speciesCount: 3 },
  { username: 'TimerTitan', email: 'timertitan@demo.app', rating: 1000, xp: 3000, streak: 8, speciesCount: 2 },
  { username: 'ForestRanger', email: 'forestranger@demo.app', rating: 980, xp: 2600, streak: 6, speciesCount: 2 },
  { username: 'FocusApprentice', email: 'focusapprentice@demo.app', rating: 950, xp: 2200, streak: 4, speciesCount: 1 },
  { username: 'NewbieGrower', email: 'newbiegrower@demo.app', rating: 900, xp: 1800, streak: 2, speciesCount: 1 },
]

const SPECIES = [
  'oak', 'pine', 'birch', 'maple', 'willow', 'cedar', 'spruce', 'redwood',
  'sequoia', 'baobab', 'ginkgo', 'magnolia', 'cherry', 'palm', 'bamboo',
  'acacia', 'eucalyptus', 'jasmine', 'lavender', 'rose'
]

function randomUUID() {
  return crypto.randomUUID()
}

function seed() {
  console.log('[seed-fake] Starting...')
  const passwordHash = bcrypt.hashSync('demo123', 12)
  const now = new Date().toISOString()

  // Insert users, accounts, ratings, trees, sessions
  const insertUser = db.prepare(`
    INSERT OR IGNORE INTO users (id, email, password_hash, username, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `)
  const insertAccount = db.prepare(`
    INSERT OR IGNORE INTO accounts (id, user_id, email, username, xp, cosmetic_currency, wither, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 0, 0, ?, ?)
  `)
  const insertRating = db.prepare(`
    INSERT OR IGNORE INTO ratings (user_id, rating, wins, losses, draws, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `)
  const insertTree = db.prepare(`
    INSERT OR IGNORE INTO trees (id, user_id, session_id, species_id, stage, position_x, position_y, position_z, rotation_y, scale, seed, alive, focus_minutes, planted_at, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  const insertFocusSession = db.prepare(`
    INSERT OR IGNORE INTO focus_sessions (id, user_id, mode, status, outcome, started_at, ended_at, active_focus_seconds, requested_focus_seconds, reward_eligible, xp_awarded, cosmetic_awarded, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `)
  const insertMonkConfig = db.prepare(`
    INSERT OR IGNORE INTO monk_mode_configs (user_id, enabled, blocked_domains, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?)
  `)

  // Species catalog for tree diversity
  const speciesCatalog = SPECIES

  for (let i = 0; i < FAKE_USERS.length; i++) {
    const u = FAKE_USERS[i]
    const userId = randomUUID()
    const accountId = randomUUID()

    // User
    insertUser.run(userId, u.email, passwordHash, u.username, now, now)

    // Account with XP
    insertAccount.run(accountId, userId, u.email, u.username, u.xp, now, now)

    // Rating
    const wins = Math.floor(Math.random() * 20) + 5
    const losses = Math.floor(Math.random() * 10)
    const draws = Math.floor(Math.random() * 5)
    insertRating.run(userId, u.rating, wins, losses, draws, now)

    // Monk mode config (some enabled, some not)
    const blockedDomains = JSON.stringify([
      'facebook.com', 'twitter.com', 'instagram.com', 'tiktok.com',
      'youtube.com', 'reddit.com', 'netflix.com', 'twitch.tv'
    ])
    const enabled = Math.random() > 0.5 ? 1 : 0
    insertMonkConfig.run(userId, enabled, blockedDomains, now, now)

    // Trees (owned species)
    const ownedSpecies = speciesCatalog.slice(0, u.speciesCount)
    for (const species of ownedSpecies) {
      const treeId = randomUUID()
      const plantedAt = new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000).toISOString()
      insertTree.run(
        treeId, userId, null, species, 'mature',
        Math.random() * 200 - 100, // position_x
        Math.random() * 200 - 100, // position_y
        Math.random() * 200 - 100, // position_z
        Math.random() * 360,       // rotation_y
        1.0,                       // scale
        Math.floor(Math.random() * 1000) + 1, // seed
        1,                         // alive
        Math.floor(Math.random() * 45) + 15,  // focus_minutes
        plantedAt,                 // planted_at
        now,                       // created_at
        now                        // updated_at
      )
    }

    // Focus sessions for streak
    for (let d = 0; d < u.streak; d++) {
      const sessionDate = new Date()
      sessionDate.setDate(sessionDate.getDate() - d)
      sessionDate.setHours(9, 0, 0, 0)
      const startedAt = sessionDate.toISOString()
      const endedAt = new Date(sessionDate.getTime() + 45 * 60 * 1000).toISOString()
      insertFocusSession.run(
        randomUUID(), userId, 'pomodoro', 'completed', 'completed',
        startedAt, endedAt,
        45 * 60,  // active_focus_seconds
        45 * 60,  // requested_focus_seconds
        1,        // reward_eligible
        Math.floor(Math.random() * 200) + 50, // xp_awarded
        0,        // cosmetic_awarded
        now,      // created_at
        now       // updated_at
      )
    }

    console.log(`[seed-fake] Created ${u.username} (rating: ${u.rating}, xp: ${u.xp})`)
  }

  console.log('[seed-fake] Done!')
}

seed()
db.close()