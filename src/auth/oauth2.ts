// src/auth/oauth2.ts
import type { AuthProvider, AuthContext } from "./interface.js";
import type { Request } from "express";

export class OAuth2AuthProvider implements AuthProvider {
  constructor(_issuer: string, _audience: string) {
    throw new Error("OAuth2AuthProvider not yet implemented");
  }
  async authenticate(_req: Request): Promise<AuthContext> {
    throw new Error("Not implemented");
  }
}
