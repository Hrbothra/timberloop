/**
 * turnstile.js — canonical server-side Cloudflare Turnstile Siteverify helper.
 *
 * Contract:
 *   - Never runs in the browser; always called from the backend before an
 *     auth handler executes.
 *   - When TURNSTILE_SECRET is configured, verification fails closed on
 *     missing/oversized tokens, non-2xx responses, timeouts, network errors,
 *     action mismatches, or hostname mismatches.
 *   - When TURNSTILE_SECRET is NOT configured in development, returns
 *     { ok: true, skipped: true, reason: 'unconfigured' } so local dev without
 *     a Cloudflare widget remains usable and never claims fake verification.
 */

const SITEVERIFY_URL = 'https://challenges.cloudflare.com/turnstile/v0/siteverify'
const MAX_TOKEN_LENGTH = 2048

export function parseExpectedHostnames(raw) {
  return new Set(
    String(raw || '')
      .split(',')
      .map((h) => h.trim().toLowerCase())
      .filter(Boolean),
  )
}

export async function verifyTurnstileToken({
  token,
  expectedAction,
  clientIp,
  env = process.env,
  fetchImpl = fetch,
} = {}) {
  const secret = String(env.TURNSTILE_SECRET || '').trim()
  const isProd = env.NODE_ENV === 'production'
  const enforceInProd = String(env.TURNSTILE_ENFORCE || '').toLowerCase() === 'true'

  if (!secret) {
    if (isProd && enforceInProd) {
      return { ok: false, skipped: false, reason: 'missing_secret' }
    }
    return { ok: true, skipped: true, reason: 'unconfigured' }
  }

  const expectedHostnames = parseExpectedHostnames(env.TURNSTILE_HOSTNAMES)
  if (
    typeof token !== 'string' ||
    token.length === 0 ||
    token.length > MAX_TOKEN_LENGTH ||
    expectedHostnames.size === 0
  ) {
    return { ok: false, skipped: false, reason: 'invalid_token_or_hostnames' }
  }

  let result
  try {
    const body = new URLSearchParams({ secret, response: token })
    if (clientIp) body.set('remoteip', String(clientIp))

    const response = await fetchImpl(SITEVERIFY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      signal: AbortSignal.timeout(10_000),
      body,
    })
    if (!response.ok) {
      return { ok: false, skipped: false, reason: `siteverify_http_${response.status}` }
    }
    result = await response.json()
  } catch {
    // Network error, timeout, or non-JSON body — fail closed.
    return { ok: false, skipped: false, reason: 'siteverify_error' }
  }

  const returnedHostname = String(result?.hostname || '').trim().toLowerCase()
  if (
    result?.success !== true ||
    result?.action !== expectedAction ||
    !expectedHostnames.has(returnedHostname)
  ) {
    return {
      ok: false,
      skipped: false,
      reason: 'verification_failed',
      errorCodes: Array.isArray(result?.['error-codes']) ? result['error-codes'] : [],
    }
  }

  return { ok: true, skipped: false, hostname: returnedHostname, action: result.action }
}
