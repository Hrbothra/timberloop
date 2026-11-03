/**
 * Focus Forge — Backend HTTP Server
 *
 * Responsibilities:
 * - Robust, zero-dependency Node.js HTTP application server
 * - Parameterized URL routing with method dispatch
 * - CORS and preflight handling
 * - Secure header management and cookie dispatch
 * - Centralized error catching and JSON formatting
 * - Database health monitoring
 */

import "./loadEnv.js";
import http from "node:http";
import { URL, fileURLToPath } from "node:url";
import { clearInterval, setInterval, setTimeout } from "node:timers";
import {
  checkDatabase,
  cleanupExpiredSessions,
  closeDatabase
} from "../../06-DATABASE/Seed-Data/db.js";
import { handleError } from "../Middleware/errorHandler.js";
import { applySecurity } from "../Middleware/securityMiddleware.js";

import { registerAuthRoutes } from "./routes/authRoutes.js";
import { registerSessionRoutes } from "./routes/sessionRoutes.js";
import { registerForestRoutes } from "./routes/forestRoutes.js";
import { registerShopRoutes } from "./routes/shopRoutes.js";
import { registerStatsRoutes } from "./routes/statsRoutes.js";
import { registerRankingRoutes } from "./routes/rankingRoutes.js";
import { registerSyncRoutes } from "./routes/syncRoutes.js";
import { registerTaskRoutes } from "./routes/taskRoutes.js";
import { registerIntegrityRoutes } from "./routes/integrityRoutes.js";
import { registerMonkModeRoutes } from "./routes/monkModeRoutes.js";
import { registerChatRoutes } from "./routes/chatRoutes.js";
import { registerRankedMatchRoutes } from "./routes/rankedMatchRoutes.js";
import { registerRankedLeaderboardRoutes } from "./routes/rankedLeaderboardRoutes.js";
import { registerCompatRoutes } from "./routes/compatRoutes.js";

// CORS default origins
const CORS_DEFAULT_ORIGINS = new Set(["http://localhost:5173", "http://127.0.0.1:5173"]);

/**
 * Get the allowed CORS origin based on the request origin and environment.
 * @param {string} origin - The request origin.
 * @param {string} [environment] - The environment (defaults to NODE_ENV or "development").
 * @returns {string|null} The allowed origin or null if not allowed.
 */
function getAllowedCorsOrigin(origin, environment = process.env.NODE_ENV ?? "development") {
  if (typeof origin !== "string" || origin.trim() === "") return null;
  const configured = (process.env.CORS_ORIGINS ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  const allowed =
    configured.length > 0
      ? new Set(configured)
      : environment === "production"
        ? new Set()
        : CORS_DEFAULT_ORIGINS;
  return allowed.has(origin) ? origin : null;
}

export class Router {
  constructor() {
    this.routes = [];
  }

  add(method, pathPattern, handler) {
    const paramNames = [];
    const regexPattern = escapeRegex(pathPattern).replace(/:([a-zA-Z0-9_]+)/g, (_, name) => {
      paramNames.push(name);
      return "([^/]+)";
    });
    const regex = new RegExp(`^${regexPattern}$`);

    this.routes.push({
      method: method.toUpperCase(),
      regex,
      paramNames,
      handler
    });
  }

  get(path, handler) {
    this.add("GET", path, handler);
  }
  post(path, handler) {
    this.add("POST", path, handler);
  }
  put(path, handler) {
    this.add("PUT", path, handler);
  }
  delete(path, handler) {
    this.add("DELETE", path, handler);
  }

  find(method, pathname) {
    const upperMethod = method.toUpperCase();
    for (const route of this.routes) {
      if (route.method !== upperMethod) continue;
      const match = pathname.match(route.regex);
      if (match) {
        const params = {};
        route.paramNames.forEach((name, index) => {
          try {
            params[name] = decodeURIComponent(match[index + 1]);
          } catch {
            const error = new Error("Route parameter is not valid URL encoding.");
            error.code = "INVALID_PATH";
            error.statusCode = 400;
            throw error;
          }
        });
        return { handler: route.handler, params };
      }
    }
    return null;
  }
}

export function createServer() {
  const router = new Router();
  let acceptingRequests = true;

  const healthResponse = async (req, reply) => {
    const dbHealth = await checkDatabase();
    const status = dbHealth.ok ? 200 : 503;
    reply.status(status).send({
      status: dbHealth.ok ? "healthy" : "unhealthy",
      database: {
        ok: dbHealth.ok,
        latencyMs: dbHealth.latencyMs
      },
      uptime: process.uptime(),
      timestamp: new Date().toISOString()
    });
  };

  router.get("/api/live", async (_req, reply) => {
    reply.send({ status: "alive", timestamp: new Date().toISOString() });
  });
  router.get("/api/ready", healthResponse);
  router.get("/api/health", healthResponse);

  // Register all domain routes
  registerAuthRoutes(router);
  registerSessionRoutes(router);
  registerForestRoutes(router);
  registerShopRoutes(router);
  registerStatsRoutes(router);
  registerRankingRoutes(router);
  registerSyncRoutes(router);
  registerTaskRoutes(router);
  registerIntegrityRoutes(router);
  registerMonkModeRoutes(router);
  registerChatRoutes(router);
  registerRankedMatchRoutes(router);
  registerRankedLeaderboardRoutes(router);
  registerCompatRoutes(router);

  const server = http.createServer(async (req, res) => {
    // 1. CORS headers
    const origin = req.headers.origin;
    const allowedOrigin = getAllowedCorsOrigin(origin);
    if (allowedOrigin) {
      res.setHeader("Access-Control-Allow-Origin", allowedOrigin);
      res.setHeader("Vary", "Origin");
    }
    res.setHeader("Access-Control-Allow-Credentials", "true");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    res.setHeader(
      "Access-Control-Allow-Headers",
      "Content-Type, Authorization, Cookie, X-Requested-With"
    );

    if (req.method === "OPTIONS") {
      res.statusCode = 204;
      res.end();
      return;
    }

    // Apply security headers + CSRF enforcement. Returns false => request
    // already answered (403). Short-circuit further handling.
    if (!applySecurity(req, res)) {
      return;
    }

    if (!acceptingRequests) {
      res.statusCode = 503;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(JSON.stringify({ error: "Server is shutting down." }));
      return;
    }

    // 2. Parse URL & Query
    const parsedUrl = new URL(req.url, `http://${req.headers.host || "localhost"}`);
    const pathname = parsedUrl.pathname;
    const query = Object.fromEntries(parsedUrl.searchParams.entries());

    // 3. Response / Reply adapter
    let responseSent = false;
    const reply = {
      statusCode: 200,
      headers: {},
      status(code) {
        this.statusCode = code;
        return this;
      },
      header(name, value) {
        if (name.toLowerCase() === "set-cookie") {
          const existing = this.headers["Set-Cookie"];
          if (existing) {
            if (Array.isArray(existing)) existing.push(value);
            else this.headers["Set-Cookie"] = [existing, value];
          } else {
            this.headers["Set-Cookie"] = value;
          }
        } else {
          this.headers[name] = value;
        }
        return this;
      },
      send(data) {
        if (responseSent) return;
        responseSent = true;
        res.statusCode = this.statusCode;
        for (const [k, v] of Object.entries(this.headers)) {
          if (k.toLowerCase() === "set-cookie") {
            // Merge with any Set-Cookie already issued by the security
            // middleware (the CSRF cookie) instead of clobbering it.
            const existing = res.getHeader("Set-Cookie");
            if (existing) {
              const list = Array.isArray(existing) ? existing : [existing];
              res.setHeader("Set-Cookie", [...list, v]);
            } else {
              res.setHeader("Set-Cookie", v);
            }
          } else {
            res.setHeader(k, v);
          }
        }
        if (data === undefined || data === null) {
          res.end();
        } else if (typeof data === "string" || Buffer.isBuffer(data)) {
          if (!res.getHeader("Content-Type")) {
            res.setHeader("Content-Type", "text/plain; charset=utf-8");
          }
          res.end(data);
        } else {
          if (!res.getHeader("Content-Type")) {
            res.setHeader("Content-Type", "application/json; charset=utf-8");
          }
          res.end(JSON.stringify(data));
        }
      }
    };

    // 4. Read body for non-GET/HEAD
    req.query = query;
    req.params = {};
    req.body = null;

    try {
      if (["POST", "PUT", "PATCH"].includes(req.method)) {
        const bodyStr = await readRequestBody(req);
        if (bodyStr.trim()) {
          try {
            req.body = JSON.parse(bodyStr);
          } catch {
            const error = new Error("Malformed JSON payload in request body.");
            error.statusCode = 400;
            error.code = "INVALID_JSON";
            throw error;
          }
        } else {
          req.body = {};
        }
      }

      // 5. Match route
      const matched = router.find(req.method, pathname);
      if (!matched) {
        const notFoundError = new Error(`Route ${req.method} ${pathname} not found.`);
        notFoundError.statusCode = 404;
        notFoundError.code = "NOT_FOUND";
        throw notFoundError;
      }

      req.params = matched.params;
      await matched.handler(req, reply);
    } catch (error) {
      handleError(error, reply);
    }
  });

  return {
    server,
    router,
    setShuttingDown() {
      acceptingRequests = false;
    }
  };
}

export function startServer(port = process.env.PORT || 3000) {
  const { server, setShuttingDown } = createServer();
  const cleanupIntervalMs = 15 * 60 * 1000; // 15 minutes
  const cleanupTimer = setInterval(() => {
    cleanupExpiredSessions().catch((error) => {
      console.error("[focus-forge-backend] Session cleanup failed:", {
        message: error.message,
        code: error.code
      });
    });
  }, cleanupIntervalMs);
  cleanupTimer.unref?.();
  let shutdownStarted = false;
  return new Promise((resolve, reject) => {
    server.listen(port, () => {
      console.log(`[focus-forge-backend] Server listening on port ${port}`);

      const handleShutdown = async (signal) => {
        if (shutdownStarted) return;
        shutdownStarted = true;
        setShuttingDown();
        clearInterval(cleanupTimer);
        console.log(`[focus-forge-backend] Received ${signal}. Initiating graceful shutdown...`);
        server.close(async () => {
          try {
            await closeDatabase();
            console.log("[focus-forge-backend] Database pool drained. Shutdown complete.");
          } catch (dbErr) {
            console.error("[focus-forge-backend] Error draining database pool:", dbErr);
          }
          process.exit(0);
        });

        // Force shutdown if connections do not close in 10 seconds
        setTimeout(() => {
          console.error("[focus-forge-backend] Forced shutdown after timeout.");
          process.exit(1);
        }, 10000).unref();
      };

      process.once("SIGTERM", () => handleShutdown("SIGTERM"));
      process.once("SIGINT", () => handleShutdown("SIGINT"));

      resolve(server);
    });
    server.on("error", (error) => {
      clearInterval(cleanupTimer);
      reject(error);
    });
  });
}

// Auto-start when executed directly (e.g. node 05-BACKEND/API/server.js)
if (process.argv[1]) {
  try {
    const currentFilePath = fileURLToPath(import.meta.url);
    if (process.argv[1] === currentFilePath || process.argv[1].endsWith("server.js")) {
      const port = Number.parseInt(process.env.PORT, 10) || 3000;
      startServer(port).catch((err) => {
        console.error("[focus-forge-backend] Failed to start server:", err);
        process.exit(1);
      });
    }
  } catch {
    // Ignore URL conversion errors in non-standard execution contexts
  }
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function readRequestBody(req, maxBytes = 1_048_576) {
  return new Promise((resolve, reject) => {
    let body = "";
    let received = 0;

    req.on("data", (chunk) => {
      received += chunk.length;
      if (received > maxBytes) {
        const error = new Error("Request body exceeds maximum size (1MB).");
        error.statusCode = 413;
        error.code = "PAYLOAD_TOO_LARGE";
        req.destroy();
        reject(error);
        return;
      }
      body += chunk.toString("utf8");
    });

    req.on("end", () => resolve(body));
    req.on("error", reject);
  });
}