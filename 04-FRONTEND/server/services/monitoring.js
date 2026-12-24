/**
 * monitoring.js — in-process request and error counters for the admin
 * monitoring endpoint. No external service or dependency is required.
 */
const state = {
  startedAt: Date.now(),
  requests: 0,
  errors: 0,
  aiFallbacks: 0,
  byStatus: {},
}

export function recordRequest(statusCode) {
  state.requests += 1
  const bucket = `${Math.floor(Number(statusCode) / 100)}xx`
  state.byStatus[bucket] = (state.byStatus[bucket] || 0) + 1
}

export function recordError() {
  state.errors += 1
}

export function recordAiFallback() {
  state.aiFallbacks += 1
}

export function monitoringSnapshot(now = Date.now()) {
  return {
    uptimeSec: Math.max(0, Math.round((now - state.startedAt) / 1000)),
    nodeVersion: process.version,
    memoryRssMb: Math.round((process.memoryUsage().rss / (1024 * 1024)) * 10) / 10,
    requests: { total: state.requests, errors: state.errors, byStatus: { ...state.byStatus } },
    aiFallbacks: state.aiFallbacks,
  }
}

/** Test helper: reset counters. */
export function resetMonitoring() {
  state.startedAt = Date.now()
  state.requests = 0
  state.errors = 0
  state.aiFallbacks = 0
  state.byStatus = {}
}
