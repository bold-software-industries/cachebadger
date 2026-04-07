// src/config.ts

export interface Config {
  port: number;
  dbBackend: "sqlite" | "postgres";
  databaseUrl: string;
  authMode: "none" | "token" | "oauth2";
  oauth2Issuer?: string;
  oauth2Audience?: string;
  blobStorage: "local" | "s3";
  blobStoragePath: string;
  blobStorageEndpoint?: string;
  blobStorageBucket?: string;
  blobStorageAccessKey?: string;
  blobStorageSecretKey?: string;
  encryptionKey: string | null;
  maxRecordSizeBytes: number;
  maxBlobSizeBytes: number;
  defaultRecordTtl: number | null;
  ttlCleanupInterval: number;
  rateLimitWindowMs: number;
  rateLimitMax: number;
}

function parseSize(value: string): number {
  const match = value.match(/^(\d+(?:\.\d+)?)\s*(B|KB|MB|GB|TB)$/i);
  if (!match) throw new Error(`Invalid size format: ${value}`);
  const num = parseFloat(match[1]);
  const unit = match[2].toUpperCase();
  const multipliers: Record<string, number> = {
    B: 1,
    KB: 1024,
    MB: 1024 ** 2,
    GB: 1024 ** 3,
    TB: 1024 ** 4,
  };
  return Math.floor(num * multipliers[unit]);
}

export function loadConfig(env: Record<string, string | undefined>): Config {
  return {
    port: env.PORT ? parseInt(env.PORT, 10) : 5050,
    dbBackend: (env.DB_BACKEND as Config["dbBackend"]) || "sqlite",
    databaseUrl: env.DATABASE_URL || "file:/data/store.db",
    authMode: (env.AUTH_MODE as Config["authMode"]) || "none",
    oauth2Issuer: env.OAUTH2_ISSUER,
    oauth2Audience: env.OAUTH2_AUDIENCE,
    blobStorage: (env.BLOB_STORAGE as Config["blobStorage"]) || "local",
    blobStoragePath: env.BLOB_STORAGE_PATH || "/data/blobs",
    blobStorageEndpoint: env.BLOB_STORAGE_ENDPOINT,
    blobStorageBucket: env.BLOB_STORAGE_BUCKET,
    blobStorageAccessKey: env.BLOB_STORAGE_ACCESS_KEY,
    blobStorageSecretKey: env.BLOB_STORAGE_SECRET_KEY,
    encryptionKey: env.ENCRYPTION_KEY || null,
    maxRecordSizeBytes: env.MAX_RECORD_SIZE
      ? parseSize(env.MAX_RECORD_SIZE)
      : 10 * 1024 * 1024,
    maxBlobSizeBytes: env.MAX_BLOB_SIZE
      ? parseSize(env.MAX_BLOB_SIZE)
      : 5 * 1024 * 1024 * 1024,
    defaultRecordTtl: env.DEFAULT_RECORD_TTL
      ? parseInt(env.DEFAULT_RECORD_TTL, 10)
      : null,
    ttlCleanupInterval: env.TTL_CLEANUP_INTERVAL
      ? parseInt(env.TTL_CLEANUP_INTERVAL, 10)
      : 60,
    rateLimitWindowMs: env.RATE_LIMIT_WINDOW_MS
      ? parseInt(env.RATE_LIMIT_WINDOW_MS, 10)
      : 60_000,
    rateLimitMax: env.RATE_LIMIT_MAX
      ? parseInt(env.RATE_LIMIT_MAX, 10)
      : 500,
  };
}
