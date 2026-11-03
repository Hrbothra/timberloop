/**
 * Focus Forge — Authentication Middleware
 */

import { authenticateRequest, requireAuth, getCurrentUser } from "../Authentication/auth.js";

export async function optionalAuthMiddleware(req) {
  const auth = await authenticateRequest(req);
  if (auth) {
    req.userId = auth.userId;
    req.session = auth.session;
  }
}

export async function requireAuthMiddleware(req) {
  const auth = await requireAuth(req);
  req.userId = auth.userId;
  req.session = auth.session;
  return auth;
}

export async function attachCurrentUserMiddleware(req) {
  await requireAuthMiddleware(req);
  req.user = await getCurrentUser(req);
  return req.user;
}
