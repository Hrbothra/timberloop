import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..')
const ignoredNames = new Set([
  '.git', 'node_modules', 'dist', 'coverage', '.vite', '.vitest', '.venv', 'venv',
  '.qa-run', 'qa-tmp', 'test-results', 'playwright-report', 'Logs', 'audit-shots',
  '.agents', '.freebuff', '.vs', '__pycache__',
])
const ignoredRelative = new Set([
  '04-FRONTEND/server/data', '04-FRONTEND/data', '04-FRONTEND/screenshots', '04-FRONTEND/audit/after',
  '04-FRONTEND/audit/before', '04-FRONTEND/audit-shots', '04-FRONTEND/public/models',
])
const meaningfulExtensions = new Set([
  '.md', '.txt', '.json', '.yml', '.yaml', '.toml', '.ini', '.sql', '.js', '.jsx',
  '.ts', '.tsx', '.mjs', '.cjs', '.css', '.scss', '.html', '.sh', '.py', '.ps1',
  '.xml', '.svg', '.mmd', '.mmm', '.conf', '.example', '.gitignore', '.gitattributes',
])
const meaningfulNames = new Set(['Dockerfile', 'Makefile', 'LICENSE', 'NOTICE'])
const missing = []
const addReadmes = process.argv.includes('--add-readmes')

function folderPurpose(relative) {
  if (relative.startsWith('01-REPORT-DATA/')) return 'Research evidence belongs here. Record source URLs, access dates, and the product question each artifact supports.'
  if (relative.startsWith('02-PRODUCT/Features')) return 'Feature briefs belong here. Describe user value, acceptance criteria, dependencies, and implementation status.'
  if (relative.startsWith('02-PRODUCT/Roadmap')) return 'Product sequencing belongs here. Tie priorities to evidence and mark dates as estimates unless committed.'
  if (relative.startsWith('02-PRODUCT/User-Stories')) return 'User stories belong here with a user role, desired outcome, and testable acceptance criteria.'
  if (relative.startsWith('02-PRODUCT/UX-Flows')) return 'User journey and interaction flow specifications belong here. Keep them aligned with implemented routes and accessible states.'
  if (relative.startsWith('03-DESIGN') && /assets/i.test(relative)) return 'Design assets belong here. Preserve source attribution and licensing, and document how runtime code consumes each asset set.'
  if (relative.startsWith('03-DESIGN/Components')) return 'Reusable component concepts belong here. Include states, accessibility expectations, and links to implemented components.'
  if (relative.startsWith('03-DESIGN/Typography')) return 'Typography choices belong here, including font licensing and fallback information.'
  if (relative.startsWith('03-DESIGN')) return 'Design system references belong here. Keep tokens and interaction guidance consistent with frontend implementation.'
  if (relative.startsWith('04-FRONTEND/server/migrations')) return 'Database migrations are append-only schema changes. Keep SQLite and PostgreSQL migrations in their respective subdirectories.'
  if (relative.startsWith('04-FRONTEND/public/mediapipe')) return 'Third-party MediaPipe runtime assets are served from this directory. Preserve license notices and do not edit generated vendor files.'
  if (relative === '04-FRONTEND/src') return 'Frontend source entry points and package-specific modules belong here. Keep feature logic cohesive and covered by focused tests.'
  if (relative === '05-BACKEND') return 'Legacy backend references are retained for migration history. The active API runs from 04-FRONTEND/server.'
  if (relative.startsWith('06-DATABASE/Models')) return 'Database entity and relationship models belong here. Keep diagrams aligned with checked-in migrations.'
  if (relative.startsWith('06-DATABASE/Schema')) return 'Database schema references belong here. Update documentation when the executable migration set changes.'
  if (relative.startsWith('07-AI/Agents')) return 'Archived AI-agent plans belong here. Treat them as reference material unless a current feature imports or runs them.'
  if (relative.startsWith('08-INTEGRATIONS/Payments')) return 'Payment integration notes belong here. Payments are outside the current launch scope and require approved product and security review.'
  if (relative.startsWith('08-INTEGRATIONS')) return 'External integration adapters and provider notes belong here. Keep credentials out of source and inject them through deployment configuration.'
  if (relative.startsWith('11-SECURITY/Rate-Limiting')) return 'Rate-limit policies belong here. The API currently uses process-local limits and should stay single-instance until a shared store is added.'
  if (relative.startsWith('11-SECURITY')) return 'Security architecture and operational guidance belong here. Keep procedures consistent with the active implementation and threat model.'
  if (relative.startsWith('12-TESTING/Unit')) return 'Unit tests belong here for deterministic domain and service behavior. Keep external systems behind injectable boundaries.'
  if (relative.startsWith('12-TESTING/UI')) return 'UI behavior tests belong here. Prefer accessible role-based assertions and cover loading, empty, error, and success states.'
  if (relative.startsWith('12-TESTING/Test-Cases')) return 'Test case specifications belong here. Each case should identify setup, action, expected result, and the suite that executes it.'
  if (relative.startsWith('12-DEVOPS/Docker/06-DATABASE')) return 'Legacy Docker database setup references are retained for traceability. The supported Compose file uses active server migrations.'
  if (relative.startsWith('13-DEVOPS/Monitoring')) return 'Monitoring guidance belongs here, including health semantics, key service signals, and actionable alert thresholds.'
  if (relative.startsWith('13-DEVOPS')) return 'Production runtime and delivery configuration belong here. Keep image paths, ports, secrets, and health checks aligned with the active API.'
  if (relative.startsWith('14-DOCUMENTATION/Evidence') && /screenshots/i.test(relative)) return 'Screenshot evidence belongs here. Add the scenario, date, build, and browser in a nearby caption or report.'
  if (relative.startsWith('14-DOCUMENTATION/Evidence')) return 'Project evidence belongs here. Attribute captures to a date, build, browser, and scenario; keep generated output out of source control.'
  if (relative.startsWith('14-DOCUMENTATION/memory')) return 'Durable project decisions belong here with rationale, owner, and decision date.'
  if (relative.startsWith('15-RULE-BOOK')) return 'Repository contribution rules belong here. Keep guidance actionable and consistent with root contributor documentation.'
  if (relative.startsWith('16-ARCHIVE')) return 'Historical project material is retained here for reference. It is not part of the supported runtime or active test path.'
  if (relative === '.github') return 'Repository automation configuration belongs here. Keep workflows in workflows/ and use paths relative to the repository root.'
  if (relative === '.githooks') return 'Repository hooks belong here. Keep each hook fast, deterministic, and aligned with CI checks.'
  if (relative.startsWith('04-FRONTEND/.github')) return 'Frontend-specific automation belongs here. Call scripts that exist in the frontend package.'
  if (relative.startsWith('04-FRONTEND/14-DOCUMENTATION')) return 'Frontend engineering references belong here when they describe implementation details specific to this package.'
  return `This directory groups ${path.posix.basename(relative).replaceAll('-', ' ')} material within ${path.posix.basename(path.posix.dirname(relative))}. Keep related implementation or documentation together, and record source, ownership, and test guidance where relevant.`
}

function visit(dir) {
  const relative = path.relative(root, dir).split(path.sep).join('/')
  if (relative && ignoredRelative.has(relative)) return
  const entries = fs.readdirSync(dir, { withFileTypes: true })
  const files = entries.filter((entry) => entry.isFile())
  const hasMeaningfulFile = files.some((entry) => {
    const ext = path.extname(entry.name).toLowerCase()
    return meaningfulNames.has(entry.name) || entry.name.startsWith('README') ||
      meaningfulExtensions.has(ext) || entry.name === '.gitignore' || entry.name === '.gitattributes'
  })
  if (!hasMeaningfulFile) {
    missing.push(relative || '.')
    if (addReadmes) {
      const title = path.posix.basename(relative || 'Project root').replaceAll('-', ' ')
      fs.writeFileSync(path.join(dir, 'README.md'), `# ${title}\n\n${folderPurpose(relative)}\n`)
    }
  }
  for (const entry of entries) {
    if (!entry.isDirectory() || ignoredNames.has(entry.name)) continue
    visit(path.join(dir, entry.name))
  }
}

visit(root)
if (missing.length && !addReadmes) {
  console.error(`Folders without direct code or explanatory text (${missing.length}):`)
  for (const dir of missing) console.error(`- ${dir}`)
  process.exitCode = 1
} else if (!missing.length) {
  console.log('Every maintained folder has direct code or explanatory text.')
} else {
  console.log(`Added a purpose note to ${missing.length} folders.`)
}
