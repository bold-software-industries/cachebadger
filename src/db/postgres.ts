// src/db/postgres.ts
import pg from "pg";
import type { RecordRepository } from "./interface.js";
import type { DbRow } from "../types.js";

export class PostgresRepository implements RecordRepository {
  private pool: pg.Pool;

  constructor(connectionString: string) {
    this.pool = new pg.Pool({ connectionString });
  }

  async initialize(): Promise<void> {
    // content is TEXT (not JSONB) so at-rest encryption stores opaque base64.
    // metadata stays JSONB — it's never encrypted.
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS records (
        uri          TEXT PRIMARY KEY,
        user_id      TEXT NOT NULL,
        namespace    TEXT NOT NULL,
        content      TEXT,
        metadata     JSONB NOT NULL,
        blob_ref     TEXT,
        created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
        expires_at   TIMESTAMPTZ
      )
    `);
    await this.pool.query(`
      CREATE INDEX IF NOT EXISTS idx_records_expires_at
      ON records(expires_at) WHERE expires_at IS NOT NULL
    `);
  }

  async put(row: DbRow): Promise<void> {
    await this.pool.query(
      `INSERT INTO records (uri, user_id, namespace, content, metadata, blob_ref, created_at, updated_at, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
       ON CONFLICT (uri) DO UPDATE SET
         content = $4, metadata = $5, blob_ref = $6, updated_at = $8, expires_at = $9`,
      [
        row.uri,
        row.user_id,
        row.namespace,
        row.content,
        JSON.parse(row.metadata),
        row.blob_ref,
        row.created_at,
        row.updated_at,
        row.expires_at,
      ]
    );
  }

  async get(uri: string): Promise<DbRow | null> {
    const result = await this.pool.query(
      "SELECT * FROM records WHERE uri = $1",
      [uri]
    );
    if (result.rows.length === 0) return null;
    return this.mapRow(result.rows[0]);
  }

  async list(uriPrefix: string, since?: string): Promise<DbRow[]> {
    if (since) {
      const result = await this.pool.query(
        "SELECT * FROM records WHERE uri LIKE $1 AND updated_at > $2 ORDER BY uri",
        [uriPrefix + "%", since]
      );
      return result.rows.map(this.mapRow);
    }
    const result = await this.pool.query(
      "SELECT * FROM records WHERE uri LIKE $1 ORDER BY uri",
      [uriPrefix + "%"]
    );
    return result.rows.map(this.mapRow);
  }

  async delete(uri: string): Promise<boolean> {
    const result = await this.pool.query(
      "DELETE FROM records WHERE uri = $1",
      [uri]
    );
    return (result.rowCount ?? 0) > 0;
  }

  async deleteExpired(): Promise<{ uri: string; blob_ref: string | null }[]> {
    const result = await this.pool.query<{ uri: string; blob_ref: string | null }>(
      "DELETE FROM records WHERE expires_at IS NOT NULL AND expires_at <= now() RETURNING uri, blob_ref"
    );
    return result.rows;
  }

  /** Test helper — not part of the interface */
  async deleteAll(): Promise<void> {
    await this.pool.query("DELETE FROM records");
  }

  async ping(): Promise<void> {
    await this.pool.query("SELECT 1");
  }

  async close(): Promise<void> {
    await this.pool.end();
  }

  private mapRow = (row: any): DbRow => {
    return {
      uri: row.uri,
      user_id: row.user_id,
      namespace: row.namespace,
      content: row.content ?? null,
      metadata: JSON.stringify(row.metadata),
      blob_ref: row.blob_ref,
      created_at: row.created_at instanceof Date ? row.created_at.toISOString() : row.created_at,
      updated_at: row.updated_at instanceof Date ? row.updated_at.toISOString() : row.updated_at,
      expires_at: row.expires_at
        ? (row.expires_at instanceof Date ? row.expires_at.toISOString() : row.expires_at)
        : null,
    };
  };
}
