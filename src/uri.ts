// src/uri.ts
import type { ParsedUri } from "./types.js";

const SCHEME = "mstore://";

export function parseUri(uri: string): ParsedUri {
  if (!uri.startsWith(SCHEME)) {
    throw new Error(`Invalid mstore URI: ${uri}`);
  }

  const path = uri.slice(SCHEME.length);
  const segments = path.split("/").filter((s) => s.length > 0);

  if (segments.length < 2) {
    throw new Error(
      `URI must have at least user and namespace: ${uri}`
    );
  }

  if (segments.some((s) => s === "." || s === "..")) {
    throw new Error(`URI contains invalid path segments: ${uri}`);
  }

  const [user, namespace, ...pathSegments] = segments;

  return {
    user,
    namespace,
    pathSegments,
    fullPath: segments.join("/"),
  };
}

export function buildUri(
  user: string,
  namespace: string,
  pathSegments: string[]
): string {
  const parts = [user, namespace, ...pathSegments];
  return `${SCHEME}${parts.join("/")}`;
}

export function isValidUri(uri: string): boolean {
  try {
    parseUri(uri);
    return true;
  } catch {
    return false;
  }
}

export function matchesPattern(uri: string, pattern: string): boolean {
  const parsed = parseUri(uri);
  const uriPath = parsed.fullPath;

  if (pattern.endsWith("/*")) {
    const prefix = pattern.slice(0, -2);
    return uriPath.startsWith(prefix + "/") || uriPath === prefix;
  }

  return uriPath === pattern;
}
