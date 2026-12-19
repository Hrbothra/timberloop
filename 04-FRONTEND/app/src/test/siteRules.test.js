import { describe, it, expect } from 'vitest'
import {
  normalizeHost,
  hostMatches,
  isHostBlocked,
  guardIsActive,
} from '../State/siteRules.js'

describe('normalizeHost', () => {
  it('extracts a bare hostname from URLs and pasted text', () => {
    expect(normalizeHost('https://www.YouTube.com/watch?v=1')).toBe('youtube.com')
    expect(normalizeHost('  Reddit.com  ')).toBe('reddit.com')
    expect(normalizeHost('user@news.example.co.uk:8443/path')).toBe('news.example.co.uk')
    expect(normalizeHost('www.example.com.')).toBe('example.com')
  })

  it('rejects values that are not hostnames', () => {
    expect(normalizeHost('')).toBe('')
    expect(normalizeHost('not a site')).toBe('')
    expect(normalizeHost('localhost')).toBe('')
    expect(normalizeHost(null)).toBe('')
  })
})

describe('hostMatches', () => {
  it('matches the exact host and its subdomains', () => {
    expect(hostMatches('youtube.com', 'youtube.com')).toBe(true)
    expect(hostMatches('m.youtube.com', 'youtube.com')).toBe(true)
    expect(hostMatches('www.youtube.com', 'https://youtube.com/watch')).toBe(true)
  })

  it('does not match a parent or sibling host', () => {
    expect(hostMatches('youtube.com', 'm.youtube.com')).toBe(false)
    expect(hostMatches('notyoutube.com', 'youtube.com')).toBe(false)
  })
})

describe('isHostBlocked', () => {
  const sites = ['youtube.com', 'reddit.com']

  it('block mode blocks only listed hosts', () => {
    expect(isHostBlocked('m.youtube.com', sites, 'block')).toBe(true)
    expect(isHostBlocked('wikipedia.org', sites, 'block')).toBe(false)
  })

  it('allow mode blocks everything not listed', () => {
    expect(isHostBlocked('youtube.com', sites, 'allow')).toBe(false)
    expect(isHostBlocked('wikipedia.org', sites, 'allow')).toBe(true)
  })
})

describe('guardIsActive', () => {
  const base = { enabled: true, mode: 'block', onlyDuringSessions: true, sites: ['youtube.com'] }

  it('respects the session-only flag', () => {
    expect(guardIsActive(base, false)).toBe(false)
    expect(guardIsActive(base, true)).toBe(true)
    expect(guardIsActive({ ...base, onlyDuringSessions: false }, false)).toBe(true)
  })

  it('is inactive when the guard is disabled', () => {
    expect(guardIsActive({ ...base, enabled: false }, true)).toBe(false)
  })
})
