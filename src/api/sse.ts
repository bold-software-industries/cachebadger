// src/api/sse.ts
import { Router, type Request, type Response } from "express";
import type { StoreEventEmitter } from "../events.js";
import { canAccess } from "../auth/interface.js";

export function createSseRouter(events: StoreEventEmitter): Router {
  const router = Router();

  // GET /subscribe?path=<pattern>
  router.get("/subscribe", (req: Request, res: Response) => {
    const pattern = req.query.path as string;
    if (!pattern) {
      res.status(400).json({ error: "Missing path query parameter" });
      return;
    }

    if (!req.auth) {
      res.status(403).json({ error: "Access denied" });
      return;
    }
    const auth = req.auth;

    // Set SSE headers
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    res.write(`data: ${JSON.stringify({ action: "connected", uri: pattern, updated_at: new Date().toISOString() })}\n\n`);

    // Heartbeat so proxies (Nginx default 60s) don't drop idle connections
    const heartbeat = setInterval(() => {
      res.write(": ping\n\n");
    }, 25_000);

    // Filter each event through canAccess — a wildcard pattern must not leak
    // events for records the subscriber can't read.
    const unsubscribe = events.subscribe(pattern, (event) => {
      if (!canAccess(auth, event.uri)) return;
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    });

    req.on("close", () => {
      clearInterval(heartbeat);
      unsubscribe();
    });
  });

  // GET /subscriptions — list active subscriptions (for admin/debugging)
  router.get("/subscriptions", (_req: Request, res: Response) => {
    res.json({
      count: events.subscriptionCount(),
      patterns: events.listSubscriptions(),
    });
  });

  return router;
}
