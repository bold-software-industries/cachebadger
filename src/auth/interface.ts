// src/auth/interface.ts
import type { Request } from "express";

export interface AuthContext {
  userId: string;
}

export interface AuthProvider {
  authenticate(req: Request): Promise<AuthContext>;
}

export function canAccess(authContext: AuthContext, uri: string): boolean {
  const match = uri.match(/^mstore:\/\/([^/]+)\//);
  if (!match) return false;
  const uriUser = match[1];
  return uriUser === "shared" || uriUser === authContext.userId;
}
