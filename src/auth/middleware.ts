// src/auth/middleware.ts
import type { Request, Response, NextFunction } from "express";
import type { AuthProvider, AuthContext } from "./interface.js";

declare global {
  namespace Express {
    interface Request {
      auth?: AuthContext;
    }
  }
}

export function authMiddleware(provider: AuthProvider) {
  return async (req: Request, res: Response, next: NextFunction) => {
    try {
      req.auth = await provider.authenticate(req);
      next();
    } catch (err: any) {
      res.status(401).json({ error: err.message });
    }
  };
}
