// Your own photos in a section of the Life Board: memories, a trip, progress photos. The files are in
// private storage and only ever leave through readPhoto, which checks who is asking. A photo is seen
// by the person who added it, and, when they turn on sharing for it, by the people editing that board
// with them. Visitors never get them unless the board's owner turned on "Show my own photos too" for that
// board (style.pics, set only from "Who can see it"), and then only the owner's own, only while that person
// can see the board. Never a shared album's, a journal's, or a friend's on a board made together. Online the table arrives with
// supabase/038_board_photos.sql; until then reads say available: false and albums stay hidden.
import { db, newId, now } from "./db";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { cleanStyle, sectionKey } from "./boardTheme";
import { photoShown } from "./boardView";
import { reach } from "./boards";
import { mutualSql, notBlockedSql } from "./going";
import { notify } from "./notifications";
import { getPrivate, putPrivate, removePrivate, storageMode } from "./storage";
import type { AlbumPhoto, SharedPhoto } from "./albums";

export const MAX_PHOTOS = 300;
/** Everyone's photos together. The free plan holds 1 GB in all, so albums stop before posts and stories run out of room. */
export const ALBUM_ROOM = 600 * 1024 * 1024;
const MAX_FULL = 3 * 1024 * 1024, MAX_SMALL = 400 * 1024;

const file = (userId: string, id: string, size: "full" | "small") => `u/${userId.replace(/[^a-z0-9_]/gi, "")}/${id}-${size}.jpg`;
const filesOf = (userId: string, id: string) => [file(userId, id, "full"), file(userId, id, "small")];
const day = (v: unknown): string | null => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && v >= "1900-01-01" && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v ? v : null);
const text = (v: unknown) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, 120);
const COLS = "p.id, p.user_id, p.board_id, p.section, p.caption, to_char(p.taken_on, 'YYYY-MM-DD') as taken, p.w, p.h, p.shared, p.created_at, u.name as by_name";
const toPhoto = (r: Record<string, any>, userId: string): AlbumPhoto => ({
  id: r.id, section: r.section, caption: r.caption, takenOn: r.taken ?? null, w: r.w, h: r.h, shared: !!r.shared, mine: r.user_id === userId,
  ...(r.user_id === userId ? {} : { by: r.by_name ?? "" }), createdAt: new Date(r.created_at).toISOString(),
});
/** Only while the person who shared it is still on the board. */
const STILL_ON = `(exists (select 1 from life_boards lb where lb.id = p.board_id and lb.user_id = p.user_id)
  or exists (select 1 from life_board_members m where m.board_id = p.board_id and m.user_id = p.user_id))`;

/** Newest first, by the day they were taken. */
export async function listPhotos(userId: string, boardId: string | null): Promise<{ available: boolean; photos: AlbumPhoto[] }> {
  if (boardId) await reach(userId, boardId);
  try {
    const where = boardId ? `p.board_id = $2 and (p.user_id = $1 or (p.shared and ${STILL_ON} and ${notBlockedSql("$1", "p.user_id")}))` : "p.user_id = $1 and p.board_id is null and p.section not like 'jr:%'";
    const rows = await (await db()).query(
      `select ${COLS} from board_photos p join users u on u.id = p.user_id where ${where} order by coalesce(p.taken_on, p.created_at::date) desc, p.created_at desc`, boardId ? [userId, boardId] : [userId]);
    return { available: storageMode() !== "off", photos: rows.map((r) => toPhoto(r, userId)) };
  } catch (e) {
    if (missingTable(e)) return { available: false, photos: [] };
    throw e;
  }
}

/** The photos on one page of a journal (lib/journalStore.ts). They're filed as "jr:<page>", which no section can be called, and never show on a board. */
export async function pagePhotos(userId: string, filed: string): Promise<AlbumPhoto[]> {
  return (await (await db()).query(`select ${COLS} from board_photos p join users u on u.id = p.user_id where p.user_id = $1 and p.section = $2 order by p.created_at`, [userId, filed])).map((r) => toPhoto(r, userId));
}

/** Every photo you added yourself, on any board, for putting in a story. Never other people's. */
export async function myPhotos(userId: string): Promise<{ photos: AlbumPhoto[] }> {
  try {
    const rows = await (await db()).query(`select ${COLS} from board_photos p join users u on u.id = p.user_id where p.user_id = $1 and p.section not like 'jr:%' order by coalesce(p.taken_on, p.created_at::date) desc, p.created_at desc limit ${MAX_PHOTOS}`, [userId]);
    return { photos: rows.map((r) => toPhoto(r, userId)) };
  } catch (e) {
    if (missingTable(e)) return { photos: [] };
    throw e;
  }
}

const isJpeg = (b: Uint8Array) => b.length > 100 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;

export async function addPhoto(userId: string, input: { full: Uint8Array; small: Uint8Array; section?: unknown; boardId?: unknown; caption?: unknown; takenOn?: unknown; w?: unknown; h?: unknown; shared?: unknown; /** Set by the server for a journal page, never from a form. */ filed?: string }): Promise<AlbumPhoto> {
  const boardId = typeof input.boardId === "string" && input.boardId ? input.boardId : null;
  const board = boardId ? await reach(userId, boardId) : null;
  if (!isJpeg(input.full) || !isJpeg(input.small)) throw new AppError(400, "We couldn't read that photo. Try a different one.");
  if (input.full.length > MAX_FULL || input.small.length > MAX_SMALL) throw new AppError(400, "That photo is too big.");
  const d = await db();
  const bytes = input.full.length + input.small.length;
  const px = (v: unknown) => Math.min(10000, Math.max(0, Math.round(Number(v)) || 0));
  const id = newId("bp").replace(/[^A-Za-z0-9_-]/g, "");
  try {
    const [{ mine, all }] = await d.query("select count(*) filter (where user_id = $1)::int as mine, coalesce(sum(bytes), 0)::bigint as all from board_photos", [userId]);
    if (mine >= MAX_PHOTOS) throw new AppError(400, `You can keep up to ${MAX_PHOTOS} photos on your boards. Remove a few first.`);
    if (Number(all) + bytes > ALBUM_ROOM) throw new AppError(503, "Lively's photo storage is full right now, so new photos can't be added.");
    await putPrivate(file(userId, id, "full"), input.full);
    await putPrivate(file(userId, id, "small"), input.small);
    await d.query(
      "insert into board_photos (id, user_id, board_id, section, caption, taken_on, w, h, bytes, shared, created_at) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)",
      [id, userId, boardId, input.filed ?? sectionKey(String(input.section ?? "")), text(input.caption), day(input.takenOn), px(input.w), px(input.h), bytes, !!board && (input.shared === true || !!board.style.album), now()],
    );
  } catch (e) {
    if (missingTable(e)) throw notSwitchedOn();
    await removePrivate(filesOf(userId, id));
    throw e;
  }
  const photo = await find(userId, id);
  // The others in a shared album hear about new photos once a day, however many there are.
  if (board?.style.album) {
    for (const o of [board.owner.id, ...board.editors.map((x) => x.id)]) {
      if (o !== userId) await notify(o, { kind: "board_item", title: `${photo.by_name} added photos to ${board.name}`, url: `/board?b=${board.id}`, dedupe: `lbphoto:${board.id}:${userId}:${now().slice(0, 10)}` });
    }
  }
  return toPhoto(photo, userId);
}

const gone = () => new AppError(404, "That photo isn't here any more.");
/** A photo you added, or one shared with you on a board you still edit. */
async function find(userId: string, id: string): Promise<Record<string, any>> {
  let row;
  try {
    [row] = await (await db()).query(`select ${COLS}, ${STILL_ON} as still_on, u.username, ${notBlockedSql("$2", "p.user_id")} as open from board_photos p join users u on u.id = p.user_id where p.id = $1`, [String(id), userId]);
  } catch (e) {
    if (missingTable(e)) throw notSwitchedOn();
    throw e;
  }
  if (!row) throw gone();
  if (row.user_id === userId) return row;
  if (!row.shared || !row.board_id || !row.still_on || !row.open) throw gone();
  await reach(userId, row.board_id).catch(() => { throw gone(); });
  return row;
}

/** The owner's own photos on a board, for people looking at it. Only call it when the owner chose to show them. */
export async function photosForVisitors(ownerId: string, boardId: string | null): Promise<SharedPhoto[]> {
  try {
    const rows = await (await db()).query(
      `select id, section, caption, w, h from board_photos where user_id = $1 and ${boardId ? "board_id = $2" : "board_id is null"} and section not like 'jr:%'
        order by coalesce(taken_on, created_at::date) desc, created_at desc`, boardId ? [ownerId, boardId] : [ownerId]);
    return rows.map((r) => ({ id: r.id, section: r.section, caption: r.caption, w: r.w, h: r.h }));
  } catch (e) {
    if (missingTable(e)) return [];
    throw e;
  }
}

/** Your own photos on each of your boards (null: your Life Board). */
export async function photoCounts(userId: string): Promise<Map<string | null, { id: string; section: string }[]>> {
  const out = new Map<string | null, { id: string; section: string }[]>();
  try {
    for (const r of await (await db()).query("select id, board_id, section from board_photos where user_id = $1 and section not like 'jr:%'", [userId])) {
      const k = (r.board_id as string | null) ?? null;
      out.set(k, [...(out.get(k) ?? []), { id: r.id, section: r.section }]);
    }
  } catch (e) {
    if (!missingTable(e)) throw e;
  }
  return out;
}

/** A photo someone chose to show on a board this person can see. `null`: no account, so only by a board's public link. */
async function onOpenBoard(viewerId: string | null, id: string): Promise<Record<string, any> | null> {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) return null;
  const viewer = viewerId ?? "guest";
  let row;
  try {
    [row] = await (await db()).query(
      `select ${COLS}, u.username, case when p.board_id is null then u.board_visibility else lb.visibility end as seen_by, case when p.board_id is null then bs.style else lb.style end as style,
          ${mutualSql("$2", "p.user_id")} as friends, exists (select 1 from share_links s where s.user_id = p.user_id and s.kind = 'board' and s.target_id = coalesce(p.board_id, 'board') and s.active) as linked
         from board_photos p join users u on u.id = p.user_id
         left join life_boards lb on lb.id = p.board_id and lb.user_id = p.user_id
         left join board_styles bs on bs.user_id = p.user_id and p.board_id is null
        where p.id = $1 and p.section not like 'jr:%' and u.suspended_at is null and ${notBlockedSql("$2", "p.user_id")}`, [id, viewer]);
  } catch (e) {
    if (missingTable(e)) return null;
    throw e;
  }
  if (!row?.style) return null;
  const style = cleanStyle(typeof row.style === "string" ? JSON.parse(row.style) : row.style);
  // Your Life Board only shows them as part of its design, never in the simple grid.
  if (!style.pics || style.album || (!row.board_id && !style.look) || !photoShown(style, { id: row.id, section: row.section })) return null;
  if (viewerId === null) return row.seen_by === "public" && row.linked ? row : null;
  return row.seen_by === "public" || (row.seen_by === "friends" && row.friends) ? row : null;
}

/** A photo's file. `lasting`: this person has it for good, so their browser may keep it. A visitor's access can end any time. */
export async function openPhoto(viewerId: string | null, id: string, size: string): Promise<{ data: Uint8Array; lasting: boolean }> {
  if (viewerId) {
    try { return { data: await readPhoto(viewerId, id, size), lasting: true }; } catch (e) { if (!(e instanceof AppError) || e.status !== 404) throw e; }
  }
  const row = await onOpenBoard(viewerId, id);
  const data = row && (await getPrivate(file(row.user_id, row.id, size === "small" ? "small" : "full")));
  if (!data) throw gone();
  return { data, lasting: false };
}

export async function readPhoto(userId: string, id: string, size: string): Promise<Uint8Array> {
  const row = await find(userId, id).catch(async (e) => { const r = await reported(userId, id); if (!r) throw e; return r; });
  const data = await getPrivate(file(row.user_id, row.id, size === "small" ? "small" : "full"));
  if (!data) throw gone();
  return data;
}

/** A curator can open a photo while someone's report about it is open, and only then. */
async function reported(userId: string, id: string): Promise<Record<string, any> | null> {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(id)) return null;
  const d = await db();
  const [me] = await d.query("select role from users where id = $1", [userId]);
  if (me?.role !== "admin") return null;
  const [row] = await d.query("select p.* from board_photos p where p.id = $1 and exists (select 1 from user_reports r where r.status = 'open' and r.user_id = p.user_id and position($2 in r.reason) > 0)", [id, `/api/board/photos/${id}/full`]);
  return row ?? null;
}

/** Who added a photo you're allowed to see. */
export async function readPhotoInfo(userId: string, id: string): Promise<{ id: string; userId: string; username: string }> {
  const r = await find(userId, id).catch(async (e) => { const open = await onOpenBoard(userId, id); if (!open) throw e; return open; });
  return { id: r.id, userId: r.user_id, username: r.username };
}

/** Your own photos in one part of your Life Board move into a shared album. */
export async function moveToAlbum(userId: string, section: string, boardId: string): Promise<void> {
  const b = await reach(userId, boardId);
  if (!b.style.album) throw new AppError(400, "That isn't a shared album.");
  await (await db()).query("update board_photos set board_id = $3, shared = true, section = '' where user_id = $1 and board_id is null and section = $2", [userId, section, boardId]);
}

/** The newest photo and how many there are in each shared album, for its picture on your Life Board. */
export async function albumPeeks(userId: string, boardIds: string[]): Promise<Record<string, { id: string; count: number }>> {
  if (!boardIds.length) return {};
  try {
    const rows = await (await db()).query(
      `select distinct on (p.board_id) p.board_id, p.id, count(*) over (partition by p.board_id)::int as n from board_photos p
        where p.board_id = any($2)
          and (exists (select 1 from life_boards mb where mb.id = p.board_id and mb.user_id = $1) or exists (select 1 from life_board_members mm where mm.board_id = p.board_id and mm.user_id = $1))
          and (p.user_id = $1 or (p.shared and ${STILL_ON} and ${notBlockedSql("$1", "p.user_id")}))
        order by p.board_id, coalesce(p.taken_on, p.created_at::date) desc, p.created_at desc`, [userId, boardIds]);
    return Object.fromEntries(rows.map((r) => [r.board_id, { id: r.id, count: r.n }]));
  } catch (e) {
    if (missingTable(e)) return {};
    throw e;
  }
}

/** Only the person who added a photo can change or move it. */
export async function updatePhoto(userId: string, id: string, input: Record<string, unknown>): Promise<AlbumPhoto> {
  const row = await find(userId, id);
  if (row.user_id !== userId) throw new AppError(403, "Only the person who added this photo can change it.");
  await (await db()).query("update board_photos set caption = $3, taken_on = $4, section = $5, shared = $6 where id = $1 and user_id = $2", [
    row.id, userId,
    input.caption !== undefined ? text(input.caption) : row.caption,
    input.takenOn !== undefined ? day(input.takenOn) : row.taken,
    input.section !== undefined ? sectionKey(String(input.section)) : row.section,
    input.shared !== undefined ? (input.shared === true || (await inAlbum(userId, row.board_id))) && !!row.board_id : row.shared,
  ]);
  return toPhoto(await find(userId, id), userId);
}

const inAlbum = async (userId: string, boardId: string | null) => !!boardId && !!(await reach(userId, boardId)).style.album;

/** Your own photo is deleted. Someone else's, on a board you made, comes off it and goes back to being theirs alone. */
export async function deletePhoto(userId: string, id: string): Promise<{ ok: true }> {
  const row = await find(userId, id);
  if (row.user_id !== userId) {
    if ((await reach(userId, row.board_id)).role !== "owner") throw new AppError(403, "Only the person who added this photo, or who made the board, can remove it.");
    await (await import("./photoNotes")).bringNotesHome(row.board_id, { photoId: row.id });
    await (await db()).query("update board_photos set board_id = null, shared = false, section = '' where id = $1 and board_id = $2", [row.id, row.board_id]);
    return { ok: true };
  }
  if (!(await removePrivate(filesOf(userId, row.id)))) throw new AppError(502, "Couldn't delete that photo. Try again in a minute.");
  await (await db()).query("delete from board_photos where id = $1 and user_id = $2", [row.id, userId]);
  return { ok: true };
}

/** When someone leaves a board (or it's deleted), their photos go back to their own personal board, private again. */
export async function bringPhotosHome(boardId: string, userId?: string): Promise<void> {
  try {
    await (await import("./photoNotes")).bringNotesHome(boardId, { userId });
    await (await db()).query(`update board_photos set board_id = null, shared = false where board_id = $1 ${userId ? "and user_id = $2" : ""}`, userId ? [boardId, userId] : [boardId]);
  } catch (e) {
    if (!missingTable(e)) throw e;
  }
}

/** A separate board became a section: its photos move in with it. */
export async function foldPhotos(userId: string, boardId: string, key: string, keep: string[]): Promise<void> {
  try {
    await (await db()).query("update board_photos set board_id = null, shared = false, section = case when section = any($4::text[]) then section else $3 end where board_id = $1 and user_id = $2", [boardId, userId, key, keep]);
  } catch (e) {
    if (!missingTable(e)) throw e;
  }
}

/** Every file to remove when an account is deleted. */
export async function photoFiles(userId: string): Promise<string[]> {
  try {
    return (await (await db()).query("select id from board_photos where user_id = $1", [userId])).flatMap((r) => filesOf(userId, r.id));
  } catch (e) {
    if (missingTable(e)) return [];
    throw e;
  }
}

export async function exportPhotos(userId: string) {
  try {
    return (await (await db()).query("select id, section, caption, to_char(taken_on, 'YYYY-MM-DD') as taken, shared, created_at from board_photos where user_id = $1 order by created_at", [userId]))
      .map((r) => ({ url: `/api/board/photos/${r.id}/full`, section: r.section, caption: r.caption, takenOn: r.taken, shared: r.shared, createdAt: r.created_at }));
  } catch (e) {
    if (missingTable(e)) return [];
    throw e;
  }
}
