/**
 * rateLimitStore.js — pluggable stores for the rate limiter.
 *
 * - MemoryRateLimitStore: sliding window in process memory. Default for local
 *   development and tests; limits reset on restart and stay per process.
 * - PostgresRateLimitStore: fixed-window counters in the rate_limit_counters
 *   table so limits survive restarts and are shared between API replicas.
 *
 * Both stores expose the same contract:
 *   hit(key, windowMs, now?) -> number | Promise<number>  (hit count in window)
 *   reset(key)               -> void | Promise<void>
 *   kind                     -> 'memory' | 'postgres'
 */

export class MemoryRateLimitStore {
  constructor() {
    this.kind = 'memory'
    this.hits = new Map() // key -> number[timestamps]
  }

  hit(key, windowMs, now = Date.now()) {
    const cutoff = now - windowMs
    const seen = (this.hits.get(key) || []).filter((t) => t > cutoff)
    seen.push(now)
    this.hits.set(key, seen)
    if (this.hits.size > 10_000) {
      for (const [k, v] of this.hits) {
        if (!v.some((t) => t > cutoff)) this.hits.delete(k)
      }
    }
    return seen.length
  }

  reset(key) {
    this.hits.delete(key)
  }

  getMapSize() {
    return this.hits.size
  }

  getMemoryUsage() {
    let total = 0
    for (const timestamps of this.hits.values()) total += timestamps.length
    return total
  }
}

export class PostgresRateLimitStore {
  constructor({ queryOne, execute }) {
    this.kind = 'postgres'
    this.queryOne = queryOne
    this.execute = execute
    this.lastCleanup = 0
  }

  async hit(key, windowMs, now = Date.now()) {
    const windowStart = Math.floor(now / windowMs) * windowMs
    const row = await this.queryOne(
      `INSERT INTO rate_limit_counters (bucket_key, window_start, count)
       VALUES ($1, $2, 1)
       ON CONFLICT (bucket_key, window_start)
       DO UPDATE SET count = rate_limit_counters.count + 1
       RETURNING count`,
      [key, windowStart],
    )
    if (now - this.lastCleanup > windowMs * 10) {
      this.lastCleanup = now
      try {
        await this.execute('DELETE FROM rate_limit_counters WHERE window_start < $1', [
          windowStart - windowMs * 2,
        ])
      } catch {
        // Cleanup is best effort; stale rows do not affect current windows.
      }
    }
    return Number(row?.count || 1)
  }

  async reset(key) {
    await this.execute('DELETE FROM rate_limit_counters WHERE bucket_key = $1', [key])
  }

  // External store: entries are not tracked in process memory.
  getMapSize() {
    return 0
  }
}
