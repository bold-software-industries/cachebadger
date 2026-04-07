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
import { fileURLToPath } from "url";
import path from "path";

export interface AppDependencies {
  store: Store;
  events: StoreEventEmitter;
  authProvider: AuthProvider;
  config: Config;
}

export function createApp(deps: AppDependencies): express.Express {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: deps.config.maxRecordSizeBytes }));
  app.use(authMiddleware(deps.authProvider));

  // API routes
  app.use("/records", createRecordsRouter(deps.store));
  app.use(createSseRouter(deps.events));

  // Health check
  app.get("/health", (_req, res) => {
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
