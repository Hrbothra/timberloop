/**
 * Focus Forge — Rate Limiter Middleware
 *
 * Simple in-memory token bucket rate limiter.
 * For production, replace with Redis-backed implementation.
 */

const buckets = new Map();

function getBucketKey(req, prefix = "auth") {
  const ip = req.headers["x-forwarded-for"]?.split(",")[0]?.trim()
    || req.headers["x-real-ip"]
    || req.socket?.remoteAddress
    || "unknown";
  return `${prefix}:${ip}`;
}

export function createRateLimiter({
  windowMs = 15 * 60 * 1000,
  maxRequests = 10,
  prefix = "auth"
} = {}) {
  return function rateLimiter(req, res) {
    const key = getBucketKey(req, prefix);
    const now = Date.now();

    let bucket = buckets.get(key);
    if (!bucket || now > bucket.resetAt) {
      bucket = {
        count: 0,
        resetAt: now + windowMs
      };
      buckets.set(key, bucket);
    }

    bucket.count++;

    const remaining = Math.max(0, maxRequests - bucket.count);
    const retryAfter = Math.ceil((bucket.resetAt - now) / 1000);

    res.setHeader("X-RateLimit-Limit", maxRequests);
    res.setHeader("X-RateLimit-Remaining", remaining);
    res.setHeader("X-RateLimit-Reset", Math.ceil(bucket.resetAt / 1000));

    if (bucket.count > maxRequests) {
      res.statusCode = 429;
      res.setHeader("Retry-After", retryAfter);
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(JSON.stringify({
        error: {
          code: "RATE_LIMITED",
          message: "Too many requests. Please try again later.",
          statusCode: 429,
          retryAfter
        }
      }));
      return false;
    }

    return true;
  };
}

export const authRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 10,
  prefix: "auth"
});

export const loginRateLimiter = createRateLimiter({
  windowMs: 15 * 60 * 1000,
  maxRequests: 5,
  prefix: "login"
});

export const registerRateLimiter = createRateLimiter({
  windowMs: 60 * 60 * 1000,
  maxRequests: 3,
  prefix: "register"
});

setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of buckets.entries()) {
    if (now > bucket.resetAt) {
      buckets.delete(key);
    }
  }
}, 5 * 60 * 1000).unref();