/**
 * Security Middleware — Timberloop / Focus Forge
 * 
 * Applies security headers, rate limiting, and other protective measures.
 * 
 * Features:
 * - Security headers (Helmet equivalent)
 * - Rate limiting on auth endpoints
 * - CORS configuration guidance
 * - Input validation hints
 */

import rateLimit from 'express-rate-limit';

// ============================================
// Rate Limiting
// ============================================

// Global rate limiter for all mutating requests
export const globalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per window
  message: {
    error: 'Too many requests from this IP, please try again later.',
  },
  standardHeaders: true, // Return rate limit info in `X-RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-Remaining` header
});

// Auth-specific rate limiter (stricter)
export const authLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 20, // Limit each IP to 20 auth requests per window
  message: {
    error: 'Too many authentication attempts, please try again after 10 minutes.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

// ============================================
// Security Headers Middleware
// ============================================

// Apply security headers to all responses
export const securityHeaders = (req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('X-XSS-Protection', '1; mode=block');
  res.setHeader('Referrer-Policy', 'origin-when-cross-origin');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src *; font-src 'self'; frame-src 'none'"
  );
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Cross-Origin-Resource-Policy', 'same-origin');
  next();
};

// ============================================
// CORS Configuration (example)
// ============================================

// export const corsMiddleware = (allowOrigins = []) => {
//   return (req, res, next) => {
//     const origin = req.headers.origin;
//     // Allow specific origins or all in development
//     const allowedOrigin = allowOrigins.includes(origin) || process.env.NODE_ENV !== 'production' ? origin : '';
//     
//     res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
//     res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
//     res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
//     res.setHeader('Access-Control-Max-Age', '86400');
//
//     // Handle preflight
//     if (req.method === 'OPTIONS') {
//       res.status(200).end();
//     } else {
//       next();
//     }
//   };
// };