// src/store.ts
import type { RecordRepository } from "./db/interface.js";
import type { BlobStore } from "./blob/interface.js";
import type { StoreEventEmitter } from "./events.js";
import type { StoreRecord, RecordMetadata, DbRow, ChangeEvent } from "./types.js";
import type { Config } from "./config.js";
import type { Encryptor } from "./encryption.js";
import { parseUri } from "./uri.js";
import { Readable } from "stream";

export interface PutInput {
  uri: string;
  content: Record<string, unknown> | null;
  metadata: Partial<RecordMetadata> & { type: string; content_summary: string };
  blob?: Readable;
}

export class Store {
  private encryptor: Encryptor | null = null;

  constructor(
    private repo: RecordRepository,
    private blobStore: BlobStore,
    private events: StoreEventEmitter,
    private config: Config
  ) {}

  setEncryptor(encryptor: Encryptor): void {
    this.encryptor = encryptor;
  }

  async put(input: PutInput): Promise<StoreRecord> {
    const parsed = parseUri(input.uri);
    const now = new Date().toISOString();

    // Check size limit
    const contentStr = input.content ? JSON.stringify(input.content) : null;
    if (contentStr && Buffer.byteLength(contentStr) > this.config.maxRecordSizeBytes) {
      throw new Error(
        `Record content exceeds maximum size of ${this.config.maxRecordSizeBytes} bytes`
      );
    }

    // Determine TTL
    const ttl = input.metadata.ttl !== undefined
      ? input.metadata.ttl
      : (this.config.defaultRecordTtl ?? null);

    // Calculate expires_at from TTL
    let expiresAt: string | null = null;
    if (ttl !== null) {
      expiresAt = new Date(Date.now() + ttl * 1000).toISOString();
    }

    // Handle blob
    let blobRef: string | null = input.metadata.blob_ref ?? null;
    if (input.blob) {
      const blobPath = parsed.fullPath.replace(/\//g, "/");
      blobRef = await this.blobStore.put(blobPath, input.blob);
    }

    // Build full metadata
    const existing = await this.repo.get(input.uri);
    const metadata: RecordMetadata = {
      type: input.metadata.type,
      content_summary: input.metadata.content_summary,
      created_at: existing?.created_at ?? now,
      updated_at: now,
      ttl,
      blob_ref: blobRef,
      ...input.metadata,
    };
    metadata.created_at = existing?.created_at ?? now;
    metadata.updated_at = now;
    metadata.ttl = ttl;
    metadata.blob_ref = blobRef;

    // Encrypt content if configured
    let storedContent = contentStr;
    if (storedContent && this.encryptor) {
      storedContent = this.encryptor.encrypt(storedContent);
    }

    const row: DbRow = {
      uri: input.uri,
      user_id: parsed.user,
      namespace: parsed.namespace,
      content: storedContent,
      metadata: JSON.stringify(metadata),
      blob_ref: blobRef,
      created_at: metadata.created_at,
      updated_at: metadata.updated_at,
      expires_at: expiresAt,
    };

    await this.repo.put(row);

    // Emit change event
    const event: ChangeEvent = {
      action: "put",
      uri: input.uri,
      updated_at: metadata.updated_at,
    };
    this.events.emit(event);

    return {
      uri: input.uri,
      content: input.content,
      metadata,
    };
  }

  async get(uri: string): Promise<StoreRecord | null> {
    const row = await this.repo.get(uri);
    if (!row) return null;
    return this.rowToRecord(row);
  }

  async list(uriPrefix: string, since?: string): Promise<StoreRecord[]> {
    const rows = await this.repo.list(uriPrefix, since);
    return rows.map((row) => this.rowToRecord(row));
  }

  async delete(uri: string): Promise<boolean> {
    const existing = await this.repo.get(uri);
    if (existing?.blob_ref) {
      await this.blobStore.delete(existing.blob_ref);
    }

    const deleted = await this.repo.delete(uri);
    if (deleted) {
      this.events.emit({
        action: "delete",
        uri,
        updated_at: new Date().toISOString(),
      });
    }
    return deleted;
  }

  async getBlob(uri: string): Promise<Readable | null> {
    const row = await this.repo.get(uri);
    if (!row?.blob_ref) return null;
    return this.blobStore.get(row.blob_ref);
  }

  async cleanupExpired(): Promise<number> {
    const deletedUris = await this.repo.deleteExpired();
    for (const uri of deletedUris) {
      this.events.emit({
        action: "delete",
        uri,
        updated_at: new Date().toISOString(),
      });
    }
    return deletedUris.length;
  }

  private rowToRecord(row: DbRow): StoreRecord {
    let content: Record<string, unknown> | null = null;
    if (row.content) {
      let raw = row.content;
      if (this.encryptor) {
        raw = this.encryptor.decrypt(raw);
      }
      content = JSON.parse(raw);
    }

    return {
      uri: row.uri,
      content,
      metadata: JSON.parse(row.metadata),
    };
  }
}
