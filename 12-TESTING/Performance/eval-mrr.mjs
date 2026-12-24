// 12-TESTING/Performance/eval-mrr.mjs
//
// Retrieval quality evaluation: MRR@5 and Hit@5 of the hybrid pgvector
// pipeline against the project's own 96-case eval set
// (07-AI/Retrieval/retrieval_eval.json). Baseline to compare against: the legacy
// python lexical retriever scores MRR 0.389 (07-AI/evaluate_retrieval.py).
//
// Usage: node 12-TESTING/Performance/eval-mrr.mjs
// Requires: PostgreSQL (timberloop DB) reachable per server/.env.
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const SERVER = path.resolve(HERE, '..', '..', '04-FRONTEND', 'server')
const EVAL_JSON = path.resolve(HERE, '..', '..', '07-AI', 'Retrieval', 'retrieval_eval.json')

// Import the server's retriever via absolute file URL so its own relative
// imports (.env, embeddings.js) resolve inside the server package context.
const retrieverUrl = 'file:///' + path.join(SERVER, 'retriever.js').replace(/\\/g, '/')
const { retrieveKnowledge, reindexKnowledgeBase } = await import(retrieverUrl)

const cases = JSON.parse(readFileSync(EVAL_JSON, 'utf8'))
await reindexKnowledgeBase()

let reciprocalSum = 0
let hitAt5 = 0
let evaluated = 0
for (const c of cases) {
  const res = await retrieveKnowledge(c.query, 5)
  const ids = res.map((r) => r.id)
  let rank = 0
  for (const expected of c.expected_ids || []) {
    const idx = ids.indexOf(expected)
    if (idx >= 0) { rank = idx + 1; break }
  }
  evaluated++
  if (rank > 0) {
    reciprocalSum += 1 / rank
    if (rank <= 5) hitAt5++
  }
}

const mrr = reciprocalSum / evaluated
const hitPct = ((hitAt5 / evaluated) * 100).toFixed(1)
console.log('evaluated cases:', evaluated)
console.log('MRR@5:', mrr.toFixed(3), '(python baseline: 0.389)')
console.log('Hit@5:', hitAt5 + '/' + evaluated, '=', hitPct + '%')
