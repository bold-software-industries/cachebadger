import type { DbRow } from "../types.js";

export interface RecordRepository {
  initialize(): Promise<void>;
  put(row: DbRow): Promise<void>;
  get(uri: string): Promise<DbRow | null>;
  list(uriPrefix: string, since?: string): Promise<DbRow[]>;
  delete(uri: string): Promise<boolean>;
  /** Returns {uri, blob_ref} for every record deleted due to TTL expiry. */
  deleteExpired(): Promise<{ uri: string; blob_ref: string | null }[]>;
  /** Cheap liveness check. Throws if the backend is unreachable. */
  ping(): Promise<void>;
  close(): Promise<void>;
}
