const BASE = "/records";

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
  const url = pathPrefix ? `${BASE}/${pathPrefix}?prefix=true` : `${BASE}?prefix=true`;
  const res = await fetch(url);
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function getRecord(path: string): Promise<StoreRecord> {
  const res = await fetch(`${BASE}/${path}`);
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function putRecord(
  path: string,
  content: unknown,
  metadata: { type: string; content_summary: string; ttl?: number | null }
): Promise<StoreRecord> {
  const res = await fetch(`${BASE}/${path}`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ content, metadata }),
  });
  if (!res.ok) throw new Error(await res.text());
  return res.json();
}

export async function deleteRecord(path: string): Promise<void> {
  const res = await fetch(`${BASE}/${path}`, { method: "DELETE" });
  if (!res.ok) throw new Error(await res.text());
}

export function subscribeToChanges(
  pattern: string,
  onEvent: (event: { action: string; uri: string; updated_at: string }) => void
): () => void {
  const es = new EventSource(`/subscribe?path=${encodeURIComponent(pattern)}`);
  es.onmessage = (e) => {
    onEvent(JSON.parse(e.data));
  };
  return () => es.close();
}

export async function getSubscriptions(): Promise<{
  count: number;
  patterns: string[];
}> {
  const res = await fetch("/subscriptions");
  return res.json();
}
