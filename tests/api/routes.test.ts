// tests/api/routes.test.ts
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import request from "supertest";
import express from "express";
import { createRecordsRouter } from "../../src/api/routes.js";
import { Store } from "../../src/store.js";
import { SqliteRepository } from "../../src/db/sqlite.js";
import { LocalBlobStore } from "../../src/blob/local.js";
import { StoreEventEmitter } from "../../src/events.js";
import type { Config } from "../../src/config.js";
import fs from "fs";
import os from "os";
import path from "path";

const baseConfig: Config = {
  port: 3000,
  dbBackend: "sqlite",
  databaseUrl: "",
  authMode: "none",
  blobStorage: "local",
  blobStoragePath: "",
  encryptionKey: null,
  maxRecordSizeBytes: 10 * 1024 * 1024,
  maxBlobSizeBytes: 5 * 1024 * 1024 * 1024,
  defaultRecordTtl: null,
  ttlCleanupInterval: 60,
};

describe("REST API /records", () => {
  let app: express.Express;
  let repo: SqliteRepository;
  let tmpDir: string;

  beforeEach(async () => {
    tmpDir = path.join(os.tmpdir(), `mcp-api-test-${Date.now()}`);
    fs.mkdirSync(tmpDir, { recursive: true });

    repo = new SqliteRepository(`file:${path.join(tmpDir, "test.db")}`);
    await repo.initialize();
    const blobStore = new LocalBlobStore(path.join(tmpDir, "blobs"));
    const events = new StoreEventEmitter();
    const store = new Store(repo, blobStore, events, baseConfig);

    app = express();
    app.use(express.json());
    // Simulate auth middleware (none mode)
    app.use((req, _res, next) => {
      req.auth = { userId: "default" };
      next();
    });
    app.use("/records", createRecordsRouter(store));
  });

  afterEach(async () => {
    await repo.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("PUT and GET a record", async () => {
    await request(app)
      .put("/records/default/ns/rec-1")
      .send({
        content: { value: 42 },
        metadata: { type: "test", content_summary: "test record" },
      })
      .expect(200);

    const res = await request(app)
      .get("/records/default/ns/rec-1")
      .expect(200);

    expect(res.body.content).toEqual({ value: 42 });
    expect(res.body.metadata.type).toBe("test");
  });

  it("GET returns 404 for missing record", async () => {
    await request(app).get("/records/default/ns/nope").expect(404);
  });

  it("GET with prefix=true lists records", async () => {
    await request(app)
      .put("/records/default/ns/a/1")
      .send({
        content: { v: 1 },
        metadata: { type: "t", content_summary: "one" },
      });
    await request(app)
      .put("/records/default/ns/a/2")
      .send({
        content: { v: 2 },
        metadata: { type: "t", content_summary: "two" },
      });

    const res = await request(app)
      .get("/records/default/ns/a/?prefix=true")
      .expect(200);

    expect(res.body).toHaveLength(2);
  });

  it("DELETE removes a record", async () => {
    await request(app)
      .put("/records/default/ns/del")
      .send({
        content: null,
        metadata: { type: "t", content_summary: "" },
      });

    await request(app).delete("/records/default/ns/del").expect(200);
    await request(app).get("/records/default/ns/del").expect(404);
  });

  it("DELETE returns 404 for missing record", async () => {
    await request(app).delete("/records/default/ns/nope").expect(404);
  });

  it("rejects access to another user's path", async () => {
    await request(app)
      .put("/records/otheruser/ns/secret")
      .send({
        content: { v: 1 },
        metadata: { type: "t", content_summary: "" },
      })
      .expect(403);
  });

  it("allows access to shared namespace", async () => {
    await request(app)
      .put("/records/shared/config/defaults")
      .send({
        content: { theme: "dark" },
        metadata: { type: "config", content_summary: "defaults" },
      })
      .expect(200);

    const res = await request(app)
      .get("/records/shared/config/defaults")
      .expect(200);

    expect(res.body.content.theme).toBe("dark");
  });
});
