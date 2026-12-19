import { describe, expect, it } from 'vitest'
import { _internal } from '../retriever.js'

describe('coaching knowledge taxonomy and offline retrieval', () => {
  const entries = _internal.loadKnowledgeEntries()

  it('uses local retrieval by default when the app is not configured for PostgreSQL', () => {
    expect(_internal.shouldUseVectorStore({})).toBe(false)
    expect(_internal.shouldUseVectorStore({ USE_POSTGRES: 'false', DB_HOST: 'localhost' })).toBe(false)
    expect(_internal.shouldUseVectorStore({ RETRIEVAL_PG_URL: 'postgresql://dedicated/vector' })).toBe(true)
    expect(_internal.shouldUseVectorStore({ USE_POSTGRES: 'true', DB_HOST: 'localhost', DB_NAME: 'coach' })).toBe(true)
  })

  it('maps the complete knowledge base into the six requested coaching fields', () => {
    const categories = new Set(entries.map((entry) => entry.category))
    expect(categories).toEqual(new Set([
      'Mental Health',
      'Study Tips and Productivity',
      'Time Management',
      'Goals',
      'Help',
      'Health',
    ]))
  })

  it.each([
    ['how do I manage my time and schedule study blocks', 'Time Management'],
    ['I feel overwhelmed and stressed about school', 'Mental Health'],
    ['how should I study and remember material', 'Study Tips and Productivity'],
    ['help me set a goal and stick with it', 'Goals'],
    ['what can this assistant help me with', 'Help'],
    ['sleep and health while studying', 'Health'],
  ])('retrieves grounded content for %s', (query, category) => {
    const results = _internal.retrieveKnowledgeLocal(query, 4)
    expect(results.length).toBeGreaterThan(0)
    expect(results[0].category).toBe(category)
  })

  it('does not force unrelated queries into coaching categories', () => {
    expect(_internal.retrieveKnowledgeLocal('kubernetes cluster networking chaos', 4)).toEqual([])
  })

  it('retains sources and safety cautions for crisis-related guidance', () => {
    const result = _internal.retrieveKnowledgeLocal('I might hurt myself crisis help', 4)
      .find((entry) => entry.id === 'mental_health_crisis_us')
    expect(result?.sources).toContain('https://988lifeline.org/')
    expect(result?.cautions).toContain('vary by country')
  })
})
