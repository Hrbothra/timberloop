/**
 * config.js — startup configuration validation.
 *
 * Kept free of side effects so tests can check missing or weak production
 * settings without booting the server or touching the database.
 */

const DEFAULT_DEV_CORS = [
  'http://localhost:5173',
  'http://127.0.0.1:5173',
  'http://localhost:5174',
  'http://127.0.0.1:5174',
]

const RATE_LIMIT_STORES = new Set(['memory', 'postgres'])

// Common placeholder or trivially weak passwords that must never reach production.
const WEAK_SECRETS = new Set([
  'password',
  'postgres',
  'postgresql',
  'changeme',
  'change-me',
  'secret',
  'admin',
  '12345678',
  '123456789',
  'timberloop',
  'letmein',
  'your_database_password',
  'your_database_username',
  'your_smtp_password',
])

function assertValidUrl(value, name) {
  let parsed
  try {
    parsed = new URL(value)
  } catch {
    throw new Error(`${name} must be a valid URL.`)
  }
  return parsed
}

function assertStrongSecret(name, value) {
  if (typeof value !== 'string' || value.length < 8 || WEAK_SECRETS.has(value.trim().toLowerCase())) {
    throw new Error(`${name} must be at least 8 characters and must not use a common placeholder value.`)
  }
}

/**
 * Parse FF_CORS into a list of allowed origins. Outside production an empty
 * value falls back to the local Vite dev origins; production defaults to
 * same-origin only. Invalid entries fail startup instead of silently weakening
 * CORS later.
 */
export function parseCorsOrigins(raw, { isProd = false } = {}) {
  const source = typeof raw === 'string' && raw.trim()
    ? raw
    : (isProd ? '' : DEFAULT_DEV_CORS.join(','))
  const origins = source.split(',').map((s) => s.trim()).filter(Boolean)
  for (const origin of origins) {
    if (origin.includes('*')) throw new Error(`Invalid CORS origin (wildcards are not allowed): ${origin}`)
    const parsed = assertValidUrl(origin, 'FF_CORS')
    if (!['http:', 'https:'].includes(parsed.protocol) || parsed.username || parsed.password) {
      throw new Error(`Invalid CORS origin: ${origin}`)
    }
    if (parsed.pathname !== '/' || parsed.search || parsed.hash) {
      throw new Error(`Invalid CORS origin (must be scheme + host + optional port only): ${origin}`)
    }
  }
  return origins
}

/**
 * Validate and resolve startup configuration from an environment map.
 * Throws an Error with a clear message when the configuration is not usable.
 */
export function loadConfig(env = process.env) {
  const nodeEnv = env.NODE_ENV || 'development'
  const isProd = nodeEnv === 'production'

  if (isProd && env.USE_POSTGRES !== 'true') {
    throw new Error('Production requires USE_POSTGRES=true.')
  }

  const required = ['PORT']
  if (env.USE_POSTGRES === 'true') {
    required.push('DB_HOST', 'DB_PORT', 'DB_NAME', 'DB_USER', 'DB_PASS')
  }
  const missing = required.filter((key) => !env[key])
  if (missing.length > 0) {
    throw new Error(
      `Missing required environment variables: ${missing.join(', ')}. ` +
      'Please check your .env file or environment configuration.'
    )
  }

  const port = Number(env.PORT)
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('PORT must be an integer between 1 and 65535.')
  }

  const appBaseUrl = env.APP_BASE_URL || 'http://localhost:5173'
  const parsedAppUrl = assertValidUrl(appBaseUrl, 'APP_BASE_URL')

  if (isProd) {
    const smtpKeys = ['FF_SMTP_HOST', 'FF_SMTP_USER', 'FF_SMTP_PASS', 'FF_MAIL_FROM']
    const smtpMissing = smtpKeys.filter((key) => !env[key])
    if (smtpMissing.length > 0) {
      throw new Error('Production requires FF_SMTP_HOST, FF_SMTP_USER, FF_SMTP_PASS, and FF_MAIL_FROM.')
    }
    if (parsedAppUrl.protocol !== 'https:' || parsedAppUrl.username || parsedAppUrl.password) {
      throw new Error('Production APP_BASE_URL must be an HTTPS URL without embedded credentials.')
    }
    assertStrongSecret('DB_PASS', env.DB_PASS)
    assertStrongSecret('FF_SMTP_PASS', env.FF_SMTP_PASS)
  }

  // Production is multi-replica ready by default: use the shared PostgreSQL
  // counter table unless the operator explicitly opts back into memory.
  const rateLimitStore = String(env.FF_RATE_LIMIT_STORE || (isProd ? 'postgres' : 'memory')).trim().toLowerCase()
  if (!RATE_LIMIT_STORES.has(rateLimitStore)) {
    throw new Error('FF_RATE_LIMIT_STORE must be "memory" or "postgres".')
  }
  if (rateLimitStore === 'postgres' && env.USE_POSTGRES !== 'true') {
    throw new Error('FF_RATE_LIMIT_STORE=postgres requires USE_POSTGRES=true.')
  }

  const corsOrigins = parseCorsOrigins(env.FF_CORS, { isProd })

  return {
    nodeEnv,
    isProd,
    port,
    appBaseUrl,
    corsOrigins,
    csrfEnabled: env.FF_CSRF !== 'off',
    rateLimitStore,
  }
}
