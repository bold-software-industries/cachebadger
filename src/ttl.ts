// src/ttl.ts
import type { Store } from "./store.js";

export class TtlCleaner {
  private interval: ReturnType<typeof setInterval> | null = null;

  constructor(
    private store: Store,
    private intervalSeconds: number
  ) {}

  start(): void {
    if (this.interval) return;
    this.interval = setInterval(() => this.tick(), this.intervalSeconds * 1000);
  }

  stop(): void {
    if (this.interval) {
      clearInterval(this.interval);
      this.interval = null;
    }
  }

  isRunning(): boolean {
    return this.interval !== null;
  }

  async tick(): Promise<number> {
    return this.store.cleanupExpired();
  }
}
