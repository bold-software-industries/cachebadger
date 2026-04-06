import Database from "better-sqlite3";
import type { RecordRepository } from "./interface.js";
import type { DbRow } from "../types.js";

export class SqliteRepository implements RecordRepository {
  private db: Database.Database | null = null;
  private dbPath: string;

  constructor(databaseUrl: string) {
    // Strip "file:" prefix if present
    this.dbPath = databaseUrl.startsWith("file:")
      ? databaseUrl.slice(5)
      : databaseUrl;
  }

  async initialize(): Promise<void> {
    this.db = new Database(this.dbPath);
    this.db.pragma("journal_mode = WAL");
    this.db.pragma("foreign_keys = ON");

    this.db.exec(`
      CREATE TABLE IF NOT EXISTS records (
        uri          TEXT PRIMARY KEY,
        user_id      TEXT NOT NULL,
        namespace    TEXT NOT NULL,
        content      TEXT,
        metadata     TEXT NOT NULL,
        blob_ref     TEXT,
        created_at   TEXT NOT NULL,
        updated_at   TEXT NOT NULL,
        expires_at   TEXT
      )
    `);

    this.db.exec(`
      CREATE INDEX IF NOT EXISTS idx_records_expires_at
      ON records(expires_at) WHERE expires_at IS NOT NULL
    `);
  }

  async put(row: DbRow): Promise<void> {
    const stmt = this.db!.prepare(`
      INSERT INTO records (uri, user_id, namespace, content, metadata, blob_ref, created_at, updated_at, expires_at)
      VALUES (@uri, @user_id, @namespace, @content, @metadata, @blob_ref, @created_at, @updated_at, @expires_at)
      ON CONFLICT(uri) DO UPDATE SET
        content = @content,
        metadata = @metadata,
        blob_ref = @blob_ref,
        updated_at = @updated_at,
        expires_at = @expires_at
    `);
    stmt.run(row);
  }

  async get(uri: string): Promise<DbRow | null> {
    const stmt = this.db!.prepare("SELECT * FROM records WHERE uri = ?");
    const row = stmt.get(uri) as DbRow | undefined;
    return row ?? null;
  }

  async list(uriPrefix: string, since?: string): Promise<DbRow[]> {
    if (since) {
      const stmt = this.db!.prepare(
        "SELECT * FROM records WHERE uri LIKE ? AND updated_at > ? ORDER BY uri"
      );
      return stmt.all(uriPrefix + "%", since) as DbRow[];
    }
    const stmt = this.db!.prepare(
      "SELECT * FROM records WHERE uri LIKE ? ORDER BY uri"
    );
    return stmt.all(uriPrefix + "%") as DbRow[];
  }

  async delete(uri: string): Promise<boolean> {
    const stmt = this.db!.prepare("DELETE FROM records WHERE uri = ?");
    const result = stmt.run(uri);
    return result.changes > 0;
  }

  async deleteExpired(): Promise<string[]> {
    const now = new Date().toISOString();
    const selectStmt = this.db!.prepare(
      "SELECT uri FROM records WHERE expires_at IS NOT NULL AND expires_at <= ?"
    );
    const rows = selectStmt.all(now) as { uri: string }[];
    const uris = rows.map((r) => r.uri);

    if (uris.length > 0) {
      const deleteStmt = this.db!.prepare(
        "DELETE FROM records WHERE expires_at IS NOT NULL AND expires_at <= ?"
      );
      deleteStmt.run(now);
    }

    return uris;
  }

  async close(): Promise<void> {
    this.db?.close();
    this.db = null;
  }
}
