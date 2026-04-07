// src/blob/local.ts
import type { BlobStore } from "./interface.js";
import { Readable } from "stream";
import fs from "fs";
import fsp from "fs/promises";
import path from "path";

export class LocalBlobStore implements BlobStore {
  constructor(private baseDir: string) {}

  private fullPath(blobPath: string): string {
    const full = path.resolve(this.baseDir, blobPath);
    const base = path.resolve(this.baseDir);
    if (!full.startsWith(base + path.sep) && full !== base) {
      throw new Error("Path traversal detected");
    }
    return full;
  }

  async put(blobPath: string, stream: Readable): Promise<string> {
    const full = this.fullPath(blobPath);
    await fsp.mkdir(path.dirname(full), { recursive: true });

    return new Promise((resolve, reject) => {
      const ws = fs.createWriteStream(full);
      stream.pipe(ws);
      ws.on("finish", () => resolve(blobPath));
      ws.on("error", reject);
    });
  }

  async get(blobPath: string): Promise<Readable> {
    const full = this.fullPath(blobPath);
    if (!fs.existsSync(full)) {
      throw new Error(`Blob not found: ${blobPath}`);
    }
    return fs.createReadStream(full);
  }

  async delete(blobPath: string): Promise<void> {
    const full = this.fullPath(blobPath);
    try {
      await fsp.unlink(full);
    } catch (err: any) {
      if (err.code !== "ENOENT") throw err;
    }
  }

  async exists(blobPath: string): Promise<boolean> {
    try {
      await fsp.access(this.fullPath(blobPath));
      return true;
    } catch {
      return false;
    }
  }
}
