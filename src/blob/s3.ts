// src/blob/s3.ts
import type { BlobStore } from "./interface.js";
import type { Readable } from "stream";

export class S3BlobStore implements BlobStore {
  constructor(
    _endpoint: string,
    _bucket: string,
    _accessKey?: string,
    _secretKey?: string,
  ) {
    throw new Error("S3BlobStore not yet implemented");
  }
  async put(_path: string, _stream: Readable): Promise<string> { throw new Error("Not implemented"); }
  async get(_path: string): Promise<Readable> { throw new Error("Not implemented"); }
  async delete(_path: string): Promise<void> { throw new Error("Not implemented"); }
  async exists(_path: string): Promise<boolean> { throw new Error("Not implemented"); }
}
