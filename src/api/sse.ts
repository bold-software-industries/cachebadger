// src/api/sse.ts
import { Router, type Request, type Response } from "express";
import type { StoreEventEmitter } from "../events.js";

export function createSseRouter(events: StoreEventEmitter): Router {
  const router = Router();

  // GET /subscribe?path=<pattern>
  router.get("/subscribe", (req: Request, res: Response) => {
    const pattern = req.query.path as string;
    if (!pattern) {
      res.status(400).json({ error: "Missing path query parameter" });
      return;
    }

    // Verify the user can access the pattern's user segment
    const patternUser = pattern.split("/")[0];
    if (
      req.auth &&
      patternUser !== "shared" &&
      patternUser !== req.auth.userId
    ) {
      res.status(403).json({ error: "Access denied" });
      return;
    }

    // Set SSE headers
    res.setHeader("Content-Type", "text/event-stream");
    res.setHeader("Cache-Control", "no-cache");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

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
