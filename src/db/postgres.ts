// src/db/postgres.ts
import type { RecordRepository } from "./interface.js";
import type { DbRow } from "../types.js";

export class PostgresRepository implements RecordRepository {
  constructor(_connectionString: string) {
    throw new Error("PostgresRepository not yet implemented");
  }
  async initialize(): Promise<void> { throw new Error("Not implemented"); }
  async put(_row: DbRow): Promise<void> { throw new Error("Not implemented"); }
  async get(_uri: string): Promise<DbRow | null> { throw new Error("Not implemented"); }
  async list(_prefix: string, _since?: string): Promise<DbRow[]> { throw new Error("Not implemented"); }
  async delete(_uri: string): Promise<boolean> { throw new Error("Not implemented"); }
  async deleteExpired(): Promise<string[]> { throw new Error("Not implemented"); }
  async close(): Promise<void> { throw new Error("Not implemented"); }
}
