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

    // Build a synthetic URI from the pattern to reuse canAccess
    const basePattern = pattern.endsWith("/*") ? pattern.slice(0, -2) : pattern;
    const syntheticUri = `mstore://${basePattern}`;
    if (!req.auth || !canAccess(req.auth, syntheticUri)) {
      res.status(403).json({ error: "Access denied" });
      return;
    }

    // Set SSE headers
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    res.write(`data: ${JSON.stringify({ action: "connected", uri: pattern, updated_at: new Date().toISOString() })}\n\n`);

    const unsubscribe = events.subscribe(pattern, (event) => {
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    });

    req.on("close", () => {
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
