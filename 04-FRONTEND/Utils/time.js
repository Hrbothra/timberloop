/**
 * TIME — shared time & duration formatting.
 *
 * These two helpers were copy-pasted across the app: the mm:ss clock lived in
 * both SessionPage (formatTime) and FloatingMiniTimer (inline), and the
 * "Xh Ym" minutes display lived in four pages (Forest, Statistics, Dashboard,
 * Account) as identical formatMinutes/formatDuration copies. One canonical
 * implementation keeps every display consistent from a single source.
 */

/**
 * Format a second count as a zero-padded "mm:ss" clock.
 * Negative inputs render the raw value (matches the previous per-page copies);
 * FloatingMiniTimer passes Math.abs(secondsRemaining) when it wants magnitude.
 * @param {number} seconds
 * @returns {string} e.g. "05:07"
 */
export function formatClock(seconds) {
  const m = Math.floor(seconds / 60)
    .toString()
    .padStart(2, '0')
  const s = (seconds % 60).toString().padStart(2, '0')
  return `${m}:${s}`
}

/**
 * Format a minute count for display: "45m", "1h 30m", "2h".
 * @param {number} minutes
 * @returns {string}
 */
export function formatDuration(minutes) {
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  if (h === 0) return `${m}m`
  return m > 0 ? `${h}h ${m}m` : `${h}h`
}

/**
 * Named date-format presets. Each caller historically had its own option set;
 * centralizing them here makes a display decision changeable in one place.
 */
export const DATE_LONG = { month: 'long', day: 'numeric', year: 'numeric' }
export const DATE_MEDIUM = { weekday: 'short', month: 'short', day: 'numeric' }
export const DATE_FULL = { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }

/**
 * Format an ISO date for display using a named preset (or any option set).
 * Undefined/empty input returns null, matching the AccountPage guard.
 * @param {string|Date|null} iso
 * @param {Intl.DateTimeFormatOptions} [options]
 * @returns {string|null}
 */
export function formatDate(iso, options) {
  if (!iso) return null
  return new Date(iso).toLocaleDateString(undefined, options)
}
