// src/auth/token.ts
import type { AuthProvider, AuthContext } from "./interface.js";
import type { Request } from "express";

export class TokenAuthProvider implements AuthProvider {
  constructor(private tokens: Map<string, string>) {}

  async authenticate(req: Request): Promise<AuthContext> {
    const token = extractBearer(req);
    if (!token) {
      throw new Error("Missing or malformed Authorization header");
    }
    const userId = this.tokens.get(token);
    if (!userId) {
      throw new Error("Invalid token");
    }

    return { userId };
  }
}

// Accept either `Authorization: Bearer <t>` or `?access_token=<t>`. The query
// form is needed for EventSource (no custom headers) and follows RFC 6750 §2.3.
export function extractBearer(req: Request): string | null {
  const header = req.headers.authorization;
  if (header && header.startsWith("Bearer ")) return header.slice(7);
  const q = req.query?.access_token;
  if (typeof q === "string" && q.length > 0) return q;
  return null;
}
