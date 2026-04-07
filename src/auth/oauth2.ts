// src/auth/oauth2.ts
import type { AuthProvider, AuthContext } from "./interface.js";
import type { Request } from "express";
import * as jose from "jose";

export class OAuth2AuthProvider implements AuthProvider {
  private jwks: ReturnType<typeof jose.createRemoteJWKSet> | null = null;
  private issuer: string;
  private audience: string;

  constructor(issuer: string, audience: string) {
    this.issuer = issuer;
    this.audience = audience;
    this.jwks = jose.createRemoteJWKSet(
      new URL(`${issuer}/.well-known/jwks.json`)
    );
  }

  async authenticate(req: Request): Promise<AuthContext> {
    const header = req.headers.authorization;
    if (!header || !header.startsWith("Bearer ")) {
      throw new Error("Missing or malformed Authorization header");
    }

    const token = header.slice(7);

    try {
      const { payload } = await jose.jwtVerify(token, this.jwks!, {
        issuer: this.issuer,
        audience: this.audience,
      });

      const userId = (payload.sub || payload.email || payload.preferred_username) as string;
      if (!userId) {
        throw new Error("Token missing user identifier (sub, email, or preferred_username)");
      }

      return { userId };
    } catch (err: any) {
      throw new Error(`JWT verification failed: ${err.message}`);
    }
  }
}
