// Highlights: named circles on a profile that keep stories and posts for good.
// Posts are looked up each time, so one that's deleted, archived or taken down drops out by itself.
// Stories keep their file after the 24 hours. A story shared with friends only stays friends only.
import { db, newId, now, type Tx } from "./db";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { mutualSql } from "./going";
import { onListSql } from "./storyAccess";
import type { Look, Sticker } from "./storyStickers";
import { screenProfileText } from "./moderationServer";
import { slidesOf } from "./postMedia";
import { MAX_HIGHLIGHTS, MAX_HIGHLIGHT_ITEMS, MAX_HIGHLIGHT_TITLE } from "./profileStyle";
import { toPost } from "./repo";
import { kindOfPath, objectExists, ownsPath, publicUrl, removeObject } from "./storage";

export interface HighlightItem {
  /** "post:<id>" or "story:<id>" */ key: string;
  kind: "image" | "video";
  url: string;
  caption: string;
  at: string;
  postId?: string;
  friendsOnly?: boolean;
  closeOnly?: boolean;
  /** Stories: what was placed on it, and how its video plays. */ stickers?: Sticker[];
  look?: Look;
}
export interface Highlight { id: string; title: string; cover: { url: string; kind: "image" | "video" } | null; /** The chosen cover's key, or "photo" for an uploaded one. */ coverKey?: string; items: HighlightItem[] }

type StoredItem = { t: "post"; id: string } | { t: "story"; id: string; path: string; url: string; kind: "image" | "video"; caption: string; audience: string; at: string; stickers?: Sticker[]; look?: Look };
type StoredCover = { key: string } | { path: string; url: string } | null;
const keyOf = (i: StoredItem) => `${i.t}:${i.id}`;
const list = (v: unknown): StoredItem[] => (Array.isArray(v) ? v : []);
const pathsOf = (r: { items?: unknown; cover?: unknown }): string[] => {
  const cover = r.cover as { path?: string } | null;
  return [...list(r.items).flatMap((i) => (i.t === "story" && i.path ? [i.path] : [])), ...(cover?.path ? [cover.path] : [])];
};

async function guard<T>(fn: () => Promise<T>, fallback?: T): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (!missingTable(e)) throw e;
    if (fallback !== undefined) return fallback;
    throw notSwitchedOn();
  }
}

/** Someone's highlights as this viewer may see them. Empty ones only show to their owner. */
export async function highlightsFor(ownerId: string, viewerId: string): Promise<Highlight[]> {
  return guard(async () => {
    const d = await db();
    const rows = await d.query("select * from highlights where user_id = $1 order by created_at desc limit 100", [ownerId]);
    if (!rows.length) return [];
    const isMe = ownerId === viewerId;
    const ids = [...new Set(rows.flatMap((r) => list(r.items).filter((i) => i.t === "post").map((i) => i.id)))];
    const posts = new Map((ids.length ? await d.query("select * from posts where user_id = $1 and id = any($2::text[]) and not archived and status = 'published'", [ownerId, ids]) : []).map((r) => [r.id as string, toPost(r)]));
    const [{ friend, close, hidden }] = isMe ? [{ friend: true, close: true, hidden: false }]
      : await d.query(`select ${mutualSql("$1", "$2")} as friend, ${onListSql("$2", "$1", "close")} as close, ${onListSql("$2", "$1", "hidden")} as hidden`, [viewerId, ownerId]).catch((e) => {
        if (missingTable(e)) return [{ friend: false, close: false, hidden: false }];
        throw e;
      });
    return rows.map((r): Highlight => {
      const items = list(r.items).flatMap((i): HighlightItem[] => {
        if (i.t === "story") {
          if (hidden || (i.audience === "friends" && !friend) || (i.audience === "close" && !close)) return [];
          return [{ key: keyOf(i), kind: i.kind, url: i.url, caption: i.caption, at: i.at, friendsOnly: i.audience === "friends" || undefined, closeOnly: i.audience === "close" || undefined, stickers: i.stickers, look: i.look }];
        }
        const p = posts.get(i.id);
        if (!p) return [];
        const s = slidesOf(p)[0];
        return [{ key: keyOf(i), kind: s.kind, url: s.url, caption: p.caption.split("\n")[0].slice(0, 200), at: p.createdAt, postId: p.id }];
      });
      const chosen = r.cover as StoredCover;
      const from = items.find((i) => chosen && "key" in chosen && i.key === chosen.key) ?? items[0];
      const cover = chosen && "url" in chosen ? { url: chosen.url, kind: "image" as const } : from ? { url: from.url, kind: from.kind } : null;
      return { id: r.id, title: r.title, cover, coverKey: isMe && chosen ? ("key" in chosen ? chosen.key : "photo") : undefined, items };
    }).filter((h) => isMe || h.items.length > 0);
  }, []);
}

export interface HighlightInput { title?: unknown; items?: unknown; /** Add one more to the end. */ add?: unknown; cover?: unknown }

const cleanTitle = (v: unknown) => {
  const t = typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, MAX_HIGHLIGHT_TITLE) : "";
  if (!t) throw new AppError(400, "Give your highlight a name.");
  return t;
};

/** Turn the picked keys into what we store. Only your own posts and stories count. */
async function resolve(tx: Tx, userId: string, input: unknown, before: StoredItem[]): Promise<StoredItem[]> {
  const keys = [...new Set((Array.isArray(input) ? input : []).filter((k): k is string => typeof k === "string"))];
  if (keys.length > MAX_HIGHLIGHT_ITEMS) throw new AppError(400, `A highlight can hold ${MAX_HIGHLIGHT_ITEMS} posts and stories.`);
  const idsOf = (t: string) => keys.filter((k) => k.startsWith(`${t}:`)).map((k) => k.slice(t.length + 1));
  const kept = new Map(before.map((i) => [keyOf(i), i]));
  const posts = await tx.query("select id from posts where user_id = $1 and id = any($2::text[])", [userId, idsOf("post")]);
  for (const p of posts) kept.set(`post:${p.id}`, { t: "post", id: p.id });
  // Locked, so a story can't be cleaned up between picking it and saving it.
  const stories = await tx.query("select * from stories where user_id = $1 and id = any($2::text[]) and storage_path is not null for update", [userId, idsOf("story")]);
  for (const s of stories) {
    kept.set(`story:${s.id}`, { t: "story", id: s.id, path: s.storage_path, url: s.media_url, kind: s.media_kind, caption: s.caption, audience: s.audience, at: new Date(s.created_at).toISOString(), stickers: s.stickers ?? [], look: s.look ?? {} });
  }
  return keys.flatMap((k) => kept.get(k) ?? []);
}

async function cleanCover(userId: string, input: unknown, items: StoredItem[], before: StoredCover): Promise<StoredCover> {
  if (input === undefined || input === "photo") return before;
  if (typeof input === "string") return items.some((i) => keyOf(i) === input) ? { key: input } : null;
  const path = (input as { path?: unknown } | null)?.path;
  if (path === undefined) return null;
  if (typeof path !== "string" || !ownsPath(userId, path) || kindOfPath(path) !== "image") throw new AppError(400, "Pick a photo for the cover.");
  if (!(await objectExists(path))) throw new AppError(400, "That photo didn't finish uploading. Try again.");
  return { path, url: publicUrl(path) };
}

/** Make a highlight (no id) or change one. */
export async function saveHighlight(userId: string, id: string | null, input: HighlightInput): Promise<{ id: string }> {
  if (input.title !== undefined) {
    const title = cleanTitle(input.title);
    const same = id && (await guard(async () => (await db()).query("select 1 from highlights where id = $1 and user_id = $2 and title = $3", [id, userId, title]))).length;
    if (!same) await screenProfileText(userId, "highlight name", title);
  }
  const dropped: string[] = [];
  const out = await guard(async () => (await db()).transaction(async (tx) => {
    // One change at a time per person, so two taps can't overwrite each other.
    await tx.query("select id from users where id = $1 for update", [userId]);
    const [row] = id ? await tx.query("select * from highlights where id = $1 and user_id = $2", [id, userId]) : [];
    if (id && !row) throw new AppError(404, "Highlight not found.");
    if (!id) {
      const [{ n }] = await tx.query("select count(*)::int as n from highlights where user_id = $1", [userId]);
      if (n >= MAX_HIGHLIGHTS) throw new AppError(400, `You can have up to ${MAX_HIGHLIGHTS} highlights. Remove one first.`);
    }
    const before = list(row?.items);
    const title = input.title === undefined && row ? row.title : cleanTitle(input.title);
    const want = input.items !== undefined ? input.items : input.add !== undefined ? [...before.map(keyOf), input.add] : before.map(keyOf);
    const items = await resolve(tx, userId, want, before);
    if (!items.length) throw new AppError(400, "Pick at least one post or story.");
    const cover = await cleanCover(userId, input.cover, items, (row?.cover ?? null) as StoredCover);
    if (row) {
      await tx.query("update highlights set title = $3, items = $4::jsonb, cover = $5::jsonb, updated_at = $6 where id = $1 and user_id = $2", [id, userId, title, JSON.stringify(items), JSON.stringify(cover), now()]);
      const still = new Set(pathsOf({ items, cover }));
      dropped.push(...pathsOf(row).filter((p) => !still.has(p)));
      return { id: id! };
    }
    const made = newId("hlt");
    await tx.query("insert into highlights (id, user_id, title, items, cover, created_at, updated_at) values ($1,$2,$3,$4::jsonb,$5::jsonb,$6,$6)", [made, userId, title, JSON.stringify(items), JSON.stringify(cover), now()]);
    return { id: made };
  }));
  await removeUnused(userId, dropped);
  return out;
}

/** The owner can remove a highlight; so can a curator. The posts in it stay. */
export async function deleteHighlight(userId: string, id: string) {
  const [row] = await guard(async () => (await db()).query(
    "delete from highlights where id = $1 and (user_id = $2 or exists (select 1 from users where id = $2 and role = 'admin')) returning *", [id, userId]));
  if (!row) throw new AppError(404, "Highlight not found.");
  await removeUnused(row.user_id, pathsOf(row));
}

/** What you can put in a highlight: your stories (the last day and your archive), then your posts. */
export async function highlightChoices(userId: string): Promise<HighlightItem[]> {
  const d = await db();
  const stories = await d.query("select * from stories where user_id = $1 and storage_path is not null order by created_at desc limit 200", [userId]).catch((e) => {
    if (missingTable(e)) return [];
    throw e;
  });
  const posts = await d.query("select * from posts where user_id = $1 and not archived and status = 'published' order by created_at desc limit 200", [userId]);
  return [
    ...stories.map((s): HighlightItem => ({ key: `story:${s.id}`, kind: s.media_kind, url: s.media_url, caption: s.caption, at: new Date(s.created_at).toISOString(), friendsOnly: s.audience === "friends" || undefined, closeOnly: s.audience === "close" || undefined })),
    ...posts.map(toPost).map((p): HighlightItem => {
      const s = slidesOf(p)[0];
      return { key: `post:${p.id}`, kind: s.kind, url: s.url, caption: p.caption.slice(0, 80), at: p.createdAt, postId: p.id };
    }),
  ];
}

// ---------- used by stories ----------

/** Is this file kept in one of their highlights? */
export async function inHighlight(userId: string, path: string): Promise<boolean> {
  return guard(async () => (await (await db()).query("select items, cover from highlights where user_id = $1", [userId])).some((r) => pathsOf(r).includes(path)), false);
}

/** Deleting a story takes it out of highlights too, and removes a highlight that held nothing else. */
export async function dropStoryFromHighlights(userId: string, storyId: string) {
  await guard<void>(async () => {
    const d = await db();
    const files: string[] = [];
    for (const r of await d.query("select * from highlights where user_id = $1", [userId])) {
      const items = list(r.items).filter((i) => !(i.t === "story" && i.id === storyId));
      if (items.length === list(r.items).length) continue;
      if (items.length) await d.query("update highlights set items = $2::jsonb, updated_at = $3 where id = $1", [r.id, JSON.stringify(items), now()]);
      else {
        await d.query("delete from highlights where id = $1", [r.id]);
        files.push(...pathsOf({ cover: r.cover }));
      }
    }
    for (const f of files) await removeObject(f);
  }).catch((e) => {
    // Highlights not switched on yet: there's nothing to take it out of.
    if (!(e instanceof AppError && e.status === 503)) throw e;
  });
}

/** Remove files nothing shows any more: not a story that's still up, and not another highlight. */
async function removeUnused(userId: string, paths: string[]) {
  const d = await db();
  for (const p of new Set(paths)) {
    const [s] = await d.query("select 1 from stories where storage_path = $1", [p]).catch(() => [1]);
    if (!s && !(await inHighlight(userId, p))) await removeObject(p);
  }
}

export async function exportHighlights(userId: string) {
  return (await highlightsFor(userId, userId)).map((h) => ({ title: h.title, items: h.items.map((i) => ({ url: i.url, caption: i.caption, at: i.at })) }));
}
