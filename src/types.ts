// src/types.ts

export interface StoreRecord {
  uri: string;
  content: Record<string, unknown> | null;
  metadata: RecordMetadata;
}

export interface RecordMetadata {
  type: string;
  created_at: string;
  updated_at: string;
  ttl: number | null;
  blob_ref: string | null;
  content_summary: string;
  [key: string]: unknown;
}

export interface ParsedUri {
  user: string;
  namespace: string;
  pathSegments: string[];
  fullPath: string; // everything after mstore://
}

export interface ChangeEvent {
  action: "put" | "delete";
  uri: string;
  updated_at: string;
}

export interface DbRow {
  uri: string;
  user_id: string;
  namespace: string;
  content: string | null;
  metadata: string;
  blob_ref: string | null;
  created_at: string;
  updated_at: string;
  expires_at: string | null;
}
