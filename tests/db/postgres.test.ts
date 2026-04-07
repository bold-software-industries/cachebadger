// tests/db/postgres.test.ts
import { describe, it, expect, beforeEach, beforeAll, afterAll } from "vitest";
import { PostgresRepository } from "../../src/db/postgres.js";
import type { DbRow } from "../../src/types.js";

// Skip if no Postgres available
const PG_URL = process.env.TEST_POSTGRES_URL;
const describeIfPg = PG_URL ? describe : describe.skip;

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

describeIfPg("PostgresRepository", () => {
  let repo: PostgresRepository;

  beforeAll(async () => {
    repo = new PostgresRepository(PG_URL!);
    await repo.initialize();
  });

  afterAll(async () => {
    await repo.close();
  });

  beforeEach(async () => {
    await repo.deleteAll();
  });

  it("puts and gets a record", async () => {
    const row = makeRow();
    await repo.put(row);
    const result = await repo.get(row.uri);
    expect(result).not.toBeNull();
    expect(result!.uri).toBe(row.uri);
  });

  it("returns null for missing record", async () => {
    const result = await repo.get("mstore://default/ns/nope");
    expect(result).toBeNull();
  });

  it("lists records by prefix", async () => {
    await repo.put(makeRow({ uri: "mstore://default/ns/a/1" }));
    await repo.put(makeRow({ uri: "mstore://default/ns/a/2" }));
    await repo.put(makeRow({ uri: "mstore://default/ns/b/1" }));

    const results = await repo.list("mstore://default/ns/a/");
    expect(results).toHaveLength(2);
  });

  it("deletes a record", async () => {
    await repo.put(makeRow());
    const deleted = await repo.delete("mstore://default/ns/test-1");
    expect(deleted).toBe(true);
    expect(await repo.get("mstore://default/ns/test-1")).toBeNull();
  });

  it("deletes expired records", async () => {
    await repo.put(
      makeRow({
        uri: "mstore://default/ns/expired",
        expires_at: "2020-01-01T00:00:00Z",
      })
    );
    await repo.put(makeRow({ uri: "mstore://default/ns/alive", expires_at: null }));

    const deleted = await repo.deleteExpired();
    expect(deleted).toContain("mstore://default/ns/expired");
    expect(deleted).not.toContain("mstore://default/ns/alive");
  });

  it("round-trips JSONB content without double-encoding", async () => {
    const row = makeRow({
      uri: "mstore://default/ns/jsonb-test",
      content: JSON.stringify({ nested: { x: 1 }, arr: [1, 2] }),
      metadata: JSON.stringify({
        type: "test",
        content_summary: "jsonb test",
        created_at: "2026-04-07T00:00:00Z",
        updated_at: "2026-04-07T00:00:00Z",
        ttl: null,
        blob_ref: null,
      }),
    });
    await repo.put(row);
    const result = await repo.get(row.uri);
    expect(result).not.toBeNull();
    const content = JSON.parse(result!.content!);
    expect(content.nested.x).toBe(1);
    expect(content.arr).toEqual([1, 2]);
    const meta = JSON.parse(result!.metadata);
    expect(meta.type).toBe("test");
  });

  it("deleteExpired is atomic and returns blob_ref", async () => {
    await repo.put(
      makeRow({
        uri: "mstore://default/ns/pg-exp",
        expires_at: "2020-01-01T00:00:00Z",
        blob_ref: "blobs/pg-exp.bin",
      })
    );
    await repo.put(
      makeRow({ uri: "mstore://default/ns/pg-alive", expires_at: null })
    );

    const deleted = await repo.deleteExpired();
    const uris = deleted.map((d) => d.uri);
    expect(uris).toContain("mstore://default/ns/pg-exp");
    expect(uris).not.toContain("mstore://default/ns/pg-alive");
    expect(deleted.find((d) => d.uri === "mstore://default/ns/pg-exp")?.blob_ref).toBe(
      "blobs/pg-exp.bin"
    );
    expect(await repo.get("mstore://default/ns/pg-exp")).toBeNull();
  });
});
