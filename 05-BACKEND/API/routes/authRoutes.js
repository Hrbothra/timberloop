/**
 * Focus Forge — Auth Routes
 */

import {
  registerUser,
  loginUser,
  logoutUser,
  getCurrentUser,
  changePassword,
  createSession,
  setSessionCookie
} from "../../Authentication/auth.js";
import { requireAuthMiddleware } from "../../Middleware/authMiddleware.js";
import { forestPersistenceService } from "../../Services/forestPersistenceService.js";
import { statisticsService } from "../../Services/statisticsService.js";
import { economyService } from "../../Services/economyService.js";
import { withTransaction, economyQueries } from "../../../06-DATABASE/Seed-Data/db.js";
import { loginRateLimiter, registerRateLimiter, authRateLimiter } from "../../Middleware/rateLimiter.js";

export function registerAuthRoutes(router) {
  router.post("/api/auth/register", async (req, reply) => {
    if (!registerRateLimiter(req, reply)) return;
    const { email, password, username } = req.body ?? {};
    await registerUser({ email, password, username });
    const login = await loginUser({ email, password });
    setSessionCookie(reply, login.session.token, {
      secureCookie: process.env.NODE_ENV === "production"
    });
    reply.status(201).send({ user: login.user });
  });

  router.post("/api/auth/login", async (req, reply) => {
    if (!loginRateLimiter(req, reply)) return;
    const { email, password } = req.body ?? {};
    const result = await loginUser({ email, password });
    setSessionCookie(reply, result.session.token, {
      secureCookie: process.env.NODE_ENV === "production"
    });
    reply.send({ user: result.user });
  });

  router.post("/api/auth/logout", async (req, reply) => {
    if (!authRateLimiter(req, reply)) return;
    await logoutUser(req, reply, {
      secureCookie: process.env.NODE_ENV === "production"
    });
    reply.send({ success: true });
  });

  const currentUser = async (req, reply) => {
    await requireAuthMiddleware(req);
    const user = await getCurrentUser(req);
    const balance = await withTransaction((client) =>
      economyQueries.getBalance(client, req.userId)
    );
    reply.send({
      user,
      account: {
        userId: req.userId,
        xp: Number(balance?.xp ?? 0),
        cosmeticCurrency: Number(balance?.cosmetic_currency ?? 0),
        wither: Number(balance?.wither ?? 0)
      }
    });
  };
  router.get("/api/auth/me", currentUser);
  router.get("/api/user/me", currentUser);

  router.get("/api/account", async (req, reply) => {
    await requireAuthMiddleware(req);
    const [user, forest, inventory, statistics] = await Promise.all([
      getCurrentUser(req),
      forestPersistenceService.getUserForest(req.userId),
      economyService.getUserInventory(req.userId),
      statisticsService.getUserStatistics(req.userId)
    ]);
    reply.send({ account: { user, forest, inventory, statistics } });
  });
  router.get("/api/profile", async (req, reply) => {
    await requireAuthMiddleware(req);
    const [user, forest, inventory, statistics] = await Promise.all([
      getCurrentUser(req),
      forestPersistenceService.getUserForest(req.userId),
      economyService.getUserInventory(req.userId),
      statisticsService.getUserStatistics(req.userId)
    ]);
    reply.send({ profile: { user, forest, inventory, statistics } });
  });

  router.post("/api/auth/change-password", async (req, reply) => {
    if (!authRateLimiter(req, reply)) return;
    await requireAuthMiddleware(req);
    const { currentPassword, newPassword } = req.body ?? {};
    await changePassword({
      userId: req.userId,
      currentPassword,
      newPassword
    });
    const session = await createSession(req.userId);
    setSessionCookie(reply, session.token, {
      secureCookie: process.env.NODE_ENV === "production"
    });
    reply.send({ success: true });
  });
}
