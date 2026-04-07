// tests/mcp/server.test.ts
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { createMcpTools } from "../../src/mcp/server.js";
import { Store } from "../../src/store.js";
import { SqliteRepository } from "../../src/db/sqlite.js";
import { LocalBlobStore } from "../../src/blob/local.js";
import { StoreEventEmitter } from "../../src/events.js";
import type { Config } from "../../src/config.js";
import fs from "fs";
import os from "os";
import path from "path";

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
};

describe("MCP Tools", () => {
  let tools: ReturnType<typeof createMcpTools>;
  let store: Store;
  let repo: SqliteRepository;
  let tmpDir: string;

  beforeEach(async () => {
    tmpDir = path.join(os.tmpdir(), `mcp-tools-test-${Date.now()}`);
    fs.mkdirSync(tmpDir, { recursive: true });
    repo = new SqliteRepository(`file:${path.join(tmpDir, "test.db")}`);
    await repo.initialize();
    const blobStore = new LocalBlobStore(path.join(tmpDir, "blobs"));
    const events = new StoreEventEmitter();
    store = new Store(repo, blobStore, events, baseConfig);
    tools = createMcpTools(store);
  });

  afterEach(async () => {
    await repo.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("store_put creates a record and store_get retrieves it", async () => {
    const putResult = await tools.store_put({
      uri: "mstore://default/ns/mcp-1",
      content: { hello: "mcp" },
      type: "test",
      content_summary: "MCP test record",
    });
    expect(putResult.uri).toBe("mstore://default/ns/mcp-1");

    const getResult = await tools.store_get({
      uri: "mstore://default/ns/mcp-1",
    });
    expect(getResult!.content).toEqual({ hello: "mcp" });
  });

  it("store_list returns records matching prefix", async () => {
    await tools.store_put({
      uri: "mstore://default/ns/list/a",
      content: { v: 1 },
      type: "t",
      content_summary: "a",
    });
    await tools.store_put({
      uri: "mstore://default/ns/list/b",
      content: { v: 2 },
      type: "t",
      content_summary: "b",
    });

    const results = await tools.store_list({
      path_prefix: "mstore://default/ns/list/",
    });
    expect(results).toHaveLength(2);
  });

  it("store_delete removes a record", async () => {
    await tools.store_put({
      uri: "mstore://default/ns/del",
      content: null,
      type: "t",
      content_summary: "",
    });
    const deleted = await tools.store_delete({
      uri: "mstore://default/ns/del",
    });
    expect(deleted).toBe(true);

    const result = await tools.store_get({ uri: "mstore://default/ns/del" });
    expect(result).toBeNull();
  });
});
