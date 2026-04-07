// tests/config.test.ts
import { describe, it, expect } from "vitest";
import { loadConfig } from "../src/config.js";

describe("loadConfig", () => {
  it("returns defaults when no env vars set", () => {
    const config = loadConfig({});
    expect(config.port).toBe(3000);
    expect(config.dbBackend).toBe("sqlite");
    expect(config.databaseUrl).toBe("file:/data/store.db");
    expect(config.authMode).toBe("none");
    expect(config.blobStorage).toBe("local");
    expect(config.blobStoragePath).toBe("/data/blobs");
    expect(config.maxRecordSizeBytes).toBe(10 * 1024 * 1024);
    expect(config.maxBlobSizeBytes).toBe(5 * 1024 * 1024 * 1024);
    expect(config.defaultRecordTtl).toBeNull();
    expect(config.ttlCleanupInterval).toBe(60);
    expect(config.encryptionKey).toBeNull();
    expect(config.rateLimitWindowMs).toBe(60_000);
    expect(config.rateLimitMax).toBe(500);
  });

  it("parses all env vars", () => {
    const config = loadConfig({
      PORT: "8080",
      DB_BACKEND: "postgres",
      DATABASE_URL: "postgres://localhost:5432/mcpstore",
      AUTH_MODE: "token",
      BLOB_STORAGE: "s3",
      BLOB_STORAGE_PATH: "/custom/blobs",
      BLOB_STORAGE_ENDPOINT: "http://minio:9000",
      BLOB_STORAGE_BUCKET: "my-bucket",
      BLOB_STORAGE_ACCESS_KEY: "access123",
      BLOB_STORAGE_SECRET_KEY: "secret456",
      ENCRYPTION_KEY: "dGVzdGtleQ==",
      MAX_RECORD_SIZE: "5MB",
      MAX_BLOB_SIZE: "1GB",
      DEFAULT_RECORD_TTL: "3600",
      TTL_CLEANUP_INTERVAL: "120",
      RATE_LIMIT_WINDOW_MS: "30000",
      RATE_LIMIT_MAX: "100",
      OAUTH2_ISSUER: "https://auth.example.com",
      OAUTH2_AUDIENCE: "mcp-store",
    });
    expect(config.port).toBe(8080);
    expect(config.dbBackend).toBe("postgres");
    expect(config.databaseUrl).toBe("postgres://localhost:5432/mcpstore");
    expect(config.authMode).toBe("token");
    expect(config.blobStorage).toBe("s3");
    expect(config.blobStorageEndpoint).toBe("http://minio:9000");
    expect(config.blobStorageBucket).toBe("my-bucket");
    expect(config.blobStorageAccessKey).toBe("access123");
    expect(config.blobStorageSecretKey).toBe("secret456");
    expect(config.encryptionKey).toBe("dGVzdGtleQ==");
    expect(config.maxRecordSizeBytes).toBe(5 * 1024 * 1024);
    expect(config.maxBlobSizeBytes).toBe(1 * 1024 * 1024 * 1024);
    expect(config.defaultRecordTtl).toBe(3600);
    expect(config.ttlCleanupInterval).toBe(120);
    expect(config.oauth2Issuer).toBe("https://auth.example.com");
    expect(config.rateLimitWindowMs).toBe(30_000);
    expect(config.rateLimitMax).toBe(100);
    expect(config.oauth2Audience).toBe("mcp-store");
  });
});
