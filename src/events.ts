// src/events.ts
import { matchesPattern } from "./uri.js";
import type { ChangeEvent } from "./types.js";

type ChangeHandler = (event: ChangeEvent) => void;

interface Subscription {
  pattern: string;
  handler: ChangeHandler;
}

export class StoreEventEmitter {
  private subscriptions: Subscription[] = [];

  subscribe(pattern: string, handler: ChangeHandler): () => void {
    const sub: Subscription = { pattern, handler };
    this.subscriptions.push(sub);

    return () => {
      const idx = this.subscriptions.indexOf(sub);
      if (idx !== -1) this.subscriptions.splice(idx, 1);
    };
  }

  emit(event: ChangeEvent): void {
    for (const sub of this.subscriptions) {
      if (matchesPattern(event.uri, sub.pattern)) {
        sub.handler(event);
      }
    }
  }

  subscriptionCount(): number {
    return this.subscriptions.length;
  }

  listSubscriptions(): string[] {
    return this.subscriptions.map((s) => s.pattern);
  }
}
