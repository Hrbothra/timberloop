// retrieval.test.js — embedding provider + pgvector retrieval pipeline tests
// Run: npx vitest run test/retrieval.test.js
// Requires: PostgreSQL (timberloop DB) reachable per server/.env for the
// vector-store cases; embedding-provider cases run standalone.
import pg from 'pg'
import { describe, it, expect, beforeAll } from 'vitest'
import { embed, embedMany, cosineSimilarity, EMBEDDING_DIM, toVectorLiteral } from '../embeddings.js'
import {
  retrieveKnowledge,
  reindexKnowledgeBase,
  getRetrieverMetrics,
  RETRIEVAL_MIN_SCORE,
} from '../retriever.js'

describe('embedding provider', () => {
  it('produces exactly EMBEDDING_DIM dimensions', () => {
    expect(embed('hello world focus session')).toHaveLength(EMBEDDING_DIM)
    expect(EMBEDDING_DIM).toBe(384)
  })

  it('is deterministic (same text → identical vector)', () => {
    const a = embed('retrieval practice strengthens learning')
    const b = embed('retrieval practice strengthens learning')
    expect(a).toEqual(b)
  })

  it('produces unit-norm vectors', () => {
    const v = embed('sleep and memory consolidation')
    const norm = Math.sqrt(v.reduce((s, x) => s + x * x, 0))
    expect(norm).toBeCloseTo(1, 5)
  })

  it('scores related texts higher than unrelated ones', () => {
    const q = embed('how to focus while studying')
    const related = embed('deep focus during study sessions')
    const unrelated = embed('kubernetes cluster networking')
    expect(cosineSimilarity(q, related)).toBeGreaterThan(cosineSimilarity(q, unrelated))
  })

  it('rejects malformed input', () => {
    expect(() => embed(42)).toThrow(TypeError)
    expect(() => embed(null)).toThrow(TypeError)
    expect(() => embed('   ')).toThrow(TypeError)
  })

  it('embedMany survives individual bad entries', () => {
    const out = embedMany(['valid text', 7, 'another valid'])
    expect(out[0]).not.toBeNull()
    expect(out[1]).toBeNull()
    expect(out[2]).not.toBeNull()
  })

  it('toVectorLiteral rejects wrong dimensionality', () => {
    expect(() => toVectorLiteral([1, 2, 3])).toThrow(TypeError)
    expect(toVectorLiteral(embed('ok'))).toMatch(/^\[[\d.,e-]+\]$/)
  })
})

/**
 * Probe whether the pgvector Postgres backend is reachable. The vector-store
 * suite depends on it; when it is down (e.g. local dev without Postgres), the
 * suite is skipped instead of reported as a spurious failure.
 */
async function pgAvailable() {
  const url =
    process.env.RETRIEVAL_PG_URL ||
    (process.env.DB_HOST
      ? `postgres://${encodeURIComponent(process.env.DB_USER || 'postgres')}:${encodeURIComponent(process.env.DB_PASS || process.env.DB_PASSWORD || '')}@${process.env.DB_HOST}:${process.env.DB_PORT || 5432}/${process.env.DB_NAME || 'timberloop'}`
      : null)
  if (!url) return false
  const client = new pg.Client({ connectionString: url, connectionTimeoutMillis: 2000 })
  try {
    await client.connect()
    await client.end()
    return true
  } catch {
    try { await client.end() } catch { /* already closed */ }
    return false
  }
}

describe.runIf(await pgAvailable())('retrieval pipeline (pgvector)', () => {
  beforeAll(async () => {
    const ok = await reindexKnowledgeBase()
    if (!ok) throw new Error('pgvector backend unavailable — is the timberloop DB up?')
    expect(getRetrieverMetrics().indexedVectors).toBeGreaterThan(0)
  })

  it('finds the exact semantic match', async () => {
    const res = await retrieveKnowledge('implementation intentions', 4)
    expect(res.length).toBeGreaterThan(0)
    expect(res[0].title.toLowerCase()).toContain('if-then')
  })

  it('handles a loose/paraphrased query without returning junk', async () => {
    const res = await retrieveKnowledge('sleep schedule for late night studying', 4)
    expect(res.length).toBeGreaterThan(0)
    expect(res[0].score).toBeGreaterThanOrEqual(RETREIVAL_MIN_SCORE_GUARD)
    expect(['sleep', 'memory', 'all-nighter', 'study'].some((w) => res[0].title.toLowerCase().includes(w))).toBe(true)
  })

  it('filters unrelated queries below threshold', async () => {
    const res = await retrieveKnowledge('kubernetes cluster networking chaos', 4)
    expect(res).toHaveLength(0)
  })

  it('returns nothing for empty and garbage queries', async () => {
    expect(await retrieveKnowledge('', 4)).toHaveLength(0)
    expect(await retrieveKnowledge(null, 4)).toHaveLength(0)
    expect(await retrieveKnowledge('zzz qqq xxj', 4)).toHaveLength(0)
  })

  it('does not crash on an extremely long query', async () => {
    const res = await retrieveKnowledge('a'.repeat(3000), 4)
    expect(Array.isArray(res)).toBe(true)
  })

  it('honors top-K', async () => {
    const res = await retrieveKnowledge('focus and attention habits', 2)
    expect(res.length).toBeLessThanOrEqual(2)
  })

  it('serves identical results for identical queries (cache)', async () => {
    const a = await retrieveKnowledge('study planning calendar', 3)
    const b = await retrieveKnowledge('study planning calendar', 3)
    expect(a).toEqual(b)
  })

  it('reports latency metrics', async () => {
    await retrieveKnowledge('focus music habits', 3)
    const m = getRetrieverMetrics()
    expect(m.backend).toBe('pgvector')
    expect(m.lastEmbedMs).not.toBeNull()
    expect(m.lastSearchMs).not.toBeNull()
    expect(m.lastSearchMs).toBeLessThan(500)
  })

  it('uses pgvector, not the python fallback', async () => {
    await retrieveKnowledge('procrastination triggers', 3)
    expect(getRetrieverMetrics().backend).toBe('pgvector')
  })
})

// Small guard so the loose-query test does not depend on env tuning.
const RETREIVAL_MIN_SCORE_GUARD = RETRIEVAL_MIN_SCORE
