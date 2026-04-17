// tests/helpers.ts
import type { Config } from "../src/config.js";
import os from "os";
import path from "path";
import fs from "fs";

export const baseConfig: Config = {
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

export function makeTmpDir(): string {
  const dir = path.join(os.tmpdir(), `cachebadger-test-${Date.now()}`);
  fs.mkdirSync(dir, { recursive: true });
  return dir;
}
