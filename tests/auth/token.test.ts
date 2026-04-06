// tests/auth/token.test.ts
import { describe, it, expect } from "vitest";
import { TokenAuthProvider } from "../../src/auth/token.js";

describe("TokenAuthProvider", () => {
  const tokens = new Map([["tok-123", "johannes"]]);
  const provider = new TokenAuthProvider(tokens);

  it("authenticates valid token", async () => {
    const req = { headers: { authorization: "Bearer tok-123" } } as any;
    const ctx = await provider.authenticate(req);
    expect(ctx.userId).toBe("johannes");
  });

  it("rejects missing authorization header", async () => {
    const req = { headers: {} } as any;
    await expect(provider.authenticate(req)).rejects.toThrow("Missing");
  });

  it("rejects invalid token", async () => {
    const req = { headers: { authorization: "Bearer bad-token" } } as any;
    await expect(provider.authenticate(req)).rejects.toThrow("Invalid");
  });
});
