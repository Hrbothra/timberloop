import { describe, expect, it } from 'vitest'
import { loadConfig, parseCorsOrigins } from '../config.js'
import { buildHealthReport, publicHealthReport } from '../health.js'

const prodEnv = () => ({
  NODE_ENV: 'production',
  USE_POSTGRES: 'true',
  PORT: '3001',
  DB_HOST: 'db.internal',
  DB_PORT: '5432',
  DB_NAME: 'timberloop',
  DB_USER: 'app',
  DB_PASS: 'strong-db-pass-123',
  APP_BASE_URL: 'https://app.example.test',
  FF_CORS: 'https://app.example.test',
  FF_SMTP_HOST: 'smtp.example.test',
  FF_SMTP_USER: 'mailer',
  FF_SMTP_PASS: 'strong-smtp-pass-123',
  FF_MAIL_FROM: 'Timberloop <no-reply@example.test>',
})

describe('startup configuration', () => {
  it('resolves a valid development configuration with local CORS defaults', () => {
    const config = loadConfig({ PORT: '3001' })
    expect(config.isProd).toBe(false)
    expect(config.port).toBe(3001)
    expect(config.appBaseUrl).toBe('http://localhost:5173')
    expect(config.rateLimitStore).toBe('memory')
    expect(config.corsOrigins).toEqual([
      'http://localhost:5173',
      'http://127.0.0.1:5173',
      'http://localhost:5174',
      'http://127.0.0.1:5174',
    ])
  })

  it('resolves a valid production configuration', () => {
    const config = loadConfig(prodEnv())
    expect(config.isProd).toBe(true)
    expect(config.corsOrigins).toEqual(['https://app.example.test'])
    // Production defaults to the shared PostgreSQL rate-limit store.
    expect(config.rateLimitStore).toBe('postgres')
    expect(config.csrfEnabled).toBe(true)
  })

  it('rejects missing required variables', () => {
    expect(() => loadConfig({})).toThrow(/Missing required environment variables: PORT/)
    const env = prodEnv()
    delete env.DB_HOST
    expect(() => loadConfig(env)).toThrow(/DB_HOST/)
  })

  it('rejects invalid ports', () => {
    expect(() => loadConfig({ PORT: 'abc' })).toThrow(/PORT must be an integer/)
    expect(() => loadConfig({ PORT: '70000' })).toThrow(/PORT must be an integer/)
  })

  it('requires PostgreSQL, SMTP, and HTTPS app URL in production', () => {
    const noPg = prodEnv()
    noPg.USE_POSTGRES = 'false'
    expect(() => loadConfig(noPg)).toThrow(/USE_POSTGRES=true/)

    const noSmtp = prodEnv()
    delete noSmtp.FF_SMTP_PASS
    expect(() => loadConfig(noSmtp)).toThrow(/FF_SMTP_HOST/)

    const httpUrl = prodEnv()
    httpUrl.APP_BASE_URL = 'http://app.example.test'
    expect(() => loadConfig(httpUrl)).toThrow(/HTTPS URL/)

    const credUrl = prodEnv()
    credUrl.APP_BASE_URL = 'https://user:pass@app.example.test'
    expect(() => loadConfig(credUrl)).toThrow(/HTTPS URL/)

    const badUrl = prodEnv()
    badUrl.APP_BASE_URL = 'not a url'
    expect(() => loadConfig(badUrl)).toThrow(/valid URL/)
  })

  it('rejects weak or placeholder production secrets', () => {
    for (const weak of ['postgres', 'password', 'changeme', 'short', '12345678']) {
      const env = prodEnv()
      env.DB_PASS = weak
      expect(() => loadConfig(env), `DB_PASS=${weak}`).toThrow(/DB_PASS/)
    }
    const smtp = prodEnv()
    smtp.FF_SMTP_PASS = 'password'
    expect(() => loadConfig(smtp)).toThrow(/FF_SMTP_PASS/)
  })

  it('rejects invalid CORS origins and wildcards', () => {
    expect(() => parseCorsOrigins('not a url')).toThrow(/FF_CORS/)
    expect(() => parseCorsOrigins('*')).toThrow(/wildcards/)
    expect(() => parseCorsOrigins('https://app.example.test/path')).toThrow(/Invalid CORS origin/)
    expect(() => parseCorsOrigins('ftp://app.example.test')).toThrow(/Invalid CORS origin/)
    const env = prodEnv()
    env.FF_CORS = '*'
    expect(() => loadConfig(env)).toThrow(/wildcards/)
  })

  it('defaults CORS to empty in production and to dev origins outside production', () => {
    expect(parseCorsOrigins('', { isProd: true })).toEqual([])
    expect(parseCorsOrigins('', { isProd: false })).toContain('http://localhost:5173')
  })

  it('validates the rate-limit store selection', () => {
    expect(() => loadConfig({ PORT: '3001', FF_RATE_LIMIT_STORE: 'redis' })).toThrow(/FF_RATE_LIMIT_STORE/)
    expect(() => loadConfig({ PORT: '3001', FF_RATE_LIMIT_STORE: 'postgres' })).toThrow(/requires USE_POSTGRES=true/)
    const env = prodEnv()
    env.FF_RATE_LIMIT_STORE = 'postgres'
    expect(loadConfig(env).rateLimitStore).toBe('postgres')
    const memory = prodEnv()
    memory.FF_RATE_LIMIT_STORE = 'memory'
    expect(loadConfig(memory).rateLimitStore).toBe('memory')
  })
})

describe('readiness report', () => {
  const base = {
    retrieverAvailable: true,
    retrieverBackend: 'pgvector',
    knowledgeVectors: 81,
    modelProvider: 'ollama-local',
    version: '0.1.0',
    uptimeSec: 12,
    now: () => '2026-12-20T00:00:00.000Z',
  }

  it('reports ok when the database answers', async () => {
    const report = await buildHealthReport({ ...base, checkDb: async () => {} })
    expect(report.status).toBe('ok')
    expect(report.db).toBe('up')
    expect(report.retriever).toBe('up')
    expect(report.knowledgeVectors).toBe(81)
    expect(report.timestamp).toBe('2026-12-20T00:00:00.000Z')
  })

  it('reports not_ready when the database check fails', async () => {
    const report = await buildHealthReport({
      ...base,
      checkDb: async () => { throw new Error('connection refused') },
    })
    expect(report.status).toBe('not_ready')
    expect(report.db).toBe('down')
    expect(report.service).toBe('timberloop-server')
  })

  it('hides internal details from the production health response', async () => {
    const report = await buildHealthReport({ ...base, checkDb: async () => {} })
    const prod = publicHealthReport(report, { isProd: true })
    expect(prod).toEqual({
      status: 'ok',
      service: 'timberloop-server',
      db: 'up',
      timestamp: '2026-12-20T00:00:00.000Z',
    })
    expect(prod.retrieverBackend).toBeUndefined()
    expect(prod.knowledgeVectors).toBeUndefined()
    expect(prod.modelProvider).toBeUndefined()
    expect(publicHealthReport(report, { isProd: false })).toBe(report)
  })
})
