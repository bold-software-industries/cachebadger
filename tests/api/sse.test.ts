// tests/api/sse.test.ts
import { describe, it, expect, beforeEach, afterEach } from "vitest";
import request from "supertest";
import express from "express";
import { createSseRouter } from "../../src/api/sse.js";
import { StoreEventEmitter } from "../../src/events.js";
import http from "http";

describe("SSE /subscribe", () => {
  let app: express.Express;
  let events: StoreEventEmitter;
  let server: http.Server;

  beforeEach(() => {
    events = new StoreEventEmitter();
    app = express();
    app.use((req, _res, next) => {
      req.auth = { userId: "default" };
      next();
    });
    app.use(createSseRouter(events));
  });

  afterEach(() => {
    if (server) server.close();
  });

  it("sends a connected event immediately on subscribe", async () => {
    return new Promise<void>((resolve, reject) => {
      server = app.listen(0, () => {
        const port = (server.address() as any).port;

        const req = http.get(
          `http://localhost:${port}/subscribe?path=default/ns/*`,
          (res) => {
            let data = "";
            res.on("data", (chunk) => {
              data += chunk.toString();
              if (data.includes('"connected"')) {
                req.destroy();
                const event = JSON.parse(data.match(/data: ({.*?"connected".*?})/)?.[1] || "{}");
                expect(event.action).toBe("connected");
                expect(event.uri).toBe("default/ns/*");
                expect(event.updated_at).toBeDefined();
                resolve();
              }
            });
          }
        );

        req.on("error", (err) => {
          // Ignore ECONNRESET from req.destroy()
          if ((err as any).code !== "ECONNRESET") reject(err);
        });
      });
    });
  });

  it("streams change events matching the subscribed path", async () => {
    return new Promise<void>((resolve, reject) => {
      server = app.listen(0, () => {
        const port = (server.address() as any).port;

        const req = http.get(
          `http://localhost:${port}/subscribe?path=default/ns/*`,
          (res) => {
            let data = "";
            res.on("data", (chunk) => {
              data += chunk.toString();
              if (data.includes('"put"')) {
                req.destroy();
                expect(data).toContain("mstore://default/ns/test");
                resolve();
              }
            });

            // Emit after a small delay to let the subscription register
            setTimeout(() => {
              events.emit({
                action: "put",
                uri: "mstore://default/ns/test",
                updated_at: "2026-04-06T10:00:00Z",
              });
            }, 50);
          }
        );

        req.on("error", (err) => {
          // Ignore ECONNRESET from req.destroy()
          if ((err as any).code !== "ECONNRESET") reject(err);
        });
      });
    });
  });

  it("returns subscription count", async () => {
    const res = await request(app).get("/subscriptions").expect(200);
    expect(res.body.count).toBe(0);
    expect(res.body.patterns).toEqual([]);
  });
});
