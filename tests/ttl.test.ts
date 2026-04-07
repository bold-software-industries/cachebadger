// tests/ttl.test.ts
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { TtlCleaner } from "../src/ttl.js";
import { Store } from "../src/store.js";
import { SqliteRepository } from "../src/db/sqlite.js";
import { LocalBlobStore } from "../src/blob/local.js";
import { StoreEventEmitter } from "../src/events.js";
import type { Config } from "../src/config.js";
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

describe("TtlCleaner", () => {
  let store: Store;
  let repo: SqliteRepository;
  let tmpDir: string;

  beforeEach(async () => {
    tmpDir = path.join(os.tmpdir(), `mcp-ttl-test-${Date.now()}`);
    fs.mkdirSync(tmpDir, { recursive: true });
    repo = new SqliteRepository(`file:${path.join(tmpDir, "test.db")}`);
    await repo.initialize();
    const blobStore = new LocalBlobStore(path.join(tmpDir, "blobs"));
    const events = new StoreEventEmitter();
    store = new Store(repo, blobStore, events, baseConfig);
  });

  afterEach(async () => {
    await repo.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("cleans up expired records on tick", async () => {
    // Insert a record with TTL of 0 seconds
    await store.put({
      uri: "mstore://default/ns/ephemeral",
      content: { temp: true },
      metadata: { type: "t", content_summary: "temp", ttl: 0 },
    });

    // Wait a moment so it expires
    await new Promise((r) => setTimeout(r, 50));

    const cleaner = new TtlCleaner(store, 1);
    const count = await cleaner.tick();
    cleaner.stop();

    expect(count).toBe(1);
    expect(await store.get("mstore://default/ns/ephemeral")).toBeNull();
  });

  it("start and stop control the interval", () => {
    vi.useFakeTimers();
    const cleaner = new TtlCleaner(store, 10);
    cleaner.start();
    expect(cleaner.isRunning()).toBe(true);
    cleaner.stop();
    expect(cleaner.isRunning()).toBe(false);
    vi.useRealTimers();
  });
});
