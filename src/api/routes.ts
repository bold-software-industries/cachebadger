// src/api/routes.ts
import { Router, type Request, type Response } from "express";
import type { Store } from "../store.js";
import { canAccess } from "../auth/interface.js";

export function createRecordsRouter(store: Store): Router {
  const router = Router();

  // PUT /records/:path — create/update record
  router.put("/*splat", async (req: Request, res: Response) => {
    const pathParam = Array.isArray(req.params.splat)
      ? req.params.splat.join("/")
      : req.params.splat || req.params[0];
    const uri = `mstore://${pathParam}`;

    if (!req.auth || !canAccess(req.auth, uri)) {
      res.status(403).json({ error: "Access denied" });
      return;
    }

    try {
      const { content, metadata } = req.body;
      const record = await store.put({ uri, content, metadata });
      res.json(record);
    } catch (err: any) {
      if (err.message.includes("exceeds maximum")) {
        res.status(413).json({ error: err.message });
      } else {
        res.status(500).json({ error: err.message });
      }
    }
  });

  // GET /records/:path — read record or list by prefix
  router.get("/*splat", async (req: Request, res: Response) => {
    const pathParam = Array.isArray(req.params.splat)
      ? req.params.splat.join("/")
      : req.params.splat || req.params[0];
    const uri = `mstore://${pathParam}`;

    if (!req.auth || !canAccess(req.auth, uri)) {
      res.status(403).json({ error: "Access denied" });
      return;
    }

    try {
      if (req.query.prefix === "true") {
        const since = req.query.since as string | undefined;
        const records = await store.list(uri, since);
        res.json(records);
      } else {
        const record = await store.get(uri);
        if (!record) {
          res.status(404).json({ error: "Record not found" });
          return;
        }
        res.json(record);
      }
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  // DELETE /records/:path — delete record
  router.delete("/*splat", async (req: Request, res: Response) => {
    const pathParam = Array.isArray(req.params.splat)
      ? req.params.splat.join("/")
      : req.params.splat || req.params[0];
    const uri = `mstore://${pathParam}`;

    if (!req.auth || !canAccess(req.auth, uri)) {
      res.status(403).json({ error: "Access denied" });
      return;
    }

    try {
      const deleted = await store.delete(uri);
      if (!deleted) {
        res.status(404).json({ error: "Record not found" });
        return;
      }
      res.json({ deleted: true });
    } catch (err: any) {
      res.status(500).json({ error: err.message });
    }
  });

  return router;
}
