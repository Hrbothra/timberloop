import { describe, it, expect } from 'vitest'
import { buildReverseEdges, isReachable, getCyclePath } from '../services/roadmapService.js'

describe('Dependency engine — cycle detection', () => {
  it('detects no cycle in an empty graph', () => {
    const edges = new Map()
    const rev = buildReverseEdges(edges)
    expect(isReachable(rev, 'nodeA', 'nodeB')).toBe(false)
  })

  it('detects no cycle in a linear chain A <- B <- C', () => {
    // B depends on A; C depends on B
    const edges = new Map([
      ['B', new Set(['A'])],
      ['C', new Set(['B'])],
    ])
    const rev = buildReverseEdges(edges)
    // Adding D depends on C: does adding C -> D create a cycle?
    // We check if D can reach C:
    expect(isReachable(rev, 'D', 'C')).toBe(false)
  })

  it('detects a direct cycle A <- B, B <- A', () => {
    // A depends on B
    const edges = new Map([['A', new Set(['B'])]])
    const rev = buildReverseEdges(edges)
    // Adding B depends on A: would create cycle A -> B -> A
    // In our algorithm: isReachable(rev, nodeId, dependsOnNodeId) -> isReachable(rev, 'B', 'A')
    // rev has B -> { A }. From 'B', can we reach 'A'? Yes!
    expect(isReachable(rev, 'B', 'A')).toBe(true)
    const path = getCyclePath(rev, 'B', 'A')
    expect(path).toEqual(['B', 'A'])
  })

  it('detects an indirect cycle A <- B <- C, C <- A', () => {
    // B depends on A; C depends on B
    const edges = new Map([
      ['B', new Set(['A'])],
      ['C', new Set(['B'])],
    ])
    const rev = buildReverseEdges(edges)
    // Now if we attempt: A depends on C
    // nodeId = 'A', dependsOnNodeId = 'C'
    // rev has A -> { B }, B -> { C }. Can we reach 'C' from 'A'? Yes!
    expect(isReachable(rev, 'A', 'C')).toBe(true)
    const path = getCyclePath(rev, 'A', 'C')
    expect(path).toEqual(['A', 'B', 'C'])
  })

  it('handles fan-out and branching dependencies', () => {
    // D depends on B and C; B depends on A; C depends on A
    const edges = new Map([
      ['D', new Set(['B', 'C'])],
      ['B', new Set(['A'])],
      ['C', new Set(['A'])],
    ])
    const rev = buildReverseEdges(edges)
    // If A attempts to depend on D:
    expect(isReachable(rev, 'A', 'D')).toBe(true)
    // If unrelated E attempts to depend on D:
    expect(isReachable(rev, 'E', 'D')).toBe(false)
  })
})

describe('Progress calculation rules', () => {
  function calcProgress(nodes) {
    const total = nodes.length
    const completed = nodes.filter(n => n.status === 'completed').length
    const progress_pct = total === 0 ? 0 : Math.round((completed / total) * 100)
    return { total_nodes: total, completed_nodes: completed, progress_pct }
  }

  it('returns 0% for empty roadmap without NaN', () => {
    const res = calcProgress([])
    expect(res.total_nodes).toBe(0)
    expect(res.completed_nodes).toBe(0)
    expect(res.progress_pct).toBe(0)
    expect(Number.isNaN(res.progress_pct)).toBe(false)
  })

  it('returns 100% when all nodes are completed', () => {
    const nodes = [
      { id: '1', status: 'completed' },
      { id: '2', status: 'completed' },
      { id: '3', status: 'completed' },
    ]
    const res = calcProgress(nodes)
    expect(res.progress_pct).toBe(100)
  })

  it('returns 50% for 2 out of 4 completed', () => {
    const nodes = [
      { id: '1', status: 'completed' },
      { id: '2', status: 'completed' },
      { id: '3', status: 'in_progress' },
      { id: '4', status: 'not_started' },
    ]
    const res = calcProgress(nodes)
    expect(res.progress_pct).toBe(50)
    expect(res.completed_nodes).toBe(2)
    expect(res.total_nodes).toBe(4)
  })

  it('rounds accurately to whole percentage', () => {
    // 1 of 3 = 33.333% -> 33%
    const nodes = [
      { id: '1', status: 'completed' },
      { id: '2', status: 'not_started' },
      { id: '3', status: 'not_started' },
    ]
    const res = calcProgress(nodes)
    expect(res.progress_pct).toBe(33)
  })
})
