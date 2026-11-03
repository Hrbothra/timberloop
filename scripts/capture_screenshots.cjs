const { chromium } = require('playwright');
const { DatabaseSync } = require('node:sqlite');
const { createHash, randomUUID } = require('node:crypto');
const path = require('node:path');
const fs = require('node:fs');

const DB_PATH = path.resolve('04-FRONTEND/server/data/focusforge.db');
const SCREENSHOT_DIR = path.resolve('docs/final-year-report/screenshots');
fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);

function now() { return new Date().toISOString(); }
function sha256(text) { return createHash('sha256').update(text).digest('hex'); }

console.log('[seed] Seeding rich demo data for report screenshots...');

const DEMO_USER_ID = 'demo-report-student-001';
const DEMO_EMAIL = 'alex.morgan@demo.timberloop.app';
const DEMO_TOKEN = 'demo-report-playwright-token-2026';
const DEMO_TOKEN_HASH = sha256(DEMO_TOKEN);

// Ensure user & account
db.prepare('DELETE FROM users WHERE id = ? OR email = ?').run(DEMO_USER_ID, DEMO_EMAIL);

db.prepare(`
  INSERT INTO users (id, email, password_hash, username, created_at, updated_at)
  VALUES (?, ?, '$2a$12$e80yqUqI5Y8Z6gH0kM9jMe8QZ6p1/2u8g8QZ6p1/2u8g8QZ6p1/2u', 'Alex Morgan', ?, ?)
`).run(DEMO_USER_ID, DEMO_EMAIL, now(), now());

db.prepare(`
  INSERT INTO accounts (id, user_id, email, username, xp, cosmetic_currency, wither, created_at, updated_at)
  VALUES (?, ?, ?, 'Alex Morgan', 520, 180, 0, ?, ?)
`).run('demo-account-001', DEMO_USER_ID, DEMO_EMAIL, now(), now());

// Active session token
const expiresAt = new Date(Date.now() + 30 * 24 * 3600 * 1000).toISOString();
db.prepare(`
  INSERT INTO sessions (id, user_id, token_hash, created_at, expires_at)
  VALUES (?, ?, ?, ?, ?)
`).run('demo-session-001', DEMO_USER_ID, DEMO_TOKEN_HASH, now(), expiresAt);

// Goals
const g1 = 'demo-goal-thesis-01';
const g2 = 'demo-goal-algo-02';
const g3 = 'demo-goal-health-03';

db.prepare(`DELETE FROM goals WHERE user_id = ?`).run(DEMO_USER_ID);

db.prepare(`
  INSERT INTO goals (id, user_id, title, description, category, target_date, priority, status, created_at, updated_at)
  VALUES
    (?, ?, 'Complete Master’s Thesis & Defense', 'Final technical dissertation, comprehensive benchmark evaluation, and oral defense presentation.', 'Academic', '2026-12-15', 3, 'active', datetime('now'), datetime('now')),
    (?, ?, 'Advanced Distributed Systems Mastery', 'Master consensus algorithms, Paxos, Raft, and distributed transaction semantics.', 'Engineering', '2026-11-30', 2, 'active', datetime('now'), datetime('now')),
    (?, ?, 'Consistent Deep Work Habit (3h/day)', 'Daily uninterrupted focus blocks before midday without smartphone or messaging distractions.', 'Habits', '2026-11-20', 1, 'active', datetime('now'), datetime('now'))
`).run(g1, DEMO_USER_ID, g2, DEMO_USER_ID, g3, DEMO_USER_ID);

const r1 = 'demo-roadmap-thesis-01';
db.prepare(`DELETE FROM roadmaps WHERE goal_id = ?`).run(g1);
db.prepare(`INSERT INTO roadmaps (id, goal_id, version, created_at, updated_at) VALUES (?, ?, 4, datetime('now'), datetime('now'))`).run(r1, g1);

const n1 = 'demo-node-01';
const n2 = 'demo-node-02';
const n3 = 'demo-node-03';
const n4 = 'demo-node-04';
const n5 = 'demo-node-05';

db.prepare(`DELETE FROM roadmap_nodes WHERE roadmap_id = ?`).run(r1);
db.prepare(`
  INSERT INTO roadmap_nodes (id, roadmap_id, parent_id, title, description, sort_order, status, estimated_effort_minutes, completed_at, created_at, updated_at)
  VALUES
    (?, ?, NULL, 'Comprehensive Literature Review', 'Survey 35 peer-reviewed papers on gamification & cognitive psychology.', 1, 'completed', 360, datetime('now', '-5 days'), datetime('now'), datetime('now')),
    (?, ?, NULL, 'Empirical Experiment Methodology Design', 'Formulate testable hypotheses, control groups, and latency metrics.', 2, 'completed', 240, datetime('now', '-2 days'), datetime('now'), datetime('now')),
    (?, ?, NULL, 'System Benchmark Implementation', 'Instrument high-precision perf telemetry, database query tracing, and bundle analysis.', 3, 'in_progress', 180, NULL, datetime('now'), datetime('now')),
    (?, ?, NULL, 'Statistical Evaluation & Findings Synthesis', 'Conduct ANOVA significance tests on focus duration and retention rates.', 4, 'not_started', 240, NULL, datetime('now'), datetime('now')),
    (?, ?, NULL, 'Dissertation Write-Up & Oral Defense', 'Compile final 60-page PDF report and presentation slide deck.', 5, 'not_started', 480, NULL, datetime('now'), datetime('now'))
`).run(
  n1, r1,
  n2, r1,
  n3, r1,
  n4, r1,
  n5, r1
);

db.prepare(`
  INSERT INTO roadmap_dependencies (id, node_id, depends_on_node_id, created_at)
  VALUES
    (?, ?, ?, datetime('now')),
    (?, ?, ?, datetime('now')),
    (?, ?, ?, datetime('now')),
    (?, ?, ?, datetime('now'))
`).run(
  randomUUID(), n2, n1,
  randomUUID(), n3, n2,
  randomUUID(), n4, n3,
  randomUUID(), n5, n4
);

// Trees
db.prepare(`DELETE FROM trees WHERE user_id = ?`).run(DEMO_USER_ID);
db.prepare(`
  INSERT INTO trees (id, session_id, user_id, species_id, stage, position_x, position_y, position_z, rotation_y, scale, seed, alive, focus_minutes, planted_at, created_at, updated_at)
  VALUES
    (?, NULL, ?, 'oak', 'mature', 0, 0, 0, 0.4, 1.2, 101, 1, 50, datetime('now', '-3 days'), datetime('now', '-3 days'), datetime('now', '-3 days')),
    (?, NULL, ?, 'pine', 'elder', 4, 0, -3, 1.2, 1.4, 202, 1, 50, datetime('now', '-2 days'), datetime('now', '-2 days'), datetime('now', '-2 days')),
    (?, NULL, ?, 'birch', 'young', -3, 0, 2, 0.8, 1.0, 303, 1, 25, datetime('now', '-1 days'), datetime('now', '-1 days'), datetime('now', '-1 days')),
    (?, NULL, ?, 'cherry_blossom', 'sapling', 2, 0, 4, 2.1, 0.8, 404, 1, 25, datetime('now', '-2 hours'), datetime('now', '-2 hours'), datetime('now', '-2 hours'))
`).run(
  randomUUID(), DEMO_USER_ID,
  randomUUID(), DEMO_USER_ID,
  randomUUID(), DEMO_USER_ID,
  randomUUID(), DEMO_USER_ID
);

console.log('[seed] Seeding completed successfully.');

async function run() {
  console.log('[browser] Launching Playwright Chromium...');
  const browser = await chromium.launch({ headless: true });
  
  // 1. Desktop Context
  const context = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
  });

  await context.addCookies([
    { name: 'ff_session', value: DEMO_TOKEN, domain: 'localhost', path: '/' },
    { name: 'ff_csrf', value: 'demo-csrf-token-12345', domain: 'localhost', path: '/' },
  ]);

  const page = await context.newPage();

  // Navigate to login once to initialize origin and populate localStorage
  await page.goto('http://localhost:5173/login', { waitUntil: 'networkidle' });

  await page.evaluate(() => {
    const userState = {
      state: {
        isAuthenticated: true,
        email: 'alex.morgan@demo.timberloop.app',
        displayName: 'Alex Morgan',
        avatarInitial: 'A',
        joinedAt: '2026-09-01T08:00:00.000Z',
      },
      version: 0,
    };
    localStorage.setItem('ff-user-v2', JSON.stringify(userState));

    const accountsState = {
      state: {
        accounts: {
          'alex.morgan@demo.timberloop.app': {
            id: 'demo-account-001',
            email: 'alex.morgan@demo.timberloop.app',
            username: 'Alex Morgan',
            xp: 520,
            cosmetics: 180,
            wither: 0,
            dailyXp: 90,
            trees: [
              { id: 't1', speciesId: 'oak', stage: 'mature', alive: true, focusMinutes: 50, plantedAt: '2026-11-01T10:00:00.000Z' },
              { id: 't2', speciesId: 'pine', stage: 'elder', alive: true, focusMinutes: 50, plantedAt: '2026-11-02T11:00:00.000Z' },
              { id: 't3', speciesId: 'birch', stage: 'young', alive: true, focusMinutes: 25, plantedAt: '2026-11-02T16:00:00.000Z' },
              { id: 't4', speciesId: 'cherry_blossom', stage: 'sapling', alive: true, focusMinutes: 25, plantedAt: '2026-11-03T09:00:00.000Z' },
            ],
            sessions: [
              { id: 's1', mode: 'pomodoro', status: 'completed', outcome: 'completed', requestedFocusSeconds: 1500, activeFocusSeconds: 1500, xpAwarded: 30, cosmeticAwarded: 10, startedAt: '2026-11-01T09:35:00.000Z', endedAt: '2026-11-01T10:00:00.000Z' },
              { id: 's2', mode: 'pomodoro', status: 'completed', outcome: 'completed', requestedFocusSeconds: 3000, activeFocusSeconds: 3000, xpAwarded: 30, cosmeticAwarded: 10, startedAt: '2026-11-02T10:10:00.000Z', endedAt: '2026-11-02T11:00:00.000Z' },
              { id: 's3', mode: 'pomodoro', status: 'completed', outcome: 'completed', requestedFocusSeconds: 1500, activeFocusSeconds: 1500, xpAwarded: 30, cosmeticAwarded: 10, startedAt: '2026-11-03T08:35:00.000Z', endedAt: '2026-11-03T09:00:00.000Z' },
            ],
            unlockedSpecies: ['oak', 'pine', 'birch', 'cherry_blossom'],
          },
        },
      },
      version: 0,
    };
    localStorage.setItem('ff-accounts-v1', JSON.stringify(accountsState));
  });

  async function snap(url, filename, delayMs = 1500) {
    console.log(`[snap] Capturing ${url} -> ${filename}`);
    await page.goto(`http://localhost:5173${url}`, { waitUntil: 'networkidle' });
    await page.waitForTimeout(delayMs);
    await page.screenshot({ path: path.join(SCREENSHOT_DIR, filename), fullPage: false });
    console.log(`[snap] Saved ${filename}`);
  }

  // 1. Dashboard
  await snap('/dashboard', '01-dashboard-overview.png', 1500);

  // 2. Active Session Timer
  await snap('/session', '02-focus-session-timer.png', 1500);

  // 3. 3D Forest
  await snap('/forest', '03-forest-3d-visualization.png', 3000);

  // 4. Species Shop
  await snap('/shop', '04-tree-species-shop.png', 1500);

  // 5. Goals Overview
  await snap('/goals', '05-goals-dashboard.png', 1500);

  // 6. Interactive Roadmap DAG
  await snap(`/roadmap/${g1}`, '06-roadmap-dag-view.png', 2000);

  // 7. Statistics
  await snap('/statistics', '07-productivity-analytics.png', 1800);

  // 8. AI Coach
  await snap('/chat', '08-ai-coach-interface.png', 1800);

  // 9. Settings
  await snap('/settings', '09-settings-configuration.png', 1500);

  // 10. Account Profile
  await snap('/account', '10-account-profile.png', 1500);

  // 11. Login Screen (Unauthenticated)
  console.log('[snap] Capturing unauthenticated login screen...');
  const unauthContext = await browser.newContext({
    viewport: { width: 1440, height: 900 },
    deviceScaleFactor: 2,
  });
  const unauthPage = await unauthContext.newPage();
  await unauthPage.goto('http://localhost:5173/login', { waitUntil: 'networkidle' });
  await unauthPage.waitForTimeout(1000);
  await unauthPage.screenshot({ path: path.join(SCREENSHOT_DIR, '00-login-authentication.png') });
  console.log('[snap] Saved 00-login-authentication.png');
  await unauthContext.close();

  // 12. Mobile Viewport (iPhone 14)
  console.log('[snap] Capturing mobile responsive viewports...');
  const mobileContext = await browser.newContext({
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 2,
    isMobile: true,
  });
  await mobileContext.addCookies([
    { name: 'ff_session', value: DEMO_TOKEN, domain: 'localhost', path: '/' },
    { name: 'ff_csrf', value: 'demo-csrf-token-12345', domain: 'localhost', path: '/' },
  ]);
  const mobilePage = await mobileContext.newPage();
  await mobilePage.goto('http://localhost:5173/login', { waitUntil: 'networkidle' });
  await mobilePage.evaluate(() => {
    localStorage.setItem('ff-user-v2', JSON.stringify({
      state: {
        isAuthenticated: true,
        email: 'alex.morgan@demo.timberloop.app',
        displayName: 'Alex Morgan',
        avatarInitial: 'A',
      },
      version: 0,
    }));
  });

  await mobilePage.goto('http://localhost:5173/dashboard', { waitUntil: 'networkidle' });
  await mobilePage.waitForTimeout(1500);
  await mobilePage.screenshot({ path: path.join(SCREENSHOT_DIR, '11-mobile-dashboard.png') });
  console.log('[snap] Saved 11-mobile-dashboard.png');

  await mobilePage.goto(`http://localhost:5173/goals`, { waitUntil: 'networkidle' });
  await mobilePage.waitForTimeout(1500);
  await mobilePage.screenshot({ path: path.join(SCREENSHOT_DIR, '12-mobile-goals.png') });
  console.log('[snap] Saved 12-mobile-goals.png');

  await mobileContext.close();
  await context.close();
  await browser.close();
  console.log('[browser] All screenshots captured successfully with full authenticated UI states!');
}

run().catch((err) => {
  console.error('[error] Playwright script failed:', err);
  process.exit(1);
});
