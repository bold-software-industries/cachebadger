import type { DbRow } from "../types.js";

export interface RecordRepository {
  initialize(): Promise<void>;
  put(row: DbRow): Promise<void>;
  get(uri: string): Promise<DbRow | null>;
  list(uriPrefix: string, since?: string): Promise<DbRow[]>;
  delete(uri: string): Promise<boolean>;
  deleteExpired(): Promise<string[]>; // returns URIs of deleted records (for blob cleanup)
  close(): Promise<void>;
}
