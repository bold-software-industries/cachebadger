// tests/blob/local.test.ts
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { LocalBlobStore } from "../../src/blob/local.js";
import { Readable } from "stream";
import fs from "fs";
import path from "path";
import os from "os";

function streamToString(stream: Readable): Promise<string> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    stream.on("data", (chunk) => chunks.push(Buffer.from(chunk)));
    stream.on("end", () => resolve(Buffer.concat(chunks).toString("utf-8")));
    stream.on("error", reject);
  });
}

describe("LocalBlobStore", () => {
  let store: LocalBlobStore;
  let baseDir: string;

  beforeEach(() => {
    baseDir = path.join(os.tmpdir(), `mcp-blobs-test-${Date.now()}`);
    store = new LocalBlobStore(baseDir);
  });

  afterEach(() => {
    fs.rmSync(baseDir, { recursive: true, force: true });
  });

  it("puts and gets a blob", async () => {
    const input = Readable.from(Buffer.from("hello blob"));
    const ref = await store.put("test/file.bin", input);
    expect(ref).toBe("test/file.bin");

    const output = await store.get("test/file.bin");
    const content = await streamToString(output);
    expect(content).toBe("hello blob");
  });

  it("creates nested directories automatically", async () => {
    const input = Readable.from(Buffer.from("nested"));
    await store.put("a/b/c/deep.bin", input);
    expect(await store.exists("a/b/c/deep.bin")).toBe(true);
  });

  it("deletes a blob", async () => {
    const input = Readable.from(Buffer.from("delete me"));
    await store.put("deletable.bin", input);
    await store.delete("deletable.bin");
    expect(await store.exists("deletable.bin")).toBe(false);
  });

  it("delete is idempotent for missing blobs", async () => {
    await expect(store.delete("nonexistent.bin")).resolves.toBeUndefined();
  });

  it("get throws for missing blob", async () => {
    await expect(store.get("nope.bin")).rejects.toThrow();
  });
});
