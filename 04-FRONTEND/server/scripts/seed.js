/**
 * Seed script — recreates a fresh database with a working admin account and
 * meaningful demo history so every screen (dashboard, forest, goals, roadmap,
 * chat, shop, admin panel) shows real results.
 *
 * Idempotent: rerunning only tops up missing roles/accounts, never duplicates.
 *
 * Accounts:
 *   Admin — admin@timberloop.app / Admin@12345   (full demo history + admin role)
 *   Demo  — demo@timberloop.app  / password123   (fresh regular account)
 */
import bcrypt from 'bcryptjs'
import { randomUUID } from 'node:crypto'

// The seed creates fixed demo/admin logins. Never run it in production by
// accident; a controlled setup can opt in explicitly with the env flag.
// Stop before loading the database module so no database file is opened.
if (process.env.NODE_ENV === 'production' && process.env.ALLOW_PRODUCTION_SEED !== 'true') {
  console.error('[seed] Refusing to seed demo accounts while NODE_ENV=production. Set ALLOW_PRODUCTION_SEED=true only for a controlled setup.')
  process.exit(1)
}

const { db } = await import('../db.js')
const { migrate } = await import('../migrate.js')

migrate()

const uid = () => randomUUID()
const nowIso = () => new Date().toISOString()

function dayIso(daysAgo, hour = 9, minute = 0) {
  const d = new Date()
  d.setUTCDate(d.getUTCDate() - daysAgo)
  d.setUTCHours(hour, minute, 0, 0)
  return d.toISOString()
}
function dayOnly(offsetDays) {
  const d = new Date()
  d.setUTCDate(d.getUTCDate() + offsetDays)
  return d.toISOString().slice(0, 10)
}

const ADMIN = { email: 'admin@timberloop.app', password: 'Admin@12345', username: 'admin', role: 'admin' }
const DEMO = { email: 'demo@timberloop.app', password: 'password123', username: 'demo', role: 'user' }

function ensureUser({ email, password, username, role }) {
  const existing = db.prepare('SELECT id, role FROM users WHERE email = ?').get(email)
  if (existing) {
    if ((existing.role || 'user') !== role) {
      db.prepare('UPDATE users SET role = ?, updated_at = ? WHERE id = ?').run(role, nowIso(), existing.id)
    }
    return { id: existing.id, created: false }
  }
  const id = uid()
  const created = dayIso(30, 8)
  db.prepare(`INSERT INTO users (id, email, password_hash, username, email_verified_at, created_at, updated_at, role)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(id, email, bcrypt.hashSync(password, 10), username, created, created, created, role)
  db.prepare(`INSERT INTO accounts (id, user_id, email, username, xp, cosmetic_currency, wither, daily_xp, created_at, updated_at)
    VALUES (?, ?, ?, ?, 0, 0, 0, 0, ?, ?)`)
    .run(uid(), id, email, username, created, created)
  return { id, created: true }
}

// ── Rich admin showcase data ────────────────────────────────────────────────
function seedRoadmap(userId, goalId, phases, doneCount, createdAt) {
  const roadmapId = uid()
  db.prepare('INSERT INTO roadmaps (id, goal_id, version, created_at, updated_at) VALUES (?, ?, 2, ?, ?)')
    .run(roadmapId, goalId, createdAt, createdAt)

  const flat = []
  phases.forEach((phase, pIdx) => phase.steps.forEach((step) => flat.push({ pIdx, ...step })))
  const statusAt = (i) => (i < doneCount ? 'completed' : i === doneCount ? 'in_progress' : 'not_started')

  let sortOrder = 0
  let prevStepId = null
  let globalStepIdx = 0

  phases.forEach((phase, pIdx) => {
    const indexes = flat.map((s, i) => (s.pIdx === pIdx ? i : -1)).filter((i) => i >= 0)
    const first = indexes[0]
    const last = indexes[indexes.length - 1]
    const phaseDone = last < doneCount
    const phaseActive = phaseDone || (first <= doneCount && doneCount <= last)
    const phaseStatus = phaseDone ? 'completed' : phaseActive ? 'in_progress' : 'not_started'
    const phaseId = uid()
    const phaseCompletedAt = phaseDone ? dayIso(Math.max(1, 18 - last * 2), 19) : null
    db.prepare(`INSERT INTO roadmap_nodes (id, roadmap_id, parent_id, title, description, sort_order, status, estimated_effort_minutes, completed_at, created_at, updated_at)
      VALUES (?, ?, NULL, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(phaseId, roadmapId, phase.title, phase.description, sortOrder++, phaseStatus, 60, phaseCompletedAt, createdAt, phaseCompletedAt || createdAt)

    for (const step of phase.steps) {
      const i = globalStepIdx++
      const status = statusAt(i)
      const stepId = uid()
      const completedAt = status === 'completed' ? dayIso(Math.max(1, 17 - i * 2), 18) : null
      db.prepare(`INSERT INTO roadmap_nodes (id, roadmap_id, parent_id, title, description, sort_order, status, estimated_effort_minutes, completed_at, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .run(stepId, roadmapId, phaseId, step.title, step.description, sortOrder++, status, step.effort || 45, completedAt, createdAt, completedAt || createdAt)
      if (prevStepId) {
        db.prepare('INSERT INTO roadmap_dependencies (id, node_id, depends_on_node_id, created_at) VALUES (?, ?, ?, ?)')
          .run(uid(), stepId, prevStepId, createdAt)
      }
      prevStepId = stepId
    }
  })
  return roadmapId
}

function seedAdminData(userId) {
  const hasData = db.prepare('SELECT COUNT(*) AS c FROM focus_sessions WHERE user_id = ?').get(userId).c > 0
  if (hasData) return false

  // ── Focus sessions + trees over the last 21 days (streak includes today) ──
  const perDay = [3, 2, 1, 2, 3, 2, 2, 3, 2, 1, 3, 2, 2, 3, 1, 2, 3, 2, 2, 3, 2]
  const speciesCycle = ['oak', 'maple', 'willow', 'birch', 'acacia', 'banyan', 'neem', 'gulmohar', 'poplar', 'sandalwood']
  const intents = ['Study', 'Deep work', 'Coding', 'Reading', 'Planning']
  const durations = [25, 50, 25, 45, 30, 25, 50, 25, 40, 45]
  const modes = ['pomodoro', 'deep_work']
  let n = 0
  let totalXp = 0
  let totalCosmetic = 0
  let todayXp = 0

  for (let day = 20; day >= 0; day--) {
    const count = perDay[day % perDay.length]
    for (let k = 0; k < count; k++) {
      const minutes = durations[n % durations.length]
      const startedAt = dayIso(day, 9 + k * 3, (n * 7) % 50)
      const endedAt = new Date(new Date(startedAt).getTime() + minutes * 60000).toISOString()
      const xp = minutes >= 45 ? 45 : 30
      const cosmetic = minutes >= 45 ? 12 : 8
      const sessionId = uid()
      db.prepare(`INSERT INTO focus_sessions
        (id, user_id, mode, status, outcome, started_at, ended_at, last_active_at, active_focus_seconds,
         requested_focus_seconds, reward_eligible, xp_awarded, cosmetic_awarded, intent, created_at, updated_at)
        VALUES (?, ?, ?, 'completed', 'completed', ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?)`)
        .run(sessionId, userId, modes[n % modes.length], startedAt, endedAt, endedAt, minutes * 60, minutes * 60, xp, cosmetic, intents[n % intents.length], startedAt, endedAt)

      const species = speciesCycle[n % speciesCycle.length]
      const col = n % 7
      const row = Math.floor(n / 7) % 7
      db.prepare(`INSERT INTO trees
        (id, session_id, user_id, species_id, stage, position_x, position_y, position_z, rotation_y, scale, seed, alive, focus_minutes, planted_at, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?, ?, 1, ?, ?, ?, ?)`)
        .run(uid(), sessionId, userId, species, n % 4 === 0 ? 'mature' : 'small',
          (col - 3) * 2.3 + (n % 3) * 0.3, (row - 3) * 2.3 + (n % 2) * 0.4, (n * 0.7) % 6.28,
          0.85 + (n % 5) * 0.08, 1000 + n, minutes, endedAt, startedAt, endedAt)

      totalXp += xp
      totalCosmetic += cosmetic
      if (day === 0) todayXp += xp
      n++
    }
  }

  // A few shop purchases so the shop history is not empty.
  const purchases = [
    { item: 'banyan', name: 'Banyan', cost: 350, daysAgo: 9 },
    { item: 'gulmohar', name: 'Flame Tree', cost: 375, daysAgo: 4 },
  ]
  let spentXp = 0
  for (const p of purchases) {
    db.prepare(`INSERT INTO shop_purchases (id, user_id, item_id, item_name, cost, currency, idempotency_key, created_at)
      VALUES (?, ?, ?, ?, ?, 'xp', ?, ?)`)
      .run(uid(), userId, p.item, p.name, p.cost, `seed:${userId}:${p.item}`, dayIso(p.daysAgo, 20))
    spentXp += p.cost
  }

  db.prepare('UPDATE accounts SET xp = ?, cosmetic_currency = ?, daily_xp = ?, updated_at = ? WHERE user_id = ?')
    .run(Math.max(0, totalXp - spentXp), totalCosmetic, Math.min(300, todayXp), nowIso(), userId)
  db.prepare('INSERT OR IGNORE INTO ratings (user_id, rating, wins, losses, draws, updated_at) VALUES (?, 1140, 7, 2, 1, ?)')
    .run(userId, nowIso())

  // ── Goals + roadmaps ─────────────────────────────────────────────────────
  const goals = [
    {
      title: 'Master React fundamentals',
      description: 'Build a deep, practical understanding of modern React: hooks, state, routing and testing.',
      category: 'learning', priority: 3, status: 'active', target: dayOnly(45), done: 4, createdDaysAgo: 16,
      phases: [
        { title: 'Map the fundamentals', description: 'Build a mental model of the core concepts before practising them.', steps: [
          { title: 'List the 5 core topics', description: 'Components, props, state, effects and rendering.', effort: 25 },
          { title: 'Collect 2 trusted resources', description: 'Pick the official docs plus one project-based course.', effort: 25 },
          { title: 'Write a one-page study plan', description: 'Block 3 focused sessions per week in the calendar.', effort: 30 },
        ] },
        { title: 'Guided practice', description: 'Work through small, focused exercises that target one concept at a time.', steps: [
          { title: 'Build a small hooks demo', description: 'Use useState and useEffect in a tiny real UI.', effort: 45 },
          { title: 'Refactor state with useReducer', description: 'Move complex state transitions into a reducer.', effort: 50 },
          { title: 'Add client-side routing', description: 'Split the demo into routes with shared layout.', effort: 45 },
        ] },
        { title: 'Build a capstone project', description: 'Apply everything in one real deliverable that proves your skill.', steps: [
          { title: 'Design the data model', description: 'Sketch entities, API shapes and error states.', effort: 45 },
          { title: 'Ship core features', description: 'Build the main flow end-to-end and deploy it.', effort: 90 },
          { title: 'Add tests and accessibility checks', description: 'Cover key interactions and keyboard navigation.', effort: 60 },
        ] },
        { title: 'Teach, review and sustain', description: 'Explain what you learned, close gaps and keep a steady practice loop.', steps: [
          { title: 'Write a retrospective', description: 'Note what clicked and what still feels shaky.', effort: 25 },
          { title: 'Teach one concept to someone', description: 'Explain it in plain words without notes.', effort: 30 },
          { title: 'Plan the next learning goal', description: 'Choose the next skill based on gaps you found.', effort: 20 },
        ] },
      ],
    },
    {
      title: 'Run a 5K in 8 weeks',
      description: 'Go from occasional jogger to a comfortable, injury-free 5K.',
      category: 'health', priority: 2, status: 'active', target: dayOnly(56), done: 3, createdDaysAgo: 11,
      phases: [
        { title: 'Baseline & setup', description: 'Measure where you are today and set up a safe routine.', steps: [
          { title: 'Record a baseline walk-run', description: 'Note distance, pace and how you felt.', effort: 30 },
          { title: 'Pick 3 weekly run days', description: 'Keep them fixed and easy to repeat.', effort: 15 },
          { title: 'Get fitted for shoes', description: 'Prevents shin splints and keeps the habit pleasant.', effort: 45 },
        ] },
        { title: 'Build the base', description: 'Grow consistency with easy sessions that protect recovery.', steps: [
          { title: 'Three easy 20-minute jogs', description: 'Conversational pace only.', effort: 60 },
          { title: 'Extend one run to 30 minutes', description: 'Keep the other two short and slow.', effort: 60 },
          { title: 'Track sleep and soreness', description: 'Back off early if recovery dips.', effort: 15 },
        ] },
        { title: 'Progressive overload', description: 'Add distance gradually while tracking how you feel.', steps: [
          { title: 'Run 3.5K without stopping', description: 'Steady pace, no sprint finish.', effort: 45 },
          { title: 'Run 4.5K once', description: 'Test fuelling and pacing.', effort: 55 },
          { title: 'Run 5K in training', description: 'Prove the distance a week before test day.', effort: 60 },
        ] },
        { title: 'Test and maintain', description: 'Prove the goal, then lock in a sustainable plan.', steps: [
          { title: 'Book a test day', description: 'Pick a route and invite a friend.', effort: 10 },
          { title: 'Run the 5K', description: 'Easy start, strong finish.', effort: 40 },
          { title: 'Set the next running goal', description: 'Keep momentum with a 10K build or weekly routine.', effort: 15 },
        ] },
      ],
    },
    {
      title: 'Launch my portfolio website',
      description: 'Design, build and ship a portfolio that wins freelance clients.',
      category: 'career', priority: 1, status: 'paused', target: dayOnly(90), done: 0, createdDaysAgo: 6,
      phases: [
        { title: 'Define the target', description: 'Clarify the clients and work you want to attract.', steps: [
          { title: 'Research 5 target clients', description: 'Note what they look for and how they describe value.', effort: 40 },
          { title: 'Write your positioning line', description: 'One sentence on who you help and how.', effort: 25 },
          { title: 'Choose 3 case studies', description: 'Pick the projects that support that positioning.', effort: 30 },
        ] },
        { title: 'Build proof of work', description: 'Create case-study pages that show outcomes, not just screenshots.', steps: [
          { title: 'Wireframe the home page', description: 'One clear call to action above the fold.', effort: 45 },
          { title: 'Write the case studies', description: 'Problem, approach, result for each.', effort: 90 },
          { title: 'Build and deploy the site', description: 'Ship a fast, accessible static build.', effort: 120 },
        ] },
        { title: 'Launch & outreach', description: 'Ship the work and start conversations with the right people.', steps: [
          { title: 'Ask 3 people for feedback', description: 'Get notes before going public.', effort: 30 },
          { title: 'Share on your channels', description: 'Post a short walkthrough of one case study.', effort: 30 },
          { title: 'Message 5 warm leads', description: 'Personal, specific, short.', effort: 45 },
        ] },
      ],
    },
    {
      title: 'Learn conversational Spanish',
      description: 'Hold a 15-minute everyday conversation within three months.',
      category: 'learning', priority: 2, status: 'active', target: dayOnly(75), done: 0, createdDaysAgo: 1,
      roadmap: false,
      phases: [],
    },
    {
      title: 'Build a daily focus habit',
      description: 'Complete at least one deep-focus session every day for two weeks.',
      category: 'personal', priority: 3, status: 'completed', target: dayOnly(-2), done: 4, createdDaysAgo: 24,
      phases: [
        { title: 'Start small', description: 'Make the first week easy enough to be inevitable.', steps: [
          { title: 'One 25-minute session daily', description: 'Same time every day, phone in another room.', effort: 25 },
          { title: 'Pick a consistent trigger', description: 'Coffee, desk, favourite playlist.', effort: 15 },
        ] },
        { title: 'Make it stick', description: 'Review the streak and protect it.', steps: [
          { title: 'Complete 14 days in a row', description: 'Never miss twice.', effort: 350 },
          { title: 'Write a retrospective', description: 'What made the habit easy or hard?', effort: 20 },
        ] },
      ],
    },
  ]

  const goalIds = []
  for (const g of goals) {
    const id = uid()
    goalIds.push(id)
    const createdAt = dayIso(g.createdDaysAgo, 10)
    const updatedAt = g.status === 'completed' ? dayIso(2, 18) : dayIso(1, 16)
    db.prepare(`INSERT INTO goals (id, user_id, title, description, category, target_date, priority, status, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
      .run(id, userId, g.title, g.description, g.category, g.target, g.priority, g.status, createdAt, updatedAt)
    if (g.roadmap !== false) seedRoadmap(userId, id, g.phases, g.done, createdAt)
  }

  // ── Chat history ─────────────────────────────────────────────────────────
  const convId = uid()
  const convAt = dayIso(3, 14)
  db.prepare('INSERT INTO chat_conversations (id, user_id, title, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
    .run(convId, userId, 'How do I plan my React roadmap?', convAt, convAt)
  const chat = [
    ['user', 'I want to master React fundamentals in about 6 weeks. Where should I start?', 0],
    ['assistant', 'Start with the five core ideas — components, props, state, effects and rendering — then spend most of your time building. A good rhythm is three 50-minute sessions per week: one concept session, one guided practice session, and one session pushing your capstone project forward. Your "Master React fundamentals" roadmap already splits this into four phases; finish the first three steps this week so you have a clear plan and two trusted resources.', 2],
    ['user', 'How do I stay consistent when work gets busy?', 5],
    ['assistant', 'Shrink the floor instead of breaking the streak: on busy days do one 25-minute session on the next roadmap step. Protect a fixed time slot, pick a single intent before you start (for example "Coding"), and let the tree reward mark the win. Consistency compounds faster than long weekend sessions.', 7],
  ]
  for (const [role, content, minuteOffset] of chat) {
    const at = new Date(new Date(convAt).getTime() + minuteOffset * 60000).toISOString()
    db.prepare('INSERT INTO chat_messages (id, conversation_id, user_id, role, content, model, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(uid(), convId, userId, role, content, role === 'assistant' ? 'coach' : null, at)
  }

  // ── Audit events for admin activity feed ─────────────────────────────────
  const events = [
    ['register', 30], ['login', 20], ['session.complete', 14], ['goal.create', 16],
    ['roadmap.generate', 16], ['session.complete', 9], ['login', 5], ['session.complete', 2],
    ['login', 1], ['session.complete', 0],
  ]
  for (const [type, daysAgo] of events) {
    db.prepare('INSERT INTO audit_events (id, user_id, event_type, ip, meta, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(uid(), userId, type, '127.0.0.1', JSON.stringify({ seeded: true }), dayIso(daysAgo, 11))
  }

  return true
}

// ── Ranked leaderboard demo competitors (idempotent) ───────────────────────
const RANKED_BOTS = [
  { username: 'CanopyQueen', email: 'canopyqueen@demo.timberloop', rating: 1480, xp: 6420, wins: 34, losses: 8, draws: 3, cosmetic: 'title_elder' },
  { username: 'RedwoodRunner', email: 'redwoodrunner@demo.timberloop', rating: 1410, xp: 5890, wins: 29, losses: 10, draws: 4, cosmetic: 'title_keeper' },
  { username: 'CedarSprint', email: 'cedarsprint@demo.timberloop', rating: 1355, xp: 5110, wins: 26, losses: 11, draws: 2, cosmetic: null },
  { username: 'FernFocus', email: 'fernfocus@demo.timberloop', rating: 1295, xp: 4540, wins: 22, losses: 10, draws: 5, cosmetic: null },
  { username: 'MossMind', email: 'mossmind@demo.timberloop', rating: 1240, xp: 3980, wins: 19, losses: 12, draws: 3, cosmetic: null },
  { username: 'WillowWork', email: 'willowwork@demo.timberloop', rating: 1185, xp: 3420, wins: 16, losses: 11, draws: 2, cosmetic: null },
  { username: 'PinePulse', email: 'pinepulse@demo.timberloop', rating: 1135, xp: 2890, wins: 14, losses: 12, draws: 4, cosmetic: null },
  { username: 'BirchBuilder', email: 'birchbuilder@demo.timberloop', rating: 1090, xp: 2410, wins: 11, losses: 9, draws: 2, cosmetic: null },
  { username: 'AcornArc', email: 'acornarc@demo.timberloop', rating: 1045, xp: 1980, wins: 9, losses: 10, draws: 1, cosmetic: null },
  { username: 'SproutScout', email: 'sproutscout@demo.timberloop', rating: 1010, xp: 1520, wins: 7, losses: 8, draws: 2, cosmetic: null },
  { username: 'TimberTide', email: 'timbertide@demo.timberloop', rating: 965, xp: 1140, wins: 5, losses: 9, draws: 2, cosmetic: null },
  { username: 'LeafLoom', email: 'leafloom@demo.timberloop', rating: 925, xp: 790, wins: 4, losses: 11, draws: 1, cosmetic: null },
]

function seedRankedCompetitors() {
  const dummyHash = bcrypt.hashSync(uid() + '-bot-disabled', 10)
  const created = dayIso(25, 10)
  let added = 0
  for (const bot of RANKED_BOTS) {
    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(bot.email)
    const userId = existing ? existing.id : uid()
    if (!existing) {
      db.prepare(`INSERT INTO users (id, email, password_hash, username, email_verified_at, created_at, updated_at, role)
        VALUES (?, ?, ?, ?, ?, ?, ?, 'user')`)
        .run(userId, bot.email, dummyHash, bot.username, created, created, created)
      db.prepare(`INSERT INTO accounts (id, user_id, email, username, xp, cosmetic_currency, wither, daily_xp, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, 40, 0, 0, ?, ?)`)
        .run(uid(), userId, bot.email, bot.username, bot.xp, created, created)
      added++
    } else {
      db.prepare('UPDATE accounts SET xp = ?, updated_at = ? WHERE user_id = ?').run(bot.xp, nowIso(), userId)
    }
    db.prepare(`INSERT INTO ratings (user_id, rating, wins, losses, draws, updated_at)
      VALUES (?, ?, ?, ?, ?, ?)
      ON CONFLICT(user_id) DO UPDATE SET rating = excluded.rating, wins = excluded.wins, losses = excluded.losses, draws = excluded.draws, updated_at = excluded.updated_at`)
      .run(userId, bot.rating, bot.wins, bot.losses, bot.draws, nowIso())
  }
  return added
}

// ── Run ─────────────────────────────────────────────────────────────────────
const admin = ensureUser(ADMIN)
const seeded = admin.created ? seedAdminData(admin.id) : false
const demo = ensureUser(DEMO)
const botsAdded = seedRankedCompetitors()

console.log(`[seed] admin: ${ADMIN.email} / ${ADMIN.password} (${admin.created ? 'created with demo history' : 'already existed'})`)
if (admin.created && !seeded) console.log('[seed] admin showcase data skipped (existing sessions found)')
console.log(`[seed] demo:  ${DEMO.email} / ${DEMO.password} (${demo.created ? 'created' : 'already existed'})`)
console.log(`[seed] ranked competitors: ${RANKED_BOTS.length} synced (${botsAdded} newly added)`)
console.log('[seed] done')
