const BASE = "/records";
const TOKEN_KEY = "cachebadger.token";

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors (private mode, disabled)
  }
}

function authHeaders(init?: HeadersInit): HeadersInit {
  const token = getToken();
  const base = new Headers(init);
  if (token) base.set("Authorization", `Bearer ${token}`);
  return base;
}

// Encode each `/`-separated segment individually so special characters don't
// break the URL but `/` stays as a real path separator.
function encodePath(path: string): string {
  return path
    .split("/")
    .map((seg) => encodeURIComponent(seg))
    .join("/");
}

export interface StoreRecord {
  uri: string;
  content: Record<string, unknown> | null;
  metadata: {
    type: string;
    created_at: string;
    updated_at: string;
    ttl: number | null;
    blob_ref: string | null;
    content_summary: string;
    [key: string]: unknown;
  };
}

export async function listRecords(pathPrefix: string): Promise<StoreRecord[]> {
  const url = pathPrefix ? `${BASE}/${encodePath(pathPrefix)}?prefix=true` : BASE;
  const res = await fetch(url, { headers: authHeaders() });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function getRecord(path: string): Promise<StoreRecord> {
  const res = await fetch(`${BASE}/${encodePath(path)}`, { headers: authHeaders() });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function putRecord(
  path: string,
  content: unknown,
  metadata: { type: string; content_summary: string; ttl?: number | null }
): Promise<StoreRecord> {
  const res = await fetch(`${BASE}/${encodePath(path)}`, {
    method: "PUT",
    headers: authHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ content, metadata }),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function deleteRecord(path: string): Promise<void> {
  const res = await fetch(`${BASE}/${encodePath(path)}`, {
    method: "DELETE",
    headers: authHeaders(),
  });
  if (!res.ok) throw new Error(await res.text());
}

export function subscribeToChanges(
  pattern: string,
  onEvent: (event: { action: string; uri: string; updated_at: string }) => void
): () => void {
  // EventSource can't set headers, so pass the token as `access_token` query
  // param (mirrors OAuth2 bearer-via-URI convention). Server-side token/oauth2
  // providers accept either header or this param.
  const params = new URLSearchParams({ path: pattern });
  const token = getToken();
  if (token) params.set("access_token", token);
  const es = new EventSource(`/subscribe?${params.toString()}`);
  es.onmessage = (e) => {
    onEvent(JSON.parse(e.data));
  };
  return () => es.close();
}

export async function getSubscriptions(): Promise<{
  count: number;
  patterns: string[];
}> {
  const res = await fetch("/subscriptions", { headers: authHeaders() });
  return res.json();
}
