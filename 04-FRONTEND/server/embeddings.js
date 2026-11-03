// embeddings.js — deterministic local embedding provider (384 dims)
//
// Replaces the dead `@xenova/transformers` path in retriever.js: that import
// was never in package.json, so every vector initialization failed and the
// system silently fell back to lexical retrieval. This provider needs no
// model download, no native deps, and no network — it is a hashed bag of
// features (words + character trigrams) projected onto a fixed 384-dim
// sphere with L2 normalization, so cosine similarity in pgvector behaves
// exactly as expected.
//
// Properties relied upon by tests:
//   * output dimension is exactly EMBEDDING_DIM (384)
//   * deterministic: same text → identical vector (byte-stable)
//   * unit norm: ||v||₂ = 1 (within float epsilon)
//   * semantically similar texts share tokens → higher cosine similarity
//   * disjoint texts → near-zero / negative similarity

import { createHash } from 'node:crypto'

export const EMBEDDING_DIM = 384

// Broadly stable feature extractors. Word features dominate; trigrams give
// robustness to morphological variation and typos. Function/interrogative
// words are heavily down-weighted so topical terms dominate the direction of
// the vector (question phrasing like "how do I stop..." used to dilute the
// signal enough to nearly collide with unrelated queries).
const STOPWORDS = new Set((
  'a an the and or of to in on for with is are was were be been being do does did ' +
  'how what when where why who whom which i me my mine you your yours it its ' +
  'that this these those can could should would will shall may might must ' +
  'if then else about into over under again further once here there all any ' +
  'both each few more most other some such no nor not only own same so than too very'
).split(' '))

function features(text) {
  const norm = String(text).toLowerCase().replace(/[^a-z0-9\s']/g, ' ')
  const words = norm.split(/\s+/).filter(Boolean)
  const feats = new Map()
  for (const w of words) {
    const weight = STOPWORDS.has(w) ? 0.15 : 1
    bump(feats, 'w:' + w, weight)
    // stem-ish prefix/suffix so "focus"/"focused" share signal
    if (w.length > 4 && !STOPWORDS.has(w)) bump(feats, 'p:' + w.slice(0, 4), 0.5)
  }
  const compact = words.filter((w) => !STOPWORDS.has(w)).join(' ')
  for (let i = 0; i + 3 <= compact.length; i++) {
    bump(feats, 't:' + compact.slice(i, i + 3), 0.35)
  }
  // NOTE: content-word bigrams were evaluated and REVERTED: they improved
  // some topical queries but regressed MRR@5 on the project's own 96-case
  // eval set (0.366 → 0.316) because colloquial query bigrams rarely match
  // document bigrams and dilute the feature space.
  return feats
}

function bump(map, key, weight) {
  map.set(key, (map.get(key) || 0) + weight)
}

// Deterministic hash → position + bipolar sign (feature hashing trick).
function project(feature, weight, out) {
  const h = createHash('sha1').update(feature).digest()
  const idx = ((h[0] << 16) | (h[1] << 8) | h[2]) % EMBEDDING_DIM
  const sign = h[3] & 1 ? 1 : -1
  out[idx] += sign * weight
}

/**
 * Embed a single text. Returns a plain number[] of length EMBEDDING_DIM,
 * L2-normalized. Throws TypeError on non-string input (malformed vectors
 * must be rejected at the boundary, not silently embedded).
 */
export function embed(text) {
  if (typeof text !== 'string') {
    throw new TypeError('[embeddings] embed() requires a string')
  }
  const trimmed = text.trim()
  if (!trimmed) {
    throw new TypeError('[embeddings] embed() requires non-empty text')
  }
  const out = new Array(EMBEDDING_DIM).fill(0)
  for (const [feature, weight] of features(trimmed)) {
    project(feature, weight, out)
  }
  let norm = 0
  for (const v of out) norm += v * v
  norm = Math.sqrt(norm)
  if (norm === 0) {
    // Practically unreachable for real text; keep the contract anyway.
    out[0] = 1
    norm = 1
  }
  for (let i = 0; i < EMBEDDING_DIM; i++) out[i] /= norm
  return out
}

/**
 * Batch embed. Wraps per-item failures as null so one malformed entry
 * cannot abort a bulk knowledge-base load.
 */
export function embedMany(texts) {
  return texts.map((t) => {
    try {
      return embed(t)
    } catch {
      return null
    }
  })
}

/** Cosine similarity between two vectors (defensive: length-checked). */
export function cosineSimilarity(a, b) {
  if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return 0
  let dot = 0
  let na = 0
  let nb = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    na += a[i] * a[i]
    nb += b[i] * b[i]
  }
  if (na === 0 || nb === 0) return 0
  return dot / (Math.sqrt(na) * Math.sqrt(nb))
}

/**
 * Format a vector as pgvector text literal: '[1,2,3]' — accepted by
 * `::vector` casts and by INSERT into VECTOR(384) columns.
 */
export function toVectorLiteral(vec) {
  if (!Array.isArray(vec) || vec.length !== EMBEDDING_DIM) {
    throw new TypeError(`[embeddings] expected ${EMBEDDING_DIM}-dim vector`)
  }
  return '[' + vec.join(',') + ']'
}
