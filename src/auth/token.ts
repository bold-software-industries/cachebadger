// src/auth/token.ts
import type { AuthProvider, AuthContext } from "./interface.js";
import type { Request } from "express";

export class TokenAuthProvider implements AuthProvider {
  constructor(private tokens: Map<string, string>) {}

  async authenticate(req: Request): Promise<AuthContext> {
    const header = req.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) {
      throw new Error("Missing or malformed Authorization header");
    }

    const token = header.slice(7);
    const userId = this.tokens.get(token);
    if (!userId) {
      throw new Error("Invalid token");
    }

    return { userId };
  }
}
