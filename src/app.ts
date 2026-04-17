// src/app.ts
import express from "express";
import cors from "cors";
import { createRecordsRouter } from "./api/routes.js";
import { createSseRouter } from "./api/sse.js";
import { authMiddleware } from "./auth/middleware.js";
import type { AuthProvider } from "./auth/interface.js";
import type { Store } from "./store.js";
import type { StoreEventEmitter } from "./events.js";
import type { Config } from "./config.js";
import type { RecordRepository } from "./db/interface.js";
import { fileURLToPath } from "url";
import path from "path";

// Simple in-memory rate limiter
const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

// Periodic cleanup of expired rate limit entries
setInterval(() => {
  const now = Date.now();
  for (const [ip, entry] of rateLimitStore) {
    if (now > entry.resetAt) rateLimitStore.delete(ip);
  }
}, 60_000).unref(); // .unref() so this doesn't keep the process alive

function simpleRateLimit(windowMs: number, max: number) {
  // max <= 0 disables rate limiting (documented behavior)
  if (max <= 0) {
    return (_req: express.Request, _res: express.Response, next: express.NextFunction) => next();
  }
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const ip = req.ip ?? "unknown";
    const now = Date.now();
    const entry = rateLimitStore.get(ip);

    if (!entry || now > entry.resetAt) {
      if (entry) rateLimitStore.delete(ip);  // clean up expired entry
      rateLimitStore.set(ip, { count: 1, resetAt: now + windowMs });
      return next();
    }

    entry.count++;
    if (entry.count > max) {
      res.status(429).json({ error: "Too many requests" });
      return;
    }

    next();
  };
}

export interface AppDependencies {
  store: Store;
  events: StoreEventEmitter;
  authProvider: AuthProvider;
  config: Config;
  repo?: RecordRepository;
}

export function createApp(deps: AppDependencies): express.Express {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: deps.config.maxRecordSizeBytes }));
  app.use(simpleRateLimit(deps.config.rateLimitWindowMs, deps.config.rateLimitMax));
  app.use(authMiddleware(deps.authProvider));

  // API routes
  app.use("/records", createRecordsRouter(deps.store));
  app.use(createSseRouter(deps.events));

  // Redirect root to admin
  app.get("/", (_req, res) => {
    res.redirect("/admin/");
  });

  // Health check — verifies DB connectivity if repo was provided
  app.get("/health", async (_req, res) => {
    if (deps.repo) {
      try {
        await deps.repo.ping();
      } catch (err: any) {
        res.status(503).json({ status: "error", error: err.message });
        return;
      }
    }
    res.json({ status: "ok" });
  });

  // Admin UI (served from built static files)
  const __dirname = path.dirname(fileURLToPath(import.meta.url));
  const adminPath = path.join(__dirname, "..", "admin", "dist");
  app.use("/admin", express.static(adminPath));
  app.get("/admin/*splat", (_req, res) => {
    res.sendFile(path.join(adminPath, "index.html"));
  });

  return app;
}
