// tests/store.test.ts
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { Store } from "../src/store.js";
import { SqliteRepository } from "../src/db/sqlite.js";
import { LocalBlobStore } from "../src/blob/local.js";
import { StoreEventEmitter } from "../src/events.js";
import type { Config } from "../src/config.js";
import { Readable } from "stream";
import fs from "fs";
import path from "path";
import { baseConfig, makeTmpDir } from "./helpers.js";

function streamToString(stream: Readable): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    stream.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
    stream.on("end", () => resolve(Buffer.concat(chunks).toString("utf-8")));
    stream.on("error", reject);
  });
}

describe("Store", () => {
  let store: Store;
  let repo: SqliteRepository;
  let blobStore: LocalBlobStore;
  let events: StoreEventEmitter;
  let tmpDir: string;

  beforeEach(async () => {
    tmpDir = makeTmpDir();

    const dbPath = path.join(tmpDir, "test.db");
    const blobDir = path.join(tmpDir, "blobs");

    repo = new SqliteRepository(`file:${dbPath}`);
    await repo.initialize();
    blobStore = new LocalBlobStore(blobDir);
    events = new StoreEventEmitter();
    store = new Store(repo, blobStore, events, { ...baseConfig });
  });

  afterEach(async () => {
    await repo.close();
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("puts and gets a record", async () => {
    await store.put({
      uri: "mstore://default/ns/rec-1",
      content: { value: 42 },
      metadata: {
        type: "test",
        content_summary: "a test record",
      },
    });

    const record = await store.get("mstore://default/ns/rec-1");
    expect(record).not.toBeNull();
    expect(record!.content).toEqual({ value: 42 });
    expect(record!.metadata.type).toBe("test");
    expect(record!.metadata.content_summary).toBe("a test record");
    expect(record!.metadata.created_at).toBeDefined();
    expect(record!.metadata.updated_at).toBeDefined();
  });

  it("returns null for missing record", async () => {
    expect(await store.get("mstore://default/ns/nope")).toBeNull();
  });

  it("lists records by prefix", async () => {
    await store.put({
      uri: "mstore://default/ns/a/1",
      content: { v: 1 },
      metadata: { type: "t", content_summary: "one" },
    });
    await store.put({
      uri: "mstore://default/ns/a/2",
      content: { v: 2 },
      metadata: { type: "t", content_summary: "two" },
    });

    const results = await store.list("mstore://default/ns/a/");
    expect(results).toHaveLength(2);
  });

  it("deletes a record", async () => {
    await store.put({
      uri: "mstore://default/ns/del",
      content: null,
      metadata: { type: "t", content_summary: "deletable" },
    });
    const deleted = await store.delete("mstore://default/ns/del");
    expect(deleted).toBe(true);
    expect(await store.get("mstore://default/ns/del")).toBeNull();
  });

  it("emits change events on put", async () => {
    const received: any[] = [];
    events.subscribe("default/ns/*", (e) => received.push(e));

    await store.put({
      uri: "mstore://default/ns/evt",
      content: { x: 1 },
      metadata: { type: "t", content_summary: "event test" },
    });

    expect(received).toHaveLength(1);
    expect(received[0].action).toBe("put");
    expect(received[0].uri).toBe("mstore://default/ns/evt");
  });

  it("emits change events on delete", async () => {
    await store.put({
      uri: "mstore://default/ns/evt2",
      content: null,
      metadata: { type: "t", content_summary: "" },
    });

    const received: any[] = [];
    events.subscribe("default/ns/*", (e) => received.push(e));
    await store.delete("mstore://default/ns/evt2");

    expect(received).toHaveLength(1);
    expect(received[0].action).toBe("delete");
  });

  it("applies default TTL when configured", async () => {
    const storeWithTtl = new Store(repo, blobStore, events, {
      ...baseConfig,
      defaultRecordTtl: 3600,
    });

    await storeWithTtl.put({
      uri: "mstore://default/ns/ttl-test",
      content: null,
      metadata: { type: "t", content_summary: "" },
    });

    const record = await storeWithTtl.get("mstore://default/ns/ttl-test");
    expect(record!.metadata.ttl).toBe(3600);
  });

  it("record-level TTL overrides default", async () => {
    const storeWithTtl = new Store(repo, blobStore, events, {
      ...baseConfig,
      defaultRecordTtl: 3600,
    });

    await storeWithTtl.put({
      uri: "mstore://default/ns/ttl-override",
      content: null,
      metadata: { type: "t", content_summary: "", ttl: 60 },
    });

    const record = await storeWithTtl.get("mstore://default/ns/ttl-override");
    expect(record!.metadata.ttl).toBe(60);
  });

  it("rejects records exceeding max size", async () => {
    const smallStore = new Store(repo, blobStore, events, {
      ...baseConfig,
      maxRecordSizeBytes: 10,
    });

    await expect(
      smallStore.put({
        uri: "mstore://default/ns/big",
        content: { data: "a".repeat(100) },
        metadata: { type: "t", content_summary: "" },
      })
    ).rejects.toThrow("exceeds maximum");
  });

  it("puts and gets a blob", async () => {
    await store.put({
      uri: "mstore://default/ns/with-blob",
      content: { name: "file.bin" },
      metadata: { type: "binary", content_summary: "has a blob" },
      blob: Readable.from(Buffer.from("blob content")),
    });

    const record = await store.get("mstore://default/ns/with-blob");
    expect(record!.metadata.blob_ref).toBeTruthy();

    const blobStream = await store.getBlob("mstore://default/ns/with-blob");
    const content = await streamToString(blobStream!);
    expect(content).toBe("blob content");
  });

  it("cleanupExpired deletes orphaned blobs", async () => {
    // First put a record with a blob
    const blobContent = "hello blob";
    const stream = Readable.from([blobContent]);
    await store.put({
      uri: "mstore://default/ns/expiring-blob",
      content: null,
      metadata: { type: "file", content_summary: "will expire" },
      blob: stream,
    });

    // Read back the DB row to get blob_ref
    const row = await repo.get("mstore://default/ns/expiring-blob");
    expect(row).not.toBeNull();
    const blobRef = row!.blob_ref!;
    expect(blobRef).toBeDefined();

    // Confirm blob file exists
    expect(await blobStore.exists(blobRef)).toBe(true);

    // Force-expire by patching the row directly in DB
    await repo.put({ ...row!, expires_at: "2020-01-01T00:00:00Z" });

    // Run cleanup
    const count = await store.cleanupExpired();
    expect(count).toBe(1);

    // Blob must be gone
    expect(await blobStore.exists(blobRef)).toBe(false);
  });

  it("rejects blob upload that exceeds maxBlobSizeBytes", async () => {
    const smallConfig = { ...baseConfig, maxBlobSizeBytes: 10 }; // 10 bytes max
    const smallStore = new Store(repo, blobStore, events, smallConfig);

    const bigStream = Readable.from(["hello world! this is more than 10 bytes"]);

    await expect(
      smallStore.put({
        uri: "mstore://default/ns/too-big-blob",
        content: null,
        metadata: { type: "file", content_summary: "oversized" },
        blob: bigStream,
      })
    ).rejects.toThrow("exceeds maximum blob size");
  });
});
