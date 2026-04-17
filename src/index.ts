// src/index.ts
import { loadConfig } from "./config.js";
import { createApp } from "./app.js";
import { Store } from "./store.js";
import { StoreEventEmitter } from "./events.js";
import { TtlCleaner } from "./ttl.js";
import { Encryptor } from "./encryption.js";
import { SqliteRepository } from "./db/sqlite.js";
import { LocalBlobStore } from "./blob/local.js";
import { NoneAuthProvider } from "./auth/none.js";
import { TokenAuthProvider } from "./auth/token.js";
import type { RecordRepository } from "./db/interface.js";
import type { BlobStore } from "./blob/interface.js";
import type { AuthProvider } from "./auth/interface.js";

async function main() {
  const config = loadConfig(process.env as Record<string, string>);

  // Database
  let repo: RecordRepository;
  if (config.dbBackend === "postgres") {
    const { PostgresRepository } = await import("./db/postgres.js");
    repo = new PostgresRepository(config.databaseUrl);
  } else {
    repo = new SqliteRepository(config.databaseUrl);
  }
  await repo.initialize();

  // Blob storage
  let blobStore: BlobStore;
  if (config.blobStorage === "s3") {
    const { S3BlobStore } = await import("./blob/s3.js");
    blobStore = new S3BlobStore(
      config.blobStorageEndpoint!,
      config.blobStorageBucket!,
      config.blobStorageAccessKey,
      config.blobStorageSecretKey
    );
  } else {
    blobStore = new LocalBlobStore(config.blobStoragePath);
  }

  // Events
  const events = new StoreEventEmitter();

  // Store
  const store = new Store(repo, blobStore, events, config);
  if (config.encryptionKey) {
    store.setEncryptor(new Encryptor(config.encryptionKey));
  }

  // MCP stdio mode
  if (process.argv.includes("--mcp")) {
    const { startMcpServer } = await import("./mcp/server.js");
    await startMcpServer(store);
    return;
  }

  // Auth
  let authProvider: AuthProvider;
  if (config.authMode === "token") {
    const tokenMap = new Map<string, string>();
    const tokenMapStr = process.env.TOKEN_MAP || "";
    for (const pair of tokenMapStr.split(",").filter(Boolean)) {
      const [token, userId] = pair.split(":");
      if (token && userId) tokenMap.set(token, userId);
    }
    authProvider = new TokenAuthProvider(tokenMap);
  } else if (config.authMode === "oauth2") {
    const { OAuth2AuthProvider } = await import("./auth/oauth2.js");
    authProvider = new OAuth2AuthProvider(
      config.oauth2Issuer!,
      config.oauth2Audience!
    );
  } else {
    authProvider = new NoneAuthProvider();
  }

  // TTL cleanup
  const ttlCleaner = new TtlCleaner(store, config.ttlCleanupInterval);
  ttlCleaner.start();

  // App
  const app = createApp({ store, events, authProvider, config, repo });

  const server = app.listen(config.port, () => {
    console.log(`CacheBadger listening on port ${config.port}`);
    console.log(`  DB backend: ${config.dbBackend}`);
    console.log(`  Blob storage: ${config.blobStorage}`);
    console.log(`  Auth mode: ${config.authMode}`);
    console.log(`  Encryption: ${config.encryptionKey ? "enabled" : "disabled"}`);
    console.log(`  Admin UI: http://localhost:${config.port}/admin`);
  });

  // Graceful shutdown
  const shutdown = async () => {
    console.log("Shutting down...");
    ttlCleaner.stop();
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await repo.close();
    process.exit(0);
  };
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

main().catch((err) => {
  console.error("Failed to start:", err);
  process.exit(1);
});
