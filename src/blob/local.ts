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

  async put(blobPath: string, stream: Readable, maxBytes?: number): Promise<string> {
    const full = this.fullPath(blobPath);
    await fsp.mkdir(path.dirname(full), { recursive: true });

    return new Promise((resolve, reject) => {
      let bytesReceived = 0;
      let limitExceeded = false;
      const ws = fs.createWriteStream(full);

      stream.on("data", (chunk: Buffer) => {
        bytesReceived += chunk.length;
        if (maxBytes !== undefined && bytesReceived > maxBytes && !limitExceeded) {
          limitExceeded = true;
          stream.destroy();
          ws.destroy();
          fsp.unlink(full).catch(() => {});
          reject(new Error(`Blob upload exceeds maximum blob size of ${maxBytes} bytes`));
        }
      });

      stream.pipe(ws);
      ws.on("finish", () => {
        if (!limitExceeded) resolve(blobPath);
      });
      ws.on("error", (err) => {
        if (!limitExceeded) reject(err);
      });
      stream.on("error", (err) => {
        if (!limitExceeded) reject(err);
      });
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
