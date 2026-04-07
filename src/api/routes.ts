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
      const { content, metadata } = req.body ?? {};
      if (
        !metadata ||
        typeof metadata !== "object" ||
        typeof metadata.type !== "string" ||
        typeof metadata.content_summary !== "string"
      ) {
        res.status(400).json({
          error: "metadata must include 'type' (string) and 'content_summary' (string)",
        });
        return;
      }
      if (content !== undefined && content !== null && typeof content !== "object") {
        res.status(400).json({ error: "content must be an object or null" });
        return;
      }
      const record = await store.put({ uri, content: content ?? null, metadata });
      res.json(record);
    } catch (err: any) {
      if (err.message.includes("exceeds maximum")) {
        res.status(413).json({ error: err.message });
      } else {
        res.status(500).json({ error: err.message });
      }
    }
  });

  // GET /records — list all records accessible to the authenticated user
  router.get("/", async (req: Request, res: Response) => {
    if (!req.auth) {
      res.status(403).json({ error: "Access denied" });
      return;
    }
    try {
      const since = req.query.since as string | undefined;
      const userPrefix = `mstore://${req.auth.userId}/`;
      const [userRecords, sharedRecords] = await Promise.all([
        store.list(userPrefix, since),
        store.list("mstore://shared/", since),
      ]);
      const seen = new Set<string>();
      const records = [...userRecords, ...sharedRecords].filter((r) => {
        if (seen.has(r.uri)) return false;
        seen.add(r.uri);
        return true;
      });
      res.json(records);
    } catch (err: any) {
      res.status(500).json({ error: err.message });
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
