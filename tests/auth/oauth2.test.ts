// tests/auth/oauth2.test.ts
import { describe, it, expect } from "vitest";
import { OAuth2AuthProvider } from "../../src/auth/oauth2.js";

describe("OAuth2AuthProvider", () => {
  it("rejects requests without authorization header", async () => {
    const provider = new OAuth2AuthProvider(
      "https://auth.example.com",
      "mcp-store"
    );
    const req = { headers: {} } as any;
    await expect(provider.authenticate(req)).rejects.toThrow("Missing");
  });

  it("rejects requests with non-Bearer authorization", async () => {
    const provider = new OAuth2AuthProvider(
      "https://auth.example.com",
      "mcp-store"
    );
    const req = { headers: { authorization: "Basic abc123" } } as any;
    await expect(provider.authenticate(req)).rejects.toThrow("Missing");
  });
});
