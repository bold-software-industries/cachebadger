// src/auth/none.ts
import type { AuthProvider, AuthContext } from "./interface.js";
import type { Request } from "express";

export class NoneAuthProvider implements AuthProvider {
  async authenticate(_req: Request): Promise<AuthContext> {
    return { userId: "default" };
  }
}
