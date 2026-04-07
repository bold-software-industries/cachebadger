import { describe, it, expect, beforeEach, afterEach } from "vitest";
import { SqliteRepository } from "../../src/db/sqlite.js";
import type { DbRow } from "../../src/types.js";
import fs from "fs";
import path from "path";
import os from "os";

function makeRow(overrides: Partial<DbRow> = {}): DbRow {
  return {
    uri: "mstore://default/ns/test-1",
    user_id: "default",
    namespace: "ns",
    content: JSON.stringify({ value: 42 }),
    metadata: JSON.stringify({
      type: "test",
      created_at: "2026-04-06T10:00:00Z",
      updated_at: "2026-04-06T10:00:00Z",
      ttl: null,
      blob_ref: null,
      content_summary: "test record",
    }),
    blob_ref: null,
    created_at: "2026-04-06T10:00:00Z",
    updated_at: "2026-04-06T10:00:00Z",
    expires_at: null,
    ...overrides,
  };
}

describe("SqliteRepository", () => {
  let repo: SqliteRepository;
  let dbPath: string;

  beforeEach(async () => {
    dbPath = path.join(os.tmpdir(), `mcp-store-test-${Date.now()}.db`);
    repo = new SqliteRepository(`file:${dbPath}`);
    await repo.initialize();
  });

  afterEach(async () => {
    await repo.close();
    if (fs.existsSync(dbPath)) fs.unlinkSync(dbPath);
  });

  it("puts and gets a record", async () => {
    const row = makeRow();
    await repo.put(row);
    const result = await repo.get(row.uri);
    expect(result).not.toBeNull();
    expect(result!.uri).toBe(row.uri);
    expect(result!.content).toBe(row.content);
  });

  it("returns null for missing record", async () => {
    const result = await repo.get("mstore://default/ns/nonexistent");
    expect(result).toBeNull();
  });

  it("upserts on put (updates existing)", async () => {
    const row = makeRow();
    await repo.put(row);

    const updated = makeRow({
      content: JSON.stringify({ value: 99 }),
      updated_at: "2026-04-06T11:00:00Z",
    });
    await repo.put(updated);

    const result = await repo.get(row.uri);
    expect(JSON.parse(result!.content!).value).toBe(99);
  });

  it("lists records by prefix", async () => {
    await repo.put(makeRow({ uri: "mstore://default/ns/a/1" }));
    await repo.put(makeRow({ uri: "mstore://default/ns/a/2" }));
    await repo.put(makeRow({ uri: "mstore://default/ns/b/1" }));

    const results = await repo.list("mstore://default/ns/a/");
    expect(results).toHaveLength(2);
    expect(results.map((r) => r.uri).sort()).toEqual([
      "mstore://default/ns/a/1",
      "mstore://default/ns/a/2",
    ]);
  });

  it("lists records with since filter", async () => {
    await repo.put(
      makeRow({
        uri: "mstore://default/ns/old",
        updated_at: "2026-04-01T00:00:00Z",
      })
    );
    await repo.put(
      makeRow({
        uri: "mstore://default/ns/new",
        updated_at: "2026-04-06T12:00:00Z",
      })
    );

    const results = await repo.list(
      "mstore://default/ns/",
      "2026-04-05T00:00:00Z"
    );
    expect(results).toHaveLength(1);
    expect(results[0].uri).toBe("mstore://default/ns/new");
  });

  it("deletes a record and returns true", async () => {
    await repo.put(makeRow());
    const deleted = await repo.delete("mstore://default/ns/test-1");
    expect(deleted).toBe(true);
    expect(await repo.get("mstore://default/ns/test-1")).toBeNull();
  });

  it("returns false when deleting non-existent record", async () => {
    const deleted = await repo.delete("mstore://default/ns/nope");
    expect(deleted).toBe(false);
  });

  it("deletes expired records and returns their URIs", async () => {
    await repo.put(
      makeRow({
        uri: "mstore://default/ns/expired",
        expires_at: "2020-01-01T00:00:00Z",
        blob_ref: "blobs/expired.bin",
      })
    );
    await repo.put(
      makeRow({
        uri: "mstore://default/ns/alive",
        expires_at: null,
      })
    );

    const deleted = await repo.deleteExpired();
    const uris = deleted.map((d) => d.uri);
    expect(uris).toContain("mstore://default/ns/expired");
    expect(uris).not.toContain("mstore://default/ns/alive");
    expect(await repo.get("mstore://default/ns/expired")).toBeNull();
    expect(await repo.get("mstore://default/ns/alive")).not.toBeNull();
  });

  it("deleteExpired is atomic and returns blob_ref", async () => {
    await repo.put(
      makeRow({
        uri: "mstore://default/ns/exp1",
        expires_at: "2020-01-01T00:00:00Z",
        blob_ref: "blobs/exp1.bin",
      })
    );
    await repo.put(
      makeRow({
        uri: "mstore://default/ns/exp2",
        expires_at: "2020-01-01T00:00:00Z",
        blob_ref: null,
      })
    );
    await repo.put(
      makeRow({ uri: "mstore://default/ns/alive", expires_at: null })
    );

    const deleted = await repo.deleteExpired();

    const uris = deleted.map((d) => d.uri);
    expect(uris).toContain("mstore://default/ns/exp1");
    expect(uris).toContain("mstore://default/ns/exp2");
    expect(uris).not.toContain("mstore://default/ns/alive");

    const exp1 = deleted.find((d) => d.uri === "mstore://default/ns/exp1");
    expect(exp1?.blob_ref).toBe("blobs/exp1.bin");

    const exp2 = deleted.find((d) => d.uri === "mstore://default/ns/exp2");
    expect(exp2?.blob_ref).toBeNull();

    expect(await repo.get("mstore://default/ns/exp1")).toBeNull();
    expect(await repo.get("mstore://default/ns/alive")).not.toBeNull();
  });
});
