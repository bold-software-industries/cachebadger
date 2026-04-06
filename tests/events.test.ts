// tests/events.test.ts
import { describe, it, expect, vi } from "vitest";
import { StoreEventEmitter } from "../src/events.js";
import type { ChangeEvent } from "../src/types.js";

describe("StoreEventEmitter", () => {
  it("notifies subscribers matching a pattern", () => {
    const emitter = new StoreEventEmitter();
    const handler = vi.fn();
    emitter.subscribe("johannes/sensors/*", handler);

    const event: ChangeEvent = {
      action: "put",
      uri: "mstore://johannes/sensors/temp/daily",
      updated_at: "2026-04-06T10:00:00Z",
    };
    emitter.emit(event);

    expect(handler).toHaveBeenCalledWith(event);
  });

  it("does not notify non-matching subscribers", () => {
    const emitter = new StoreEventEmitter();
    const handler = vi.fn();
    emitter.subscribe("johannes/billing/*", handler);

    emitter.emit({
      action: "put",
      uri: "mstore://johannes/sensors/temp",
      updated_at: "2026-04-06T10:00:00Z",
    });

    expect(handler).not.toHaveBeenCalled();
  });

  it("unsubscribes correctly", () => {
    const emitter = new StoreEventEmitter();
    const handler = vi.fn();
    const unsub = emitter.subscribe("johannes/sensors/*", handler);
    unsub();

    emitter.emit({
      action: "put",
      uri: "mstore://johannes/sensors/temp",
      updated_at: "2026-04-06T10:00:00Z",
    });

    expect(handler).not.toHaveBeenCalled();
  });

  it("returns the number of active subscriptions", () => {
    const emitter = new StoreEventEmitter();
    expect(emitter.subscriptionCount()).toBe(0);

    const unsub1 = emitter.subscribe("a/*", vi.fn());
    const unsub2 = emitter.subscribe("b/*", vi.fn());
    expect(emitter.subscriptionCount()).toBe(2);

    unsub1();
    expect(emitter.subscriptionCount()).toBe(1);
  });

  it("lists active subscriptions", () => {
    const emitter = new StoreEventEmitter();
    emitter.subscribe("johannes/sensors/*", vi.fn());
    emitter.subscribe("shared/config/*", vi.fn());

    const subs = emitter.listSubscriptions();
    expect(subs).toEqual(
      expect.arrayContaining(["johannes/sensors/*", "shared/config/*"])
    );
  });
});
