/**
 * validation.js — dependency-free bounded schemas for HTTP payloads.
 *
 * Every public or expensive endpoint parses its body through one of the
 * schemas below. Rules bound strings, numbers, arrays, and enums so no
 * handler has to coerce loosely typed input. Unknown keys are ignored so
 * clients that send extra fields (e.g. monk-mode UI flags) keep working.
 */

const isPlainObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

export function string({
  required = false,
  min = 0,
  max = 255,
  trim = true,
  pattern,
  enum: allowed,
  nullable = false,
  default: defaultValue,
} = {}) {
  return (raw, key) => {
    if (raw === undefined || raw === null) {
      if (nullable) return { present: true, value: null }
      if (defaultValue !== undefined) return { present: true, value: defaultValue }
      if (required) return { error: `${key} is required` }
      return { present: false }
    }
    if (typeof raw !== 'string') return { error: `${key} must be a string` }
    const value = trim ? raw.trim() : raw
    if (value.length < min) return { error: `${key} must be at least ${min} characters` }
    if (value.length > max) return { error: `${key} must be ${max} characters or fewer` }
    if (pattern && !pattern.test(value)) return { error: `${key} has an invalid format` }
    if (allowed && !allowed.includes(value)) {
      return { error: `${key} must be one of: ${allowed.join(', ')}` }
    }
    return { present: true, value }
  }
}

export function integer({
  required = false,
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
  nullable = false,
  default: defaultValue,
} = {}) {
  return (raw, key) => {
    if (raw === undefined || raw === null) {
      if (nullable) return { present: true, value: null }
      if (defaultValue !== undefined) return { present: true, value: defaultValue }
      if (required) return { error: `${key} is required` }
      return { present: false }
    }
    let value
    if (typeof raw === 'number') value = raw
    else if (typeof raw === 'string' && /^-?\d+$/.test(raw.trim())) value = Number(raw.trim())
    else return { error: `${key} must be an integer` }
    if (!Number.isInteger(value)) return { error: `${key} must be an integer` }
    if (value < min || value > max) return { error: `${key} must be between ${min} and ${max}` }
    return { present: true, value }
  }
}

export function boolean({ required = false, default: defaultValue } = {}) {
  return (raw, key) => {
    if (raw === undefined || raw === null) {
      if (defaultValue !== undefined) return { present: true, value: defaultValue }
      if (required) return { error: `${key} is required` }
      return { present: false }
    }
    if (typeof raw !== 'boolean') return { error: `${key} must be true or false` }
    return { present: true, value: raw }
  }
}

export function arrayOf(itemRule, { required = false, maxItems = 100, default: defaultValue } = {}) {
  return (raw, key) => {
    if (raw === undefined || raw === null) {
      if (defaultValue !== undefined) return { present: true, value: defaultValue }
      if (required) return { error: `${key} is required` }
      return { present: false }
    }
    if (!Array.isArray(raw)) return { error: `${key} must be an array` }
    if (raw.length > maxItems) return { error: `${key} must contain ${maxItems} items or fewer` }
    const value = []
    for (let i = 0; i < raw.length; i++) {
      const result = itemRule(raw[i], `${key}[${i}]`)
      if (result.error) return { error: result.error }
      value.push(result.value)
    }
    return { present: true, value }
  }
}

export function object({ required = false, default: defaultValue } = {}) {
  return (raw, key) => {
    if (raw === undefined || raw === null) {
      if (defaultValue !== undefined) return { present: true, value: defaultValue }
      if (required) return { error: `${key} is required` }
      return { present: false }
    }
    if (!isPlainObject(raw)) return { error: `${key} must be an object` }
    return { present: true, value: raw }
  }
}

/**
 * Validate a request body (or query object) against a schema map.
 * @returns {{ ok: boolean, value: Record<string, unknown>, errors: string[] }}
 */
export function validateBody(schema, body) {
  const source = isPlainObject(body) ? body : {}
  const value = {}
  const errors = []
  for (const key of Object.keys(schema)) {
    const result = schema[key](source[key], key)
    if (result.error) errors.push(result.error)
    else if (result.present) value[key] = result.value
  }
  return { ok: errors.length === 0, value, errors }
}

/** Endpoint schemas: every field used by the handler is bounded here. */
export const schemas = {
  sessionStart: {
    durationMinutes: integer({ required: true, min: 1, max: 120 }),
    mode: string({ max: 40, default: 'pomodoro' }),
    intent: string({ max: 80, nullable: true }),
  },
  forestTree: {
    speciesId: string({ max: 64, default: 'oak' }),
    outcome: string({ max: 16, enum: ['completed', 'partial', 'failed'], default: 'completed' }),
    focusMinutes: integer({ min: 0, max: 1440, default: 0 }),
    sessionId: string({ max: 64, nullable: true }),
  },
  shopBuy: {
    itemId: string({ required: true, min: 1, max: 64 }),
    idempotencyKey: string({ min: 1, max: 128, nullable: true }),
  },
  rankedMatch: {
    outcome: string({ max: 16 }),
    opponentId: string({ max: 64, nullable: true }),
  },
  chatConversation: {
    title: string({ max: 200, default: 'New conversation' }),
  },
  offlineSession: {
    idempotencyKey: string({ required: true, min: 1, max: 128 }),
    clientSessionId: string({ max: 64, nullable: true }),
    payload: object({}),
  },
  monkMode: {
    enabled: boolean({ default: false }),
    blockedDomains: arrayOf(string({ max: 253 }), { maxItems: 100, default: [] }),
    focusSessionId: string({ max: 64, nullable: true }),
  },
}
