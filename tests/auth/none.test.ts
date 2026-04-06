// tests/auth/none.test.ts
import { describe, it, expect } from "vitest";
import { NoneAuthProvider } from "../../src/auth/none.js";

describe("NoneAuthProvider", () => {
  it("returns user 'default' for any request", async () => {
    const provider = new NoneAuthProvider();
    const ctx = await provider.authenticate({} as any);
    expect(ctx.userId).toBe("default");
  });
});
