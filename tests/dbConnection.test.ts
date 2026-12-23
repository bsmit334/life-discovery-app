import { EventEmitter } from "node:events";
import { afterEach, describe, expect, it, vi } from "vitest";

// The online driver, with a stand-in for the connection pool: the database hangs up in the middle of a save.
const h = vi.hoisted(() => ({ client: null as any, released: [] as unknown[], fail: new Set<string>() }));
vi.mock("pg", async () => {
  const { EventEmitter: E } = await import("node:events");
  class Pool extends E {
    async query() { return { rows: [{ ok: 1 }] }; }
    async connect() { return h.client; }
    async end() {}
  }
  return { default: { Pool } };
});

describe("the online database connection", () => {
  afterEach(() => { vi.unstubAllEnvs(); h.released = []; h.fail.clear(); });
  const start = async () => {
    vi.stubEnv("DATABASE_URL", "postgres://localhost/x");
    vi.stubEnv("VERCEL_DEPLOYMENT_ID", "t");
    h.client = Object.assign(new EventEmitter(), {
      query: async (s: string) => { if (h.fail.has(s)) throw new Error(`${s} failed`); return { rows: [] }; },
      release: (e: unknown) => h.released.push(e),
    });
    const { db, resetConnection } = await import("@/lib/db");
    await resetConnection();
    return db();
  };
  it("survives the database hanging up between two steps, and doesn't reuse that connection", async () => {
    const d = await start();
    h.fail.add("two").add("rollback");
    await expect(d.transaction(async (tx) => { await tx.query("one"); h.client.emit("error", new Error("hung up")); await tx.query("two"); })).rejects.toThrow("two failed");
    expect((h.released[0] as Error).message).toBe("hung up");
    expect(h.client.listenerCount("error")).toBe(0);
  });
  it("keeps a good connection after an ordinary error", async () => {
    const d = await start();
    await expect(d.transaction(async () => { throw new Error("no"); })).rejects.toThrow("no");
    await d.transaction(async (tx) => tx.query("one"));
    expect(h.released).toEqual([undefined, undefined]);
  });
});
