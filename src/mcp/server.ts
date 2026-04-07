// src/mcp/server.ts
import type { Store } from "../store.js";
import type { StoreRecord } from "../types.js";

interface PutArgs {
  uri: string;
  content: Record<string, unknown> | null;
  type: string;
  content_summary: string;
  ttl?: number | null;
}

interface GetArgs {
  uri: string;
}

interface ListArgs {
  path_prefix: string;
  since?: string;
}

interface DeleteArgs {
  uri: string;
}

export function createMcpTools(store: Store) {
  return {
    async store_put(args: PutArgs): Promise<StoreRecord> {
      return store.put({
        uri: args.uri,
        content: args.content,
        metadata: {
          type: args.type,
          content_summary: args.content_summary,
          ttl: args.ttl ?? undefined,
        },
      });
    },

    async store_get(args: GetArgs): Promise<StoreRecord | null> {
      return store.get(args.uri);
    },

    async store_list(args: ListArgs): Promise<StoreRecord[]> {
      return store.list(args.path_prefix, args.since);
    },

    async store_delete(args: DeleteArgs): Promise<boolean> {
      return store.delete(args.uri);
    },
  };
}

export { createMcpTools as createTools };
