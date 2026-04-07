// src/mcp/server.ts
import readline from "readline";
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

export async function startMcpServer(store: Store): Promise<void> {
  const tools = createMcpTools(store);

  const rl = readline.createInterface({ input: process.stdin, terminal: false });

  rl.on("line", async (line) => {
    let req: any;
    try { req = JSON.parse(line); } catch { return; }

    const { id, method, params } = req;
    let result: unknown;
    let error: unknown;

    try {
      if (method === "store_put") result = await tools.store_put(params);
      else if (method === "store_get") result = await tools.store_get(params);
      else if (method === "store_list") result = await tools.store_list(params);
      else if (method === "store_delete") result = await tools.store_delete(params);
      else error = { code: -32601, message: "Method not found" };
    } catch (e: any) {
      error = { code: -32000, message: e.message };
    }

    const response = error
      ? { jsonrpc: "2.0", id, error }
      : { jsonrpc: "2.0", id, result };
    process.stdout.write(JSON.stringify(response) + "\n");
  });

  await new Promise<void>((resolve) => rl.on("close", resolve));
}
