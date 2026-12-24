// Structural test for the context builder — run with: node Retrieval/contextBuilder.test.js
// The builder imports the PostgreSQL layer (pg + DATABASE_URL), so this test checks
// the module surface from source without opening a database connection.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const dir = path.dirname(fileURLToPath(import.meta.url))
const builderSource = readFileSync(path.join(dir, '../Services/contextBuilder.js'), 'utf8')
const indexSource = readFileSync(path.join(dir, '../Services/index.js'), 'utf8')

const expected = [
  ['buildGoalAnalysisContext', 'function'],
  ['buildRoadmapGenerationContext', 'function'],
  ['buildNextActionContext', 'function'],
  ['buildRoadmapAnalysisContext', 'function'],
  ['CONTEXT_SCHEMA_VERSION', 'const'],
]

for (const [name, kind] of expected) {
  const decl = kind === 'function' ? `export\\s+(async\\s+)?function\\s+${name}\\b` : `export\\s+const\\s+${name}\\b`
  assert.match(builderSource, new RegExp(decl), `${name} is not exported by contextBuilder.js`)
  assert.match(indexSource, new RegExp(`\\b${name}\\b`), `${name} is not re-exported by Services/index.js`)
}

console.log('contextBuilder.test.js: all expected exports are present')
