// tests/blob/s3.test.ts
import { describe, it, expect } from "vitest";
import { S3BlobStore } from "../../src/blob/s3.js";

// Skip if no S3 endpoint available
const S3_ENDPOINT = process.env.TEST_S3_ENDPOINT;
const describeIfS3 = S3_ENDPOINT ? describe : describe.skip;

describeIfS3("S3BlobStore", () => {
  const store = new S3BlobStore(
    S3_ENDPOINT!,
    process.env.TEST_S3_BUCKET || "mcp-store-test",
    process.env.TEST_S3_ACCESS_KEY || "minioadmin",
    process.env.TEST_S3_SECRET_KEY || "minioadmin"
  );

  it("puts, gets, and deletes a blob", async () => {
    const { Readable } = await import("stream");
    const input = Readable.from(Buffer.from("s3 blob test"));
    const ref = await store.put("test/s3-file.bin", input);
    expect(ref).toBe("test/s3-file.bin");

    const output = await store.get("test/s3-file.bin");
    const chunks: Buffer[] = [];
    for await (const chunk of output) {
      chunks.push(Buffer.from(chunk));
    }
    expect(Buffer.concat(chunks).toString("utf-8")).toBe("s3 blob test");

    await store.delete("test/s3-file.bin");
    expect(await store.exists("test/s3-file.bin")).toBe(false);
  });
});
