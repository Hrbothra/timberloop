/**
 * http.js — small shared HTTP helpers for route modules.
 */

/**
 * Wrap an async route handler so rejections reach Express' error middleware
 * instead of escaping as unhandled rejections (Express 4 does not catch async
 * handler failures by itself).
 */
export function wrap(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next)
}

/** 400 response for a body that failed its bounded schema. */
export function invalidPayload(res, errors) {
  return res.status(400).json({ error: 'invalid_payload', message: errors.join('; ') })
}

/** Parse a JSON text column safely into an array. */
export function safeJsonArr(text) {
  try {
    const v = JSON.parse(text || '[]')
    return Array.isArray(v) ? v : []
  } catch {
    return []
  }
}
