/**
 * Pure website-rule matching, shared by the renderer store and the desktop
 * main process. No React, no storage — safe to import from either side.
 */

/**
 * Normalise user input to a bare hostname.
 *
 * Accepts `https://www.YouTube.com/watch?v=1`, `youtube.com`, `WWW.YouTube.com.`
 * and rejects anything that is not a plausible domain. Returns '' when the
 * input cannot be used.
 *
 * @param {string} input
 * @returns {string} hostname without `www.` / trailing dot, or ''
 */
export function normalizeHost(input) {
  if (typeof input !== 'string') return ''
  let value = input.trim().toLowerCase()
  if (!value) return ''
  // Strip any scheme and everything after the host.
  value = value.replace(/^[a-z][a-z0-9+.-]*:\/\//, '')
  value = value.split('/')[0].split('?')[0].split('#')[0]
  // Drop credentials and port.
  value = value.split('@').pop()
  value = value.replace(/:\d+$/, '')
  value = value.replace(/^\.+|\.+$/g, '')
  if (value.startsWith('www.')) value = value.slice(4)
  if (!value) return ''
  // A hostname needs at least one dot and no spaces.
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(value)) return ''
  if (value.length > 253) return ''
  return value
}

/**
 * Does `host` fall under `rule`? Subdomains match their parent rule, so
 * `youtube.com` also covers `m.youtube.com`; the reverse is not true.
 *
 * @param {string} host
 * @param {string} rule
 */
export function hostMatches(host, rule) {
  const h = normalizeHost(host)
  const r = normalizeHost(rule)
  if (!h || !r) return false
  return h === r || h.endsWith(`.${r}`)
}

/**
 * Should `host` be blocked under `mode` with `sites`?
 *
 * @param {string} host
 * @param {string[]} sites
 * @param {'block'|'allow'} mode
 */
export function isHostBlocked(host, sites, mode = 'block') {
  const list = Array.isArray(sites) ? sites : []
  const listed = list.some((rule) => hostMatches(host, rule))
  return mode === 'allow' ? !listed : listed
}

/** Is the guard enforcing right now? */
export function guardIsActive(guard, sessionActive) {
  if (!guard?.enabled) return false
  if (guard.onlyDuringSessions && !sessionActive) return false
  return true
}

/** Blank-page fallback for an empty allow list (nothing would be reachable). */
export function guardAllowsNothing(guard) {
  return Boolean(guard?.enabled) && guard.mode === 'allow' && (guard.sites?.length ?? 0) === 0
}
