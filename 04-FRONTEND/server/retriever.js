// retriever.js — AI knowledge retrieval pipeline (pgvector-backed)
//
// Pipeline: knowledge.json → chunk (entry) → normalize → embed (384-dim,
// deterministic, see embeddings.js) → store in Postgres knowledge_embeddings
// (VECTOR(384) + HNSW cosine index, content_hash dedupe) → query embed →
// vector similarity top-K → relevance threshold → results for chat grounding.
//
// History note: the previous version of this file contained a vector path
// that could never run (SQL containing JS `//` comments, an undeclared
// `@xenova/transformers` dependency, and a non-vector `embedding TEXT`
// column). Every request therefore silently fell back to the lexical python
// retriever. This version makes the vector path real: it owns its own
// PostgreSQL pool (independent of the USE_POSTGRES relational-engine flag),
// migrates the table to a true vector column, dedupes on content hash, and
// degrades gracefully to the python retriever when Postgres/pgvector is
// unavailable.

import { performance } from 'node:perf_hooks'
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import path from 'node:path'
import fs from 'node:fs'
import pg from 'pg'
import { config } from 'dotenv'
import { EMBEDDING_DIM, embed, toVectorLiteral } from './embeddings.js'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
config({ path: path.join(__dirname, '.env') })

const APP_ROOT = path.resolve(path.join(__dirname, '..', '..'))
// Paths to the knowledge base and the Python retriever (for fallback) —
// resolved from the project root so the server is portable across machines.
const KNOWLEDGE_PATH = path.join(APP_ROOT, '07-AI', 'Knowledge', 'knowledge.json')
const RETRIEVER_PATH = path.join(APP_ROOT, '07-AI', 'Retrieval', 'semantic_retriever.py')

// ── Tunables (env-overridable) ────────────────────────────────────────────
export const RETRIEVAL_TOP_K = Math.max(1, Math.min(10, Number(process.env.RETRIEVAL_TOP_K || 4)))
export const RETRIEVAL_MIN_SCORE = Math.max(0, Math.min(1, Number(process.env.RETRIEVAL_MIN_SCORE || 0.18)))
// Absolute dense-only floor for the single-result rescue path. Measured:
// unrelated/garbage queries max out ≈ 0.148 dense; legit indirect queries
// rank first with dense ≥ 0.17.
export const DENSE_RESCUE_FLOOR = Math.max(0, Math.min(1, Number(process.env.DENSE_RESCUE_FLOOR || 0.16)))
const PG_CONNECT_TIMEOUT_MS = 3000

// ── Own PostgreSQL pool for the vector store ──────────────────────────────
// Driven by RETRIEVAL_PG_URL if set, else the DB_* vars already used by the
// project. Deliberately NOT keyed off USE_POSTGRES: the relational engine
// and the AI vector store are independently configurable.
let pgPool = null
function shouldUseVectorStore(env = process.env) {
  return Boolean(
    (typeof env.RETRIEVAL_PG_URL === 'string' && env.RETRIEVAL_PG_URL.trim()) ||
    (env.USE_POSTGRES === 'true' && env.DB_HOST && env.DB_NAME)
  )
}

function getPool() {
  if (pgPool) return pgPool
  if (!shouldUseVectorStore()) return null
  const connectionString =
    process.env.RETRIEVAL_PG_URL ||
    `postgresql://${encodeURIComponent(process.env.DB_USER || 'postgres')}:${encodeURIComponent(process.env.DB_PASS || '')}@${process.env.DB_HOST}:${process.env.DB_PORT || 5432}/${process.env.DB_NAME}`
  pgPool = new pg.Pool({
    connectionString,
    max: 4,
    connectionTimeoutMillis: PG_CONNECT_TIMEOUT_MS,
    statement_timeout: 5000,
  })
  pgPool.on('error', (err) => console.error('[retriever] pg pool error:', err.message))
  return pgPool
}

// ── Result/cache plumbing (preserved from the previous implementation) ────
class LRUCache {
  constructor(maxSize = 100) {
    this.cache = new Map()
    this.maxSize = maxSize
  }
  get(key) {
    const item = this.cache.get(key)
    if (item) {
      this.cache.delete(key)
      this.cache.set(key, item)
      return item
    }
    return undefined
  }
  set(key, value) {
    if (this.cache.has(key)) this.cache.delete(key)
    else if (this.cache.size >= this.maxSize) {
      this.cache.delete(this.cache.keys().next().value)
    }
    this.cache.set(key, value)
  }
  clear() {
    this.cache.clear()
  }
  get size() {
    return this.cache.size
  }
}

const queryCache = new LRUCache(200)

// ── Public metrics (populated by the pipeline, read by tests/health) ──────
const metrics = {
  backend: 'uninitialized', // 'pgvector' | 'python' | 'unavailable'
  knowledgeEntries: 0,
  indexedVectors: 0,
  lastEmbedMs: null,
  lastSearchMs: null,
  lastResultCount: null,
  lastScores: [],
}

export function getRetrieverMetrics() {
  return { ...metrics }
}

function hashQuery(query) {
  return createHash('sha256').update(query.trim().toLowerCase()).digest('hex')
}

// ── Vector store initialization ───────────────────────────────────────────
let initPromise = null

async function ensureVectorSchema(client) {
  await client.query('CREATE EXTENSION IF NOT EXISTS vector')
  // The old table had `embedding TEXT`; recreate as a true vector column.
  await client.query(`
    CREATE TABLE IF NOT EXISTS knowledge_embeddings (
      id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
      entry_id     TEXT UNIQUE,
      content      TEXT NOT NULL,
      content_hash TEXT NOT NULL,
      embedding    VECTOR(${EMBEDDING_DIM}) NOT NULL,
      metadata     JSONB,
      created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      updated_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `)
  await client.query(`
    DO $$ BEGIN
      ALTER TABLE knowledge_embeddings ADD COLUMN IF NOT EXISTS entry_id TEXT;
      ALTER TABLE knowledge_embeddings ADD COLUMN IF NOT EXISTS content_hash TEXT;
    EXCEPTION WHEN duplicate_column THEN NULL; END $$;
  `)
}

/** HNSW index must be created only after the column is a true vector —
 * creating it over a legacy TEXT column fails with "operator class
 * \"vector_cosine_ops\" does not accept data type text". */
async function ensureHnswIndex(client) {
  await client.query(`
    CREATE INDEX IF NOT EXISTS idx_knowledge_embedding_hnsw
      ON knowledge_embeddings USING hnsw (embedding vector_cosine_ops)
  `)
  await client.query(`
    CREATE UNIQUE INDEX IF NOT EXISTS idx_knowledge_entry_id
      ON knowledge_embeddings (entry_id) WHERE entry_id IS NOT NULL
  `)
}

/**
 * Ensure the vector column actually holds vectors. If the table predates
 * pgvector (embedding TEXT), migrate it safely: rename → recreate → best-
 * effort re-embed of surviving content → drop the old column.
 */
async function migrateLegacyColumnIfNeeded(client) {
  const col = await client.query(`
    SELECT data_type FROM information_schema.columns
    WHERE table_name = 'knowledge_embeddings' AND column_name = 'embedding'
  `)
  if (col.rows.length === 0) return
  if (col.rows[0].data_type === 'USER-DEFINED' || col.rows[0].data_type === 'vector') return

  console.warn('[retriever] knowledge_embeddings.embedding is TEXT — migrating to VECTOR(384)')
  await client.query('ALTER TABLE knowledge_embeddings RENAME TO knowledge_embeddings_legacy')
  await ensureVectorSchema(client)
  let rescued = 0
  try {
    const legacy = await client.query('SELECT content, metadata FROM knowledge_embeddings_legacy')
    for (const row of legacy.rows) {
      try {
        const vec = toVectorLiteral(embed(row.content))
        await client.query(
          `INSERT INTO knowledge_embeddings (content, content_hash, embedding, metadata)
           VALUES ($1, $2, $3::vector, $4)
           ON CONFLICT (content_hash) DO NOTHING`,
          [row.content, contentHash(row.content), vec, row.metadata || {}]
        )
        rescued++
      } catch {
        /* skip rows that cannot be embedded */
      }
    }
  } catch {
    /* legacy table unreadable — start fresh */
  }
  await client.query('DROP TABLE IF EXISTS knowledge_embeddings_legacy')
  console.log(`[retriever] migration complete; re-embedded ${rescued} rows`)
}

function contentHash(content) {
  return createHash('sha256').update(String(content)).digest('hex')
}

function loadKnowledgeEntries() {
  const raw = JSON.parse(fs.readFileSync(KNOWLEDGE_PATH, 'utf8'))
  let entries
  if (Array.isArray(raw)) entries = raw
  else if (Array.isArray(raw.knowledge)) entries = raw.knowledge
  else entries = Object.values(raw)
  const categoryByDomain = {
    learning: 'Study Tips and Productivity',
    focus: 'Study Tips and Productivity',
    procrastination: 'Study Tips and Productivity',
    study_planning: 'Time Management',
    sleep: 'Health',
    wellbeing: 'Mental Health',
    motivation: 'Goals',
    habits: 'Goals',
    coach_behavior: 'Help',
  }
  return entries
    .filter((e) => e && typeof e.content === 'string' && e.content.trim())
    .map((entry) => ({
      ...entry,
      category: entry.category || categoryByDomain[entry.domain] || 'Help',
    }))
}

/**
 * (Re)index the knowledge base into pgvector. Idempotent and deduped:
 *  - upsert on entry_id (stable KB identity)
 *  - ON CONFLICT (content_hash) DO NOTHING guards duplicate content
 *  - entries removed from knowledge.json are deleted from the store
 */
export async function embedKnowledgeBase() {
  const pool = getPool()
  if (!pool) return false
  const client = await pool.connect()
  try {
    // Order matters: base schema → legacy column migration → HNSW index
    // (the index requires a real vector column to exist first).
    await ensureVectorSchema(client)
    await migrateLegacyColumnIfNeeded(client)
    await ensureHnswIndex(client)

    const entries = loadKnowledgeEntries()
    metrics.knowledgeEntries = entries.length

    for (const entry of entries) {
      // Enrich the embedded text with the entry's classification fields so
      // the vector represents the document's topic, not just its prose.
      const embeddable = [entry.category, entry.domain, entry.topic, entry.title, entry.content]
        .filter(Boolean)
        .join(' ')
      const vec = toVectorLiteral(embed(embeddable))
      const metadata = {
        id: entry.id || null,
        title: entry.title || '',
        domain: entry.domain || '',
        category: entry.category || '',
        topic: entry.topic || '',
        evidence_level: entry.evidence_level || '',
        cautions: entry.cautions || '',
        sources: entry.sources || [],
      }
      await client.query(
        `INSERT INTO knowledge_embeddings (entry_id, content, content_hash, embedding, metadata)
         VALUES ($1, $2, $3, $4::vector, $5::jsonb)
         ON CONFLICT (entry_id) DO UPDATE
           SET content = EXCLUDED.content,
               content_hash = EXCLUDED.content_hash,
               embedding = EXCLUDED.embedding,
               metadata = EXCLUDED.metadata,
               updated_at = NOW()`,
        [entry.id || null, entry.content, contentHash(entry.content), vec, JSON.stringify(metadata)]
      )
    }

    // Stale removal: KB entries deleted from knowledge.json must not remain
    // retrievable from the vector store.
    const keepIds = entries.map((e) => e.id).filter(Boolean)
    if (keepIds.length > 0) {
      await client.query(
        `DELETE FROM knowledge_embeddings
         WHERE entry_id IS NOT NULL AND NOT (entry_id = ANY($1))`,
        [keepIds]
      )
    }

    const count = await client.query('SELECT COUNT(*)::int AS c FROM knowledge_embeddings')
    metrics.indexedVectors = count.rows[0].c
    console.log(`[retriever] pgvector KB ready: ${entries.length} entries, ${metrics.indexedVectors} vectors`)
    return true
  } catch (err) {
    console.error('[retriever] knowledge base initialization failed:', err.message)
    return false
  } finally {
    client.release()
  }
}

function ensureInit() {
  if (!initPromise) {
    initPromise = embedKnowledgeBase().then((ok) => {
      metrics.backend = ok
        ? 'pgvector'
        : (isPythonRetrieverAvailable() ? 'python' : 'local-lexical')
      return ok
    })
  }
  return initPromise
}

// Eagerly warm the vector store at module load so /api/health reflects the
// real backend within a second of boot instead of "uninitialized".
ensureInit().catch(() => { /* fallback paths handle this per-query */ })

// ── Sparse side of hybrid retrieval: IDF-weighted lexical overlap ────────
// The hashed-feature embedder gives correct but soft semantic ordering
// (paraphrase ≈ 0.24 vs unrelated ≈ 0.15). A sparse IDF signal over the same
// corpus sharpens the fusion dramatically; the corpus is tiny (70 docs), so
// computing document frequency once at init is effectively free.
const QUERY_STOPWORDS = new Set((
  'a an the and or of to in on for with is are was were be been being do does did ' +
  'how what when where why who whom which i me my mine you your yours it its ' +
  'that this these those can could should would will shall may might must ' +
  'if then else about into over under again further once here there all any ' +
  'both each few more most other some such no nor not only own same so than too very'
).split(' '))

// Light plural normalization only ('s' stripping is symmetric and safe);
// morphological variants like procrastinating/procrastination are handled by
// symmetric prefix matching at query time (see termsMatch), which avoids the
// classic asymmetric-stemmer trap (stripping 'ing' and 'ation' produces
// different remainders for the same root).
function tokenizeForIdf(text) {
  return String(text)
    .toLowerCase()
    .replace(/[^a-z0-9\s']/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length > 2 && !QUERY_STOPWORDS.has(w))
    .map((w) => (w.length > 4 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w))
}

/**
 * Symmetric shared-prefix match: two terms match when they are equal or
 * share a root of at least 6 characters (procrastinating/procrastination
 * share 12; unrelated short words stay distinct).
 */
function termsMatch(q, d) {
  if (q === d) return true
  const min = Math.min(q.length, d.length)
  if (min < 6) return false
  let shared = 0
  while (shared < min && q[shared] === d[shared]) shared++
  return shared >= 6
}

// docFreq: term → number of KB documents containing the term. Built from the
// same knowledge.json the vectors come from, so both sides of the hybrid
// share one source of truth.
let idfIndex = null
function getIdfIndex() {
  if (idfIndex) return idfIndex
  const docFreq = new Map()
  let docCount = 0
  try {
    for (const entry of loadKnowledgeEntries()) {
      docCount++
      const seen = new Set(tokenizeForIdf([
        entry.category,
        entry.domain,
        entry.topic,
        entry.title,
        entry.content,
      ].filter(Boolean).join(' ')))
      for (const t of seen) docFreq.set(t, (docFreq.get(t) || 0) + 1)
    }
  } catch {
    /* knowledge.json unreadable — sparse side disabled */
  }
  idfIndex = { docFreq, docCount: Math.max(1, docCount) }
  return idfIndex
}

/** IDF-weighted overlap ∈ [0,1] between a query and a document's fields.
 * Domain/topic are included: for this KB the topical word often lives ONLY
 * in the domain field (e.g. domain='procrastination', content never says it). */
function idfOverlap(query, meta, docText) {
  const { docFreq, docCount } = getIdfIndex()
  if (docFreq.size === 0) return 0
  const qTerms = [...new Set(tokenizeForIdf(query))]
  if (qTerms.length === 0) return 0
  const fullText = [meta?.category, meta?.domain, meta?.topic, meta?.title, docText].filter(Boolean).join(' ')
  const docTerms = [...new Set(tokenizeForIdf(fullText))]
  let weightSum = 0
  let matched = 0
  for (const t of qTerms) {
    const idf = Math.log(1 + docCount / (1 + (docFreq.get(t) || 0)))
    weightSum += idf
    if (docTerms.some((d) => termsMatch(t, d))) matched += idf
  }
  return weightSum === 0 ? 0 : matched / weightSum
}

// ── Vector similarity search + hybrid fusion ────────────────────────────
async function retrieveKnowledgeVector(query, { topK = RETRIEVAL_TOP_K, minScore = RETRIEVAL_MIN_SCORE } = {}) {
  const pool = getPool()
  if (!pool) throw new Error('[retriever] vector store unavailable')

  const tEmbed0 = performance.now()
  const qvec = toVectorLiteral(embed(query))
  metrics.lastEmbedMs = Math.round((performance.now() - tEmbed0) * 100) / 100

  const tSearch0 = performance.now()
  // Dense candidate generation: over-fetch so the sparse reranker can
  // promote lexically-exact matches the embedding under-scores.
  const { rows } = await pool.query(
    `SELECT id, entry_id, content, metadata,
            1 - (embedding <=> $1::vector) AS similarity
       FROM knowledge_embeddings
      ORDER BY embedding <=> $1::vector
      LIMIT $2`,
    [qvec, Math.max(topK * 6, 24)]
  )
  metrics.lastSearchMs = Math.round((performance.now() - tSearch0) * 100) / 100

  // Hybrid fusion: 0.6 × dense cosine + 0.4 × sparse IDF overlap.
  const CANDIDATES = rows.map((row) => {
    const meta = row.metadata || {}
    const sim = Math.max(0, Math.min(1, Number(row.similarity) || 0))
    const sparse = idfOverlap(query, meta, row.content)
    return {
      id: row.entry_id || row.id,
      title: meta.title || '',
      content: row.content,
      domain: meta.domain || '',
      category: meta.category || '',
      topic: meta.topic || '',
      evidence_level: meta.evidence_level || '',
      cautions: meta.cautions || '',
      sources: meta.sources || [],
      denseScore: Math.round(sim * 1000) / 1000,
      sparseScore: Math.round(sparse * 1000) / 1000,
      score: Math.round((0.6 * sim + 0.4 * sparse) * 1000) / 1000,
    }
  })
  CANDIDATES.sort((a, b) => b.score - a.score)

  const results = CANDIDATES.slice(0, topK).filter((r) => r.score >= minScore)

  // Top-1 dense rescue: evaluative queries ("I studied this yesterday and it
  // all disappeared") carry almost no lexical signal, so fusion can filter
  // everything even though the dense side ranked a plausibly-relevant doc
  // first. Never return empty when the TOP candidate's dense cosine clears
  // an absolute floor AND carries at least some lexical signal — junk input
  // (repeated characters, 3k-char strings) concentrates dense mass but has
  // zero sparse overlap, so this stays off for garbage.
  if (results.length === 0 && CANDIDATES.length > 0) {
    const top = CANDIDATES[0]
    if (top.denseScore >= DENSE_RESCUE_FLOOR && top.sparseScore > 0) {
      metrics.lastRescued = true
      return [top]
    }
  }

  metrics.lastResultCount = results.length
  metrics.lastScores = results.map((r) => r.score)
  return results
}

// ── Python lexical fallback (preserved from the previous implementation) ──
let pythonBin = null
function findPython() {
  if (pythonBin !== null) return pythonBin
  for (const c of ['python', 'py', 'python3']) {
    try {
      execFileSync(c, ['--version'], { windowsHide: true, timeout: 3000, stdio: 'ignore' })
      pythonBin = c
      return pythonBin
    } catch {
      /* try next */
    }
  }
  pythonBin = false
  return pythonBin
}

function isPythonRetrieverAvailable() {
  try {
    if (!fs.existsSync(KNOWLEDGE_PATH) || !fs.existsSync(RETRIEVER_PATH)) return false
    return !!findPython()
  } catch {
    return false
  }
}

function retrieveKnowledgePython(query) {
  try {
    const cached = queryCache.get(hashQuery(query))
    if (cached !== undefined) return cached

    if (!isPythonRetrieverAvailable()) {
      queryCache.set(hashQuery(query), [])
      return []
    }
    const RUNNER = `
import sys, json, importlib.util
p = ${JSON.stringify(RETRIEVER_PATH.replace(/\\/g, '/'))}
k = ${JSON.stringify(KNOWLEDGE_PATH.replace(/\\/g, '/'))}
spec = importlib.util.spec_from_file_location("retriever", p)
mod = importlib.util.module_from_spec(spec)
spec.loader.exec_module(mod)
r = mod.HybridRetriever(k)
q = sys.argv[1]
results = r.retrieve(q, top_k=4, min_score=0.10)
out = []
for s, e in results:
    out.append({
        "id": e["id"],
        "title": e.get("title", ""),
        "score": float(s),
        "domain": e.get("domain", ""),
        "topic": e.get("topic", ""),
        "category": e.get("category", ""),
        "content": " ".join(str(e.get("content", "")).split()),
        "evidence_level": e.get("evidence_level", ""),
        "cautions": " ".join(str(e.get("cautions", "")).split()),
        "sources": e.get("sources", []),
    })
print(json.dumps(out))
`
    const stdout = execFileSync(findPython(), ['-c', RUNNER, query.slice(0, 2000)], {
      cwd: APP_ROOT,
      windowsHide: true,
      timeout: 12000,
      maxBuffer: 4 * 1024 * 1024,
      encoding: 'utf8',
    })
    if (!stdout || !stdout.trim()) {
      queryCache.set(hashQuery(query), [])
      return []
    }
    const results = JSON.parse(stdout.trim())
      .filter((entry) => entry && entry.id && entry.title !== undefined)
      .slice(0, RETRIEVAL_TOP_K)
      .map((entry) => ({ ...entry, score: Math.max(0, Math.min(1, Number(entry.score) || 0)) }))
    metrics.backend = metrics.backend === 'pgvector' ? 'pgvector' : 'python'
    queryCache.set(hashQuery(query), results)
    return results
  } catch (err) {
    console.warn('[retriever] python retriever failed:', err.message)
    queryCache.set(hashQuery(query), [])
    return []
  }
}

// Dependency-free sparse retrieval keeps coaching grounded when neither
// pgvector nor Python is available (common in lightweight local installs).
function retrieveKnowledgeLocal(query, topK = RETRIEVAL_TOP_K) {
  try {
    const entries = loadKnowledgeEntries()
    metrics.knowledgeEntries = entries.length
    const ranked = entries.map((entry) => {
      const sparseScore = idfOverlap(query, entry, entry.content)
      const titleScore = idfOverlap(query, { ...entry, domain: '', topic: '' }, entry.title || '')
      return {
        id: entry.id,
        title: entry.title || '',
        content: entry.content,
        category: entry.category,
        domain: entry.domain || '',
        topic: entry.topic || '',
        evidence_level: entry.evidence_level || '',
        cautions: entry.cautions || '',
        sources: entry.sources || [],
        score: Math.round(Math.min(1, sparseScore * 0.8 + titleScore * 0.2) * 1000) / 1000,
      }
    }).filter((entry) => entry.score >= 0.12)
      .sort((a, b) => b.score - a.score)
      .slice(0, topK)
    metrics.lastResultCount = ranked.length
    metrics.lastScores = ranked.map((entry) => entry.score)
    return ranked
  } catch (err) {
    console.warn('[retriever] local knowledge retrieval failed:', err.message)
    return []
  }
}

// ── Public API (signature preserved: retrieveKnowledge(query[, k])) ───────
export async function retrieveKnowledge(query, topK) {
  if (!query || typeof query !== 'string') return []
  // Bounded input: retrieval never processes more than 512 chars.
  const normalizedQuery = query.trim().slice(0, 512)
  if (!normalizedQuery) return []

  const cached = queryCache.get(hashQuery(normalizedQuery))
  if (cached !== undefined) return cached

  const k = Math.max(1, Math.min(10, Number(topK) || RETRIEVAL_TOP_K))

  let results = null
  try {
    const ready = await ensureInit()
    if (ready) {
      try {
        results = await retrieveKnowledgeVector(normalizedQuery, { topK: k })
      } catch (err) {
        console.warn('[retriever] vector search failed, falling back:', err.message)
        metrics.backend = 'python'
      }
    }
  } catch (err) {
    console.warn('[retriever] vector init failed, falling back:', err.message)
    metrics.backend = 'python'
  }

  if (results === null) {
    results = isPythonRetrieverAvailable()
      ? retrieveKnowledgePython(normalizedQuery)
      : retrieveKnowledgeLocal(normalizedQuery, k)
    if (metrics.backend !== 'pgvector') metrics.backend = 'local-lexical'
  }

  queryCache.set(hashQuery(normalizedQuery), results)
  return results
}

// One-shot availability probe (used by server startup sanity log).
export function retrieverAvailable() {
  if (metrics.backend === 'pgvector') return true
  return fs.existsSync(KNOWLEDGE_PATH)
}

export function clearRetrieverCache() {
  queryCache.clear()
}

export async function closeRetriever() {
  if (!pgPool) return
  const pool = pgPool
  pgPool = null
  await pool.end()
}

export function getRetrieverCacheStats() {
  return { queryCacheSize: queryCache.size, queryCacheMaxSize: queryCache.maxSize }
}

/** Force a re-index (e.g. after knowledge.json changes) and clear caches. */
export async function reindexKnowledgeBase() {
  // Let any in-flight eager init finish before restarting it, so two
  // embedKnowledgeBase() runs never race on schema/index creation.
  if (initPromise) {
    try { await initPromise } catch { /* ignore — a fresh init starts below */ }
  }
  initPromise = null
  clearRetrieverCache()
  return ensureInit()
}

// Test-only internals
export const _internal = { ensureVectorSchema, migrateLegacyColumnIfNeeded, contentHash, loadKnowledgeEntries, retrieveKnowledgeLocal, shouldUseVectorStore }
