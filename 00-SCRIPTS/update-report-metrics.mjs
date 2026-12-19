#!/usr/bin/env node
/**
 * Recompute codebase metrics and refresh the AUTO-METRICS block in PROJECT_REPORT.md.
 *
 * Usage (from any folder):
 *   node 00-SCRIPTS/update-report-metrics.mjs
 *
 * The script only reads files and the local SQLite database. It never changes code.
 */
import { existsSync, readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const reportPath = path.join(root, 'PROJECT_REPORT.md')
const SKIP_DIRS = new Set(['.git', 'node_modules', '.venv', 'dist', 'coverage', 'test-results', 'playwright-report', 'audit-shots', '.freebuff', '.vs'])
const SKIP_PREFIXES = ['04-FRONTEND/audit/after/', '04-FRONTEND/audit/baseline/']
const CODE_EXT = new Set(['.js', '.jsx', '.mjs', '.cjs', '.ts', '.tsx', '.css', '.py', '.sql'])

const rel = (p) => path.relative(root, p).split(path.sep).join('/')
const ext = (p) => path.extname(p).toLowerCase()

function walk(dir, skip = true, acc = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name)
    const r = rel(full)
    if (entry.isDirectory()) {
      if (skip && SKIP_DIRS.has(entry.name)) continue
      if (skip && SKIP_PREFIXES.some((prefix) => `${r}/`.startsWith(prefix))) continue
      walk(full, skip, acc)
    } else if (entry.isFile()) {
      if (skip && /\.log$/i.test(entry.name)) continue
      acc.push(full)
    }
  }
  return acc
}

function lineCount(file) {
  try {
    const text = readFileSync(file, 'utf8')
    if (!text) return 0
    return text.split(/\r?\n/).length - (text.endsWith('\n') ? 1 : 0)
  } catch {
    return 0
  }
}

function dirBytes(dir) {
  if (!existsSync(dir)) return 0
  return walk(dir, false).reduce((sum, f) => sum + statSync(f).size, 0)
}

const mb = (bytes) => `${(bytes / 1048576).toFixed(2)} MB`
const num = (n) => Number(n).toLocaleString('en-US')

const files = walk(root)
const allLines = (list) => list.reduce((sum, f) => sum + lineCount(f), 0)
const has = (list, prefix) => list.filter((f) => rel(f).startsWith(prefix))
const inCode = (list, prefix) => has(list, prefix).filter((f) => CODE_EXT.has(ext(f)))

const frontendRuntime = [
  ...inCode(files, '04-FRONTEND/app/src/').filter((f) => !rel(f).startsWith('04-FRONTEND/app/src/test/')),
  ...inCode(files, '04-FRONTEND/app/entry/'),
].filter((f) => ['.js', '.jsx'].includes(ext(f)))
const frontendCss = inCode(files, '04-FRONTEND/app/src/').filter((f) => ext(f) === '.css')
const frontendTests = inCode(files, '04-FRONTEND/app/src/test/')
const backendRuntime = inCode(files, '04-FRONTEND/server/').filter(
  (f) => !rel(f).startsWith('04-FRONTEND/server/test/') && !rel(f).startsWith('04-FRONTEND/server/scripts/'),
)
const backendTestsScripts = has(files, '04-FRONTEND/server/test/').concat(has(files, '04-FRONTEND/server/scripts/')).filter((f) => CODE_EXT.has(ext(f)))
const aiCore = inCode(files, '07-AI/Retrieval/').concat(inCode(files, '07-AI/Knowledge/'))
  .filter((f) => ['.py', '.js'].includes(ext(f)) && !/\.test\.js$/.test(f))
const tooling = inCode(files, '04-FRONTEND/app/scripts/').concat(inCode(files, '00-SCRIPTS/'))
tooling.push(...files.filter((f) => path.dirname(f) === root && ext(f) === '.cmd'))
const markdown = files.filter((f) => ext(f) === '.md' && !rel(f).startsWith('16-ARCHIVE/'))
const sqlMigrations = has(files, '04-FRONTEND/server/migrations/postgres/').filter((f) => ext(f) === '.sql')

const areas = [
  ['Frontend UI (JS/JSX)', frontendRuntime],
  ['Frontend CSS', frontendCss],
  ['Backend runtime (JS)', backendRuntime],
  ['AI retrieval + knowledge', aiCore],
  ['Launchers and tooling', tooling],
  ['Database migrations (SQL)', sqlMigrations],
  ['Frontend tests', frontendTests],
  ['Backend tests + QA scripts', backendTestsScripts],
]
const codeAreas = areas.slice(0, 6)
const codeLines = allLines(codeAreas.flatMap(([, list]) => list))
const testLines = allLines([...frontendTests, ...backendTestsScripts])
const codeFiles = codeAreas.flatMap(([, list]) => list).length

const dbFile = path.join(root, '04-FRONTEND/server/data/timberloop.db')
let dbTables = 0
let dbMigrations = 0
let dbRows = 0
if (existsSync(dbFile)) {
  try {
    const { DatabaseSync } = await import('node:sqlite')
    const db = new DatabaseSync(dbFile, { readOnly: true })
    dbTables = db.prepare("SELECT COUNT(*) AS c FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").get().c
    dbMigrations = db.prepare('SELECT COUNT(*) AS c FROM schema_migrations').get().c
    for (const table of db.prepare("SELECT name FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%'").all()) {
      try { dbRows += db.prepare(`SELECT COUNT(*) AS c FROM "${table.name}"`).get().c } catch { /* skip virtual table */ }
    }
    db.close()
  } catch { /* metrics still work without SQLite */ }
}

const species = (await import(pathToFileURL(path.join(root, '04-FRONTEND/app/src/State/species.js')).href)).SPECIES
const costs = species.map((s) => Number(s.unlockCost) || 0)
const paidCosts = costs.filter((c) => c > 0)
const rarity = {}
for (const s of species) rarity[s.rarity || 'unknown'] = (rarity[s.rarity || 'unknown'] || 0) + 1

let knowledgeEntries = 0
try {
  const knowledge = JSON.parse(readFileSync(path.join(root, '07-AI/Knowledge/knowledge.json'), 'utf8'))
  knowledgeEntries = Array.isArray(knowledge) ? knowledge.length : Object.keys(knowledge).length
} catch { /* ignore */ }

const endpointRe = /(?:app|router)\.(get|post|patch|put|delete)\(\s*['"`]([^'"`]+)['"`]/g
let inlineEndpoints = 0
let routeModuleEndpoints = 0
const serverIndex = readFileSync(path.join(root, '04-FRONTEND/server/index.js'), 'utf8')
inlineEndpoints = [...serverIndex.matchAll(endpointRe)].length
for (const file of has(files, '04-FRONTEND/server/routes/')) {
  routeModuleEndpoints += [...readFileSync(file, 'utf8').matchAll(endpointRe)].length
}

const countTests = (dir) => {
  const testFiles = walk(dir, false).filter((f) => /\.test\.jsx?$/.test(f))
  const cases = testFiles.reduce((sum, f) => sum + [...readFileSync(f, 'utf8').matchAll(/\b(?:it|test)\s*\(/g)].length, 0)
  return { files: testFiles.length, cases }
}
const appTests = countTests(path.join(root, '04-FRONTEND/app/src/test'))
const serverTests = countTests(path.join(root, '04-FRONTEND/server/test'))
const e2eText = readFileSync(path.join(root, '04-FRONTEND/app/scripts/e2e-full.mjs'), 'utf8')
const e2eSteps = [...e2eText.matchAll(/await step\(/g)].length
const phaseText = readFileSync(path.join(root, '04-FRONTEND/server/scripts/phase-tests.mjs'), 'utf8')
const phaseChecks = [...phaseText.matchAll(/await check\(/g)].length

const appConfig = JSON.parse(readFileSync(path.join(root, '04-FRONTEND/app/config/package.json'), 'utf8'))
const serverConfig = JSON.parse(readFileSync(path.join(root, '04-FRONTEND/server/package.json'), 'utf8'))
const pages = readdirSync(path.join(root, '04-FRONTEND/app/src/Pages')).filter((n) => n.endsWith('.jsx')).length
const components = walk(path.join(root, '04-FRONTEND/app/src/Components'), false).filter((f) => /\.(jsx?|tsx?)$/.test(f)).length
const stores = readdirSync(path.join(root, '04-FRONTEND/app/src/State')).filter((n) => /Store\.js$/.test(n)).length

let commit = 'unknown'
try {
  commit = execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: root, encoding: 'utf8' }).trim()
} catch { /* ignore */ }

const workingBytes = files
  .filter((f) => rel(f) !== '04-FRONTEND/server/data/timberloop.db' && !rel(f).startsWith('04-FRONTEND/server/data/timberloop.db-'))
  .reduce((sum, f) => sum + statSync(f).size, 0)
const distBytes = dirBytes(path.join(root, '04-FRONTEND/app/dist'))
const dbBytes = existsSync(dbFile) ? statSync(dbFile).size : 0
const frontendDist = existsSync(path.join(root, '04-FRONTEND/app/dist')) ? true : false

const now = new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC'
const lines = []
lines.push(`_Auto-generated by \`00-SCRIPTS/update-report-metrics.mjs\` on ${now} (commit \`${commit}\`)._`)
lines.push('')
lines.push('| Metric | Value |')
lines.push('|---|---|')
lines.push(`| Source code files (non-test) | ${num(codeFiles)} |`)
lines.push(`| Source lines (non-test, no docs) | ${num(codeLines)} |`)
lines.push(`| Test + QA script lines | ${num(testLines)} |`)
lines.push(`| Markdown docs | ${num(markdown.length)} files, ${num(allLines(markdown))} lines |`)
lines.push(`| Working tree size (no node_modules/.venv/.git/dist) | ${mb(workingBytes)} (${num(files.length)} files) |`)
lines.push(`| Frontend production build (dist) | ${frontendDist ? mb(distBytes) : 'not built'} |`)
lines.push(`| SQLite database | ${mb(dbBytes)} (${num(dbBytes)} bytes), ${dbTables} tables, ${dbMigrations} SQLite migrations |`)
lines.push(`| PostgreSQL migrations | ${sqlMigrations.length} files |`)
lines.push(`| Sample SQLite database rows (all tables) | ${num(dbRows)} |`)
lines.push(`| Frontend pages | ${pages} |`)
lines.push(`| React components | ${components} |`)
lines.push(`| Zustand stores | ${stores} |`)
lines.push(`| API endpoints | ${inlineEndpoints + routeModuleEndpoints} (${inlineEndpoints} inline + ${routeModuleEndpoints} in route modules) |`)
lines.push(`| Tree species | ${species.length} total: ${species.filter((s) => !s.unlockCost).length} free + ${paidCosts.length} paid |`)
lines.push(`| Species unlock cost | ${Math.min(...paidCosts)}-${Math.max(...costs)} XP, average paid ${Math.round(paidCosts.reduce((a, b) => a + b, 0) / Math.max(1, paidCosts.length))} XP |`)
lines.push(`| Species rarity | ${Object.entries(rarity).map(([k, v]) => `${k} ${v}`).join(', ')} |`)
lines.push(`| Knowledge base entries | ${num(knowledgeEntries)} |`)
lines.push(`| Frontend deps / dev deps | ${Object.keys(appConfig.dependencies).length} / ${Object.keys(appConfig.devDependencies).length} |`)
lines.push(`| Server deps / dev deps | ${Object.keys(serverConfig.dependencies).length} / ${Object.keys(serverConfig.devDependencies).length} |`)
lines.push(`| Unit test files (frontend / server) | ${appTests.files} / ${serverTests.files} |`)
lines.push(`| Static it()/test() blocks (frontend / server) | ${appTests.cases} / ${serverTests.cases} |`)
lines.push(`| E2E step definitions (await step) | ${e2eSteps} |`)
lines.push(`| Phase / security / stress / recovery checks | ${phaseChecks} |`)
lines.push('')
lines.push('### Lines of code by area')
lines.push('')
lines.push('| Area | Files | Lines |')
lines.push('|---|---:|---:|')
for (const [name, list] of areas) {
  lines.push(`| ${name} | ${num(list.length)} | ${num(allLines(list))} |`)
}
lines.push('')

const block = `<!-- AUTO-METRICS:START -->\n${lines.join('\n')}<!-- AUTO-METRICS:END -->`
if (!existsSync(reportPath)) {
  console.error('PROJECT_REPORT.md not found. Create the report first, then run this script again.')
  process.exit(1)
}
const report = readFileSync(reportPath, 'utf8')
const markerRe = /<!-- AUTO-METRICS:START -->[\s\S]*?<!-- AUTO-METRICS:END -->/
if (!markerRe.test(report)) {
  console.error('AUTO-METRICS markers not found in PROJECT_REPORT.md.')
  process.exit(1)
}
writeFileSync(reportPath, report.replace(markerRe, block), 'utf8')
console.log('PROJECT_REPORT.md metrics updated.')
console.log(`Code: ${codeFiles} files, ${codeLines} lines; tests: ${testLines} lines; working tree: ${mb(workingBytes)}`)
