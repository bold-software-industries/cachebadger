// tests/integration.test.ts
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import { Store } from "../src/store.js";
import { SqliteRepository } from "../src/db/sqlite.js";
import { LocalBlobStore } from "../src/blob/local.js";
import { StoreEventEmitter } from "../src/events.js";
import { NoneAuthProvider } from "../src/auth/none.js";
import type { Config } from "../src/config.js";
import fs from "fs";
import os from "os";
import path from "path";
import type { Express } from "express";

const baseConfig: Config = {
  port: 5050,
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
  rateLimitWindowMs: 60_000,
  rateLimitMax: 0,
};

describe("Integration: full CRUD flow", () => {
  let app: Express;
  let repo: SqliteRepository;
  let tmpDir: string;

  beforeAll(async () => {
    tmpDir = path.join(os.tmpdir(), `mcp-integration-${Date.now()}`);
    fs.mkdirSync(tmpDir, { recursive: true });

    repo = new SqliteRepository(`file:${path.join(tmpDir, "test.db")}`);
    await repo.initialize();
    const blobStore = new LocalBlobStore(path.join(tmpDir, "blobs"));
    const events = new StoreEventEmitter();
    const store = new Store(repo, blobStore, events, baseConfig);

    app = createApp({
      store,
      events,
      authProvider: new NoneAuthProvider(),
      config: baseConfig,
    });
  });

  afterAll(async () => {
    await repo.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("health check returns ok", async () => {
    const res = await request(app).get("/health").expect(200);
    expect(res.body.status).toBe("ok");
  });

  it("full lifecycle: create, read, list, delete", async () => {
    // Create
    await request(app)
      .put("/records/default/sensors/temperature/daily")
      .send({
        content: { curves: [1, 2, 3], timestamps: [100, 200, 300] },
        metadata: {
          type: "timeseries",
          content_summary: "Temperature readings for today",
        },
      })
      .expect(200);

    // Read
    const getRes = await request(app)
      .get("/records/default/sensors/temperature/daily")
      .expect(200);
    expect(getRes.body.content.curves).toEqual([1, 2, 3]);
    expect(getRes.body.metadata.type).toBe("timeseries");

    // List
    const listRes = await request(app)
      .get("/records/default/sensors/?prefix=true")
      .expect(200);
    expect(listRes.body).toHaveLength(1);
    expect(listRes.body[0].uri).toBe(
      "mstore://default/sensors/temperature/daily"
    );

    // Delete
    await request(app)
      .delete("/records/default/sensors/temperature/daily")
      .expect(200);

    // Confirm deleted
    await request(app)
      .get("/records/default/sensors/temperature/daily")
      .expect(404);
  });

  it("shared namespace is accessible", async () => {
    await request(app)
      .put("/records/shared/config/app-settings")
      .send({
        content: { theme: "dark", locale: "en" },
        metadata: { type: "config", content_summary: "App settings" },
      })
      .expect(200);

    const res = await request(app)
      .get("/records/shared/config/app-settings")
      .expect(200);
    expect(res.body.content.theme).toBe("dark");
  });

  it("subscriptions endpoint works", async () => {
    const res = await request(app).get("/subscriptions").expect(200);
    expect(res.body).toHaveProperty("count");
    expect(res.body).toHaveProperty("patterns");
  });
});
