// Database access. One SQL code path, two drivers:
//  - DATABASE_URL set (e.g. Supabase in production): node-postgres connection pool.
//  - No DATABASE_URL (local laptop, tests): PGlite, real Postgres compiled to WASM,
//    stored in ./data/pg (or in memory when DATA_DIR=memory). Nothing to install.
import crypto from "node:crypto";
import path from "node:path";
import { SCHEMA_SQL } from "./schema";

export type Row = Record<string, any>;
export interface Tx {
  query<T extends Row = Row>(sql: string, params?: unknown[]): Promise<T[]>;
}
export interface Database extends Tx {
  transaction<T>(fn: (tx: Tx) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

// Listings are read on nearly every page and rarely change, so pages keep them in memory (lib/services.ts).
// Any write to the listings, a hidden photo or a switch bumps this number, which throws the kept copy away.
let listings = 0;
export const listingsVersion = () => listings;
const CHANGES_LISTINGS = /\b(?:insert\s+into|update|delete\s+from)\s+(?:activities|app_flags)\b|\bupdate\s+site_photos\b/i;
const noteWrite = (sql: string) => { if (CHANGES_LISTINGS.test(sql)) listings++; };

async function connectPg(url: string): Promise<Database> {
  const { Pool } = (await import("pg")).default;
  const pool = new Pool({ connectionString: url, max: 10, ssl: /localhost|127\.0\.0\.1/.test(url) ? undefined : { rejectUnauthorized: false } });
  // The database closes idle connections now and then. Without this listener that would crash the server mid-visit.
  pool.on("error", (e) => console.warn("idle database connection closed:", e.message));
  return {
    async query(sql, params = []) {
      const { rows } = await pool.query(sql, params as any[]);
      noteWrite(sql);
      return rows;
    },
    async transaction(fn) {
      const client = await pool.connect();
      // While a connection is in use the pool stops listening for errors on it. If the database drops it
      // between two steps of a save, an unheard error would take the whole server process down with it.
      let lost: Error | undefined;
      const onLost = (e: Error) => { lost = e; console.warn("database connection lost during a save:", e.message); };
      client.on("error", onLost);
      try {
        await client.query("begin");
        const ran: string[] = [];
        const out = await fn({ query: async (s, p = []) => { ran.push(s); return (await client.query(s, p as any[])).rows; } });
        await client.query("commit");
        ran.forEach(noteWrite); // only once the change is really in
        return out;
      } catch (e) {
        // The first error is the useful one. A connection that can't roll back is thrown away, not reused.
        await client.query("rollback").catch((x: Error) => { lost ??= x; });
        throw e;
      } finally {
        client.removeListener("error", onLost);
        client.release(lost);
      }
    },
    close: () => pool.end(),
  };
}

async function connectPglite(dir: string): Promise<Database> {
  const { PGlite } = await import("@electric-sql/pglite");
  const pg = dir === "memory" ? new PGlite() : new PGlite(dir);
  const wrap = (q: { query: (s: string, p?: any[]) => Promise<{ rows: unknown[] }> }) => async (s: string, p: unknown[] = []) => {
    const { rows } = await q.query(s, p as any[]);
    noteWrite(s);
    return rows as any[];
  };
  return {
    query: wrap(pg),
    transaction: async (fn) => {
      const out = await pg.transaction((tx) => fn({ query: wrap(tx) }));
      listings++; // the writes above were noted before the commit; a page may have read in between
      return out;
    },
    close: () => pg.close(),
  };
}

/**
 * Online, a server starts fresh many times a day, and checking every seed list each time made that visitor
 * wait. Built-in listings only change when a new version goes live, so each version checks once and leaves a mark.
 */
async function seedOncePerVersion(db: Database) {
  const version = process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_GIT_COMMIT_SHA;
  if (!version) { await seedDatabase(db); return; }
  const key = `seeded:${version}`;
  if ((await db.query("select 1 from app_flags where key = $1", [key]).catch(() => [])).length) return;
  if (!(await seedDatabase(db))) return; // something didn't load: the next start tries again
  await db.query("insert into app_flags (key, enabled) values ($1, true) on conflict (key) do nothing", [key])
    .then(() => db.query("delete from app_flags where key like 'seeded:%' and key <> $1 and updated_at < now() - interval '1 day'", [key]))
    .catch((e) => console.warn("seed mark not saved:", (e as Error).message));
}

// Loaded when it's needed, not with this file: the starter content uses most of lib/, and all of lib/ uses this
// file. Importing it at the top made one big circle, and which page a server opened first decided whether it broke.
const seedDatabase = async (db: Database) => (await import("./seed")).seedDatabase(db);

const g = globalThis as unknown as { __ldpDb?: Promise<Database> };

async function open(): Promise<Database> {
  const url = process.env.DATABASE_URL;
  if (!url && process.env.VERCEL) throw new Error("DATABASE_URL is not set. Add it in the Vercel project settings (see DEPLOY.md).");
  const db = url ? await connectPg(url) : await connectPglite(process.env.DATA_DIR === "memory" ? "memory" : path.resolve(/* turbopackIgnore: true */ process.env.DATA_DIR || path.join(/* turbopackIgnore: true */ process.cwd(), "data", "pg")));
  // Locally the app creates its own tables. Online, the schema is applied once by the
  // database owner (supabase/setup.sql) and the app connects as a limited role.
  if (!url) for (const stmt of SCHEMA_SQL.split(";").map((s) => s.trim()).filter(Boolean)) await db.query(stmt);
  if (url) await seedOncePerVersion(db);
  else await seedDatabase(db);
  return db;
}

export function db(): Promise<Database> {
  g.__ldpDb ??= open().catch((e) => {
    g.__ldpDb = undefined;
    throw e;
  });
  return g.__ldpDb;
}

/** Tests: throw away the current connection so the next db() call starts fresh. */
export async function resetConnection() {
  const cur = g.__ldpDb;
  g.__ldpDb = undefined;
  listings++;
  if (cur) await (await cur).close().catch(() => {});
}

export function newId(prefix: string): string {
  return `${prefix}_${crypto.randomBytes(8).toString("hex")}`;
}

export function now(): string {
  return new Date().toISOString();
}
