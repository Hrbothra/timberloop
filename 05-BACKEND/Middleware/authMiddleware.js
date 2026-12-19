/**
 * Auth Middleware — Timberloop / Focus Forge
 * 
 * Provides `requireAuth` middleware for protecting routes.
 * 
 * Usage:
 *   import { requireAuth } from '../Middleware/authMiddleware';
 *   router.get('/protected', requireAuth, handler);
 * 
 * Token format: Bearer <jwt>
 * Header: Authorization: Bearer <jwt>
 */

import jwt from 'jsonwebtoken';

// JWT Configuration
const JWT_SECRET = process.env.JWT_SECRET || 'change-this-secret-development-only';
const JWT_EXPIRES_IN = '7d';

// Extract JWT from Authorization header
export const extractToken = (req) => {
  const authorization = req.headers.authorization;

  if (!authorization || !authorization.startsWith('Bearer ')) {
    return null;
  }

  const token = authorization.split(' ')[1];
  return token;
};

// Verify and decode JWT
export const verifyToken = (token) => {
  try const decoded = jwt.verify(token, JWT_SECRET);
  return decoded;
};

// requireAuth middleware
export const requireAuth = async (req, res, next) => {
  try {
    const token = extractToken(req);

    if (!token) {
      return res.status(401).json({
        error: 'Authentication required',
        code: 'AUTH_MISSING',
      });
    }

    // Verify token
    const decoded = verifyToken(token);

    // Attach user to request
    req.user = {
      userId: decoded.userId,
      email: decoded.email,
      // Do NOT attach password or sensitive data
    };

    // Continue to route handler
    next();
  } catch (error) {
    console.error('Auth middleware error:', error.message);

    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        error: 'Token expired',
        code: 'AUTH_TOKEN_EXPIRED',
      });
    }

    if (error.name === 'JsonWebTokenError') {
      return res.status(401).json({
        error: 'Invalid token',
        code: 'AUTH_INVALID_TOKEN',
      });
    }

    return res.status(500).json({
      error: 'Authentication verification failed',
      code: 'AUTH_VERIFICATION_ERROR',
    });
  }
};

/**
 * Optional auth middleware — attaches user if token present, doesn't fail
 * Useful for routes that work both with and without authentication
 */
export const optionalAuth = async (req, res, next) => {
  try {
    const token = extractToken(req);

    if (token) {
      const decoded = verifyToken(token);
      req.user = {
        userId: decoded.userId,
        email: decoded.email,
      };
    } else {
      req.user = null;
    }
  } catch (error) {
    // Don't fail — just set user to null
    req.user = null;
  }

  next();
};