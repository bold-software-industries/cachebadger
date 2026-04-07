// src/blob/interface.ts
import type { Readable } from "stream";

export interface BlobStore {
  put(path: string, stream: Readable, maxBytes?: number): Promise<string>; // returns blob_ref
  get(path: string): Promise<Readable>;
  delete(path: string): Promise<void>;
  exists(path: string): Promise<boolean>;
}
