// More than one Life Board. Your personal board (every save, private by default) stays as it is;
// on top of it you can make other boards, each with its own name, look, words and photos, and its
// own audience: only you, friends (mutual follows) or everyone signed in. A board shows things you
// already saved: adding to a board never copies or shares anything else. Visitors see titles,
// photos and your words only, never notes, goals, dates or your Journey.
// Online the table arrives with supabase/020_life_boards.sql; until then boards say available: false.
// Owners can invite friends to edit a board with them (supabase/021_board_members.sql).
import { BOARD_ID, TITLE_ID, freeScope } from "./freeBoard";
import { closeGaps } from "./closeGaps";
import { slidesOf } from "./postMedia";
import { db, newId, now } from "./db";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { cleanStyle, DEFAULT_STYLE, isOff, REELS_KEY, SECTION_PRESETS, sectionKey, type BoardSection, type BoardStyle, sectionTileId } from "./boardTheme";
import { boardSetup, isBoardType } from "./boardTypes";
import { cityToday } from "./dates";
import { getBoardStyle, saveBoardStyle, withShown } from "./boardStyle";
import { keepNotes } from "./photoNoteKinds";
import { familyOf, hiddenSections, inHidden, isFolder, pathOf, photoShown, placesIn } from "./boardView";
import type { Piece } from "./boardPieces";
import { BOARD_VISIBILITIES, getBoardVisibility, mayView, type BoardVisibility } from "./sharing";
import { mutualSql, notBlockedSql } from "./going";
import { listed } from "./listed";
import type { SharedPhoto } from "./albums";
import { notify } from "./notifications";
import type { Activity, BoardState } from "./types";

export const MAX_BOARDS = 20;
export const MAX_BOARD_ITEMS = 5000;
export const MAX_MEMBERS = 20;

export interface BoardPerson { id: string; name: string; username: string | null }

export interface LifeBoard {
  id: string;
  name: string;
  visibility: BoardVisibility;
  style: BoardStyle;
  itemIds: string[];
  updatedAt: string;
  /** "owner" for your own boards, "editor" for a board a friend invited you to edit. */
  role: "owner" | "editor";
  owner: BoardPerson;
  /** Everyone the owner invited to edit (not the owner). */
  editors: BoardPerson[];
}

const parse = (v: unknown) => (typeof v === "string" ? JSON.parse(v) : v);
const toBoard = (r: Record<string, any>, userId: string): LifeBoard => ({
  id: r.id,
  name: r.name,
  visibility: (BOARD_VISIBILITIES as readonly string[]).includes(r.visibility) ? r.visibility : "private",
  // The name is kept in one place: what the board is called is also the title on it.
  style: { ...cleanStyle(parse(r.style) ?? {}), title: r.name },
  itemIds: (parse(r.item_ids) as unknown[] ?? []).filter((x): x is string => typeof x === "string"),
  updatedAt: new Date(r.updated_at).toISOString(),
  role: r.user_id === userId ? "owner" : "editor",
  owner: { id: r.user_id, name: r.owner_name ?? "", username: r.owner_username ?? null },
  editors: [],
});
const cleanName = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, 60) : "");
const cleanVis = (v: unknown): BoardVisibility | null => ((BOARD_VISIBILITIES as readonly string[]).includes(v as string) ? (v as BoardVisibility) : null);

/** Editors of these boards. Empty when the members table isn't there yet. */
async function editorsOf(boardIds: string[]): Promise<Map<string, BoardPerson[]>> {
  const out = new Map<string, BoardPerson[]>();
  if (!boardIds.length) return out;
  try {
    const rows = await (await db()).query(
      `select m.board_id, u.id, u.name, u.username from life_board_members m join users u on u.id = m.user_id
        where m.board_id = any($1) order by m.created_at`,
      [boardIds],
    );
    for (const r of rows) out.set(r.board_id, [...(out.get(r.board_id) ?? []), { id: r.id, name: r.name, username: r.username ?? null }]);
  } catch (e) {
    if (!missingTable(e)) throw e;
  }
  return out;
}

async function withEditors(boards: LifeBoard[]): Promise<LifeBoard[]> {
  const eds = await editorsOf(boards.map((b) => b.id));
  return boards.map((b) => ({ ...b, editors: eds.get(b.id) ?? [] }));
}

const BOARD_SELECT = "select lb.*, ou.name as owner_name, ou.username as owner_username from life_boards lb join users ou on ou.id = lb.user_id";

/** Your boards, then the boards friends invited you to edit. */
export async function listBoards(userId: string): Promise<{ available: boolean; boards: LifeBoard[] }> {
  const d = await db();
  let rows;
  try {
    rows = await d.query(`${BOARD_SELECT} where lb.user_id = $1 order by lb.created_at`, [userId]);
  } catch (e) {
    if (missingTable(e)) return { available: false, boards: [] };
    throw e;
  }
  try {
    rows = rows.concat(await d.query(
      `${BOARD_SELECT} join life_board_members m on m.board_id = lb.id and m.user_id = $1 order by m.created_at`,
      [userId],
    ));
  } catch (e) {
    if (!missingTable(e)) throw e;
  }
  return { available: true, boards: await withEditors(rows.map((r) => toBoard(r, userId))) };
}

/** A board you own or were invited to edit. */
export async function reach(userId: string, id: string): Promise<LifeBoard> {
  let rows;
  try {
    rows = await (await db()).query(`${BOARD_SELECT} where lb.id = $1`, [id]);
  } catch (e) {
    if (missingTable(e)) throw notSwitchedOn();
    throw e;
  }
  const missing = new AppError(404, "That board isn't yours or doesn't exist.");
  if (!rows[0]) throw missing;
  const [b] = await withEditors([toBoard(rows[0], userId)]);
  if (b.role !== "owner" && !b.editors.some((e) => e.id === userId)) throw missing;
  return b;
}

async function mine(userId: string, id: string): Promise<LifeBoard> {
  const b = await reach(userId, id);
  if (b.role !== "owner") throw new AppError(403, "Only the person who made this board can do that.");
  return b;
}

export async function createBoard(userId: string, input: { name?: unknown; visibility?: unknown; itemIds?: unknown; type?: unknown; answers?: unknown; scratch?: unknown; theme?: unknown; friends?: unknown }): Promise<LifeBoard> {
  const name = cleanName(input.name);
  if (!name) throw new AppError(400, "Give your board a name.");
  // Photos in an album are only for the people invited to it.
  const visibility = input.type === "album" ? "private" : cleanVis(input.visibility) ?? "private";
  const d = await db();
  try {
    const [{ n }] = await d.query("select count(*)::int as n from life_boards where user_id = $1", [userId]);
    if (n >= MAX_BOARDS) throw new AppError(400, `You can have up to ${MAX_BOARDS} boards.`);
  } catch (e) {
    if (missingTable(e)) throw notSwitchedOn();
    throw e;
  }
  const itemIds = await ownItems(userId, Array.isArray(input.itemIds) ? input.itemIds : []);
  // A kind of board (couple, gym, trip) starts with its own sections, look and pieces.
  const setup = isBoardType(input.type) ? boardSetup(input.type, { name, answers: input.answers, today: cityToday(), photosOn: (await (await import("./boardPhotos")).listPhotos(userId, null)).available }) : null;
  const id = newId("lb");
  const at = now();
  await d.query(
    "insert into life_boards (id, user_id, name, visibility, style, item_ids, created_at, updated_at) values ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7, $7)",
    [id, userId, name, visibility, JSON.stringify(cleanStyle(setup?.style ?? (input.scratch === true ? { layout: "free", theme: input.theme } : {}), { ...DEFAULT_STYLE, title: name, tagline: "" })), JSON.stringify(itemIds), at],
  );
  if (setup) {
    const { addPiece } = await import("./boardBlocks");
    for (const p of setup.pieces) {
      // The board is made either way: a piece that can't be added (plan pieces off, or at the limit) is just left out.
      try { await addPiece(userId, { ...p, boardId: id }); } catch (e) { if (!(e instanceof AppError)) throw e; break; }
    }
  }
  // The friends picked while making it. The board is made either way: someone who can't be added is left out.
  if (Array.isArray(input.friends)) {
    for (const f of [...new Set(input.friends)].slice(0, MAX_MEMBERS)) {
      try { await addEditor(userId, id, f); } catch (e) { if (!(e instanceof AppError)) throw e; }
    }
  }
  return mine(userId, id);
}

const WIDTH: Record<BoardVisibility, number> = { private: 0, friends: 1, public: 2 };

/** Only ids of your own saves: you can put your saves on a board, never someone else's. */
async function ownItems(userId: string, ids: unknown[]): Promise<string[]> {
  const want = [...new Set(ids.filter((x): x is string => typeof x === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(x)))].slice(0, MAX_BOARD_ITEMS);
  if (!want.length) return [];
  const rows = await (await db()).query("select id from board_items where user_id = $1", [userId]);
  const have = new Set(rows.map((r) => r.id as string));
  return want.filter((x) => have.has(x));
}

async function ownedIds(userId: string): Promise<Set<string>> {
  return new Set((await (await db()).query("select id from board_items where user_id = $1", [userId])).map((r) => r.id as string));
}

/**
 * Change a board. Owners and editors can change the look and words and add or take off saves
 * (each person adds only their own saves). Only the owner renames it or changes who can see it.
 */
export async function updateBoard(userId: string, id: string, input: Record<string, unknown>): Promise<LifeBoard> {
  let cur = await reach(userId, id);
  const owner = cur.role === "owner";
  if (!owner && (input.name !== undefined || input.visibility !== undefined)) throw new AppError(403, "Only the person who made this board can rename it or change who sees it.");
  if (cur.style.album && input.visibility !== undefined && input.visibility !== "private") throw new AppError(400, "A shared album is only for the people you invite, so it can't be opened to anyone else.");
  // "Only me" on a board made together: everyone you invited comes off it, with their saves.
  if (input.alone === true && input.visibility === "private" && cur.editors.length) {
    for (const e of cur.editors) await removeEditor(userId, id, e.id);
    cur = await reach(userId, id);
  }
  const name = input.name !== undefined ? cleanName(input.name) || cur.name : cur.name;
  const visibility = input.visibility !== undefined ? cleanVis(input.visibility) ?? cur.visibility : cur.visibility;
  const { album: _, ...look } = input.style !== undefined ? cleanStyle(input.style, cur.style) : cur.style;
  // Showing goals, plans and your own photos is the owner's own choice, made with who can see it. Going private forgets it.
  const plans = visibility !== "private" && (owner && typeof input.plans === "boolean" ? input.plans : !!cur.style.plans);
  const pics = visibility !== "private" && !cur.style.album && (owner && typeof input.pics === "boolean" ? input.pics : !!cur.style.pics);
  const style: BoardStyle = { ...withShown(cur.style.album ? { ...look, album: true } : look, { plans, pics }), title: name };
  let itemIds = cur.itemIds;
  let added = false;
  if (Array.isArray(input.itemIds)) {
    // Replaces your own saves on the board; everyone else's stay.
    const yours = await ownedIds(userId);
    itemIds = [...(await ownItems(userId, input.itemIds)), ...itemIds.filter((x) => !yours.has(x))];
  }
  if (typeof input.add === "string") {
    const [ok] = await ownItems(userId, [input.add]);
    if (!ok) throw new AppError(404, "That isn't on your board.");
    if (!itemIds.includes(ok)) {
      if (itemIds.length >= MAX_BOARD_ITEMS) throw new AppError(400, `A board holds up to ${MAX_BOARD_ITEMS} saves.`);
      itemIds = [ok, ...itemIds];
      added = true;
    }
  }
  // Taking something off a shared board never deletes anyone's save.
  if (typeof input.remove === "string") itemIds = itemIds.filter((x) => x !== input.remove);
  await (await db()).query(
    `update life_boards set name = $2, visibility = $3, style = ${keepNotes("$4::jsonb", "style")}, item_ids = $5::jsonb, updated_at = $6 where id = $1`,
    [id, name, visibility, JSON.stringify(style), JSON.stringify(itemIds), now()],
  );
  if (visibility !== "public" && cur.visibility === "public") await endLink(id);
  // Opening a board shows what the others put on it too, so they hear about it.
  if (cur.editors.length && WIDTH[visibility] > WIDTH[cur.visibility]) {
    const day = new Date().toISOString().slice(0, 10);
    for (const e of cur.editors) await notify(e.id, { kind: "board_item", title: `${cur.owner.name} opened ${name} to ${visibility === "public" ? "everyone" : "their friends"}`, body: "What you added to it shows too.", url: `/board?b=${id}`, dedupe: `lbopen:${id}:${visibility}:${day}` });
  }
  // Tell the others on a shared board, at most once a day each.
  if (added) {
    const others = [cur.owner.id, ...cur.editors.map((e) => e.id)].filter((x) => x !== userId);
    if (others.length) {
      const [me] = await (await db()).query("select name from users where id = $1", [userId]);
      const day = new Date().toISOString().slice(0, 10);
      for (const o of others) await notify(o, { kind: "board_item", title: `${me?.name ?? "A friend"} added to ${name}`, url: `/board?b=${id}`, dedupe: `lbitem:${id}:${day}` });
    }
  }
  return { ...cur, name, visibility, style, itemIds, updatedAt: now() };
}

export async function deleteBoard(userId: string, id: string): Promise<{ ok: true }> {
  await mine(userId, id);
  await (await import("./boardBlocks")).bringPiecesHome(id);
  await (await import("./boardPhotos")).bringPhotosHome(id);
  await endLink(id);
  await (await db()).query("delete from life_boards where id = $1 and user_id = $2", [id, userId]);
  return { ok: true };
}

/** A board's public link stops working when it's no longer open to everyone. Copying the link again turns it back on. */
async function endLink(boardId: string): Promise<void> {
  try {
    await (await db()).query("update share_links set active = false where kind = 'board' and target_id = $1", [boardId]);
  } catch (e) {
    if (!missingTable(e)) throw e;
  }
}

/** One of your other boards, if it can have a public link: only one that's already open to everyone. */
export async function mayLink(userId: string, id: string): Promise<void> {
  const b = await mine(userId, id);
  if (b.style.album) throw new AppError(400, "A shared album is only for the people in it.");
  if (b.visibility !== "public") throw new AppError(400, `Open ${b.name} to everyone first, then share its link.`);
}

/** All your boards and who can see each one, for setting them from anywhere. Boards friends invited you to aren't yours to open. */
export interface BoardAccess {
  /** null: your Life Board. */
  id: string | null; name: string; visibility: BoardVisibility; album: boolean; people: BoardPerson[];
  look: boolean; plans: boolean; pics: boolean;
  /** What others could see: your saves on it, your goals and plans, and your own photos. */
  saves: number; plansOn: number; photos: number;
  /** Its public link is on. */
  link: boolean;
}
export async function boardAccess(userId: string): Promise<{ available: boolean; boards: BoardAccess[] }> {
  const [vis, { style }, other, photos, plans, saved, links] = await Promise.all([
    getBoardVisibility(userId), getBoardStyle(userId), listBoards(userId), import("./boardPhotos").then((m) => m.photoCounts(userId)),
    import("./boardBlocks").then((m) => m.shownPieces(userId)), ownedIds(userId),
    db().then((d) => d.query("select target_id from share_links where user_id = $1 and kind = 'board' and active", [userId])).catch((e) => { if (missingTable(e)) return []; throw e; }),
  ]);
  const on = new Set(links.map((r) => r.target_id as string));
  const row = (id: string | null, name: string, visibility: BoardVisibility, people: BoardPerson[], s: BoardStyle, ids: string[]): BoardAccess =>
    ({ id, name, visibility, people, album: !!s.album, saves: ids.filter((x) => !isOff(s.off, x)).length, plansOn: (plans.get(id) ?? []).filter((x) => !isOff(s.off, x)).length, look: !id ? !!s.look : true, plans: !!s.plans, pics: !!s.pics, photos: (photos.get(id) ?? []).filter((p) => photoShown(s, p)).length, link: on.has(id ?? "board") });
  return { available: vis.available, boards: [
    row(null, style.title || "Life Board", vis.visibility, [], style, [...saved]),
    ...other.boards.filter((b) => b.role === "owner").map((b) => row(b.id, b.name, b.visibility, b.editors, b.style, b.itemIds)),
  ] };
}

/**
 * Turn a separate board into a section of your Life Board: its saves, words, plans and look move in,
 * links to it go away (the section takes their place) and the separate board is gone.
 */
export async function foldBoard(userId: string, id: string): Promise<{ section: string }> {
  const b = await mine(userId, id);
  if (b.editors.length) throw new AppError(400, "Friends can edit this board. Take them off it first, then you can move it into your Life Board.");
  const named = b.name.trim().toLowerCase();
  const key = SECTION_PRESETS.find((x) => x.name.toLowerCase() === named)?.key ?? (sectionKey(b.name) || "board");
  const { style } = await getBoardStyle(userId);
  const have = new Set(style.sections.map((x) => x.key));
  // Its own sections come along inside it, unless your Life Board already has that one.
  const inner = b.style.sections.filter((x) => x.key !== key && !have.has(x.key)).map((x) => ({ ...x, parent: x.parent && x.parent !== key ? x.parent : key }));
  const keep = new Set(inner.map((x) => x.key));
  // A board that never got its own look takes on your Life Board's.
  const look: BoardSection = { key, name: b.name.slice(0, 40), theme: b.style.theme === DEFAULT_STYLE.theme ? null : b.style.theme, layout: b.style.layout === DEFAULT_STYLE.layout ? null : b.style.layout, cover: b.style.photos.__cover ?? null, font: b.style.font === DEFAULT_STYLE.font ? null : b.style.font, bgColor: b.style.bgColor, inkColor: b.style.inkColor, accentColor: b.style.accentColor, paperColor: b.style.paperColor, overlap: b.style.overlap, ...(b.style.fine ? { fine: b.style.fine } : {}), parent: null };
  await saveBoardStyle(userId, {
    sections: [...style.sections, ...(have.has(key) ? [] : [look]), ...inner],
    cards: [...style.cards, ...b.style.cards.filter((c) => !style.cards.some((x) => x.id === c.id)).map((c) => ({ ...c, section: c.section && keep.has(c.section) ? c.section : key }))],
    // Its own arrangement comes along: places are kept per section.
    free: { ...Object.fromEntries(Object.entries(b.style.free).map(([k, v]) => [k.includes(".") ? k : `${freeScope(key)}.${k}`, v])), ...style.free },
    off: [...style.off, ...b.style.off.map((k) => (k.includes(".") ? k : `${freeScope(key)}.${k}`)), ...b.style.off.filter((k) => !k.includes("."))],
    photos: { ...Object.fromEntries(Object.entries(b.style.photos).filter(([k]) => !k.startsWith("__"))), ...style.photos },
  });
  const d = await db();
  for (const itemId of b.itemIds) await d.query("update board_items set theme = $3 where id = $1 and user_id = $2 and not (theme = any($4::text[]))", [itemId, userId, key, [...keep]]);
  try {
    await d.query("delete from board_blocks where user_id = $1 and kind = 'board' and data->>'boardId' = $2", [userId, id]);
    await d.query("update board_blocks set board_id = null, shared = false, section = case when section = any($4::text[]) then section else $3 end where board_id = $1 and user_id = $2", [id, userId, key, [...keep]]);
  } catch (e) {
    if (!missingTable(e)) throw e;
  }
  await (await import("./photoNotes")).foldNotes(userId, id);
  await (await import("./boardPhotos")).foldPhotos(userId, id, key, [...keep]);
  await deleteBoard(userId, id);
  return { section: key };
}

/** Friends (mutual follows) the owner could invite. */
export async function inviteOptions(userId: string, boardId: string | null): Promise<BoardPerson[]> {
  const b = boardId ? await mine(userId, boardId) : null;
  const rows = await (await db()).query(
    `select u.id, u.name, u.username from users u
      where u.id <> $1 and ${mutualSql("$1", "u.id")} and ${notBlockedSql("$1", "u.id")}
      order by u.name limit 200`,
    [userId],
  );
  const have = new Set(b?.editors.map((e) => e.id));
  return rows.filter((r) => !have.has(r.id)).map((r) => ({ id: r.id, name: r.name, username: r.username ?? null }));
}

/** Invite a friend to edit one of your boards. Only friends (mutual follows) who haven't blocked you. */
export async function addEditor(userId: string, boardId: string, friendId: unknown): Promise<LifeBoard> {
  const b = await mine(userId, boardId);
  if (typeof friendId !== "string" || friendId === userId) throw new AppError(400, "Pick a friend to invite.");
  if (b.editors.some((e) => e.id === friendId)) return b;
  if (b.editors.length >= MAX_MEMBERS) throw new AppError(400, `A board can have up to ${MAX_MEMBERS} people editing it.`);
  const d = await db();
  const [ok] = await d.query(`select 1 from users u where u.id = $2 and ${mutualSql("$1", "u.id")} and ${notBlockedSql("$1", "u.id")}`, [userId, friendId]);
  if (!ok) throw new AppError(400, "You can invite friends (people you follow who follow you back).");
  try {
    await d.query("insert into life_board_members (board_id, user_id, added_by, created_at) values ($1, $2, $3, $4) on conflict do nothing", [boardId, friendId, userId, now()]);
  } catch (e) {
    if (missingTable(e)) throw notSwitchedOn();
    throw e;
  }
  const [me] = await d.query("select name from users where id = $1", [userId]);
  await notify(friendId, { kind: "board_invite", title: `${me?.name ?? "A friend"} invited you to ${b.style.album ? "a shared album" : "add to their board"}: ${b.name}`, url: `/board?b=${boardId}`, dedupe: `lboard:${boardId}` });
  return reach(userId, boardId);
}

/** The owner removes an editor, or an editor leaves. Their saves come off the board with them. */
export async function removeEditor(userId: string, boardId: string, editorId: unknown): Promise<{ ok: true }> {
  const b = await reach(userId, boardId);
  const who = typeof editorId === "string" ? editorId : userId;
  if (b.role !== "owner" && who !== userId) throw new AppError(403, "Only the person who made this board can remove people.");
  if (who === b.owner.id) throw new AppError(400, "The person who made a board can't leave it. Delete it instead.");
  const d = await db();
  await d.query("delete from life_board_members where board_id = $1 and user_id = $2", [boardId, who]);
  await (await import("./boardBlocks")).bringPiecesHome(boardId, who);
  await (await import("./boardPhotos")).bringPhotosHome(boardId, who);
  const theirs = await ownedIds(who);
  await d.query("update life_boards set item_ids = $2::jsonb where id = $1", [boardId, JSON.stringify(b.itemIds.filter((x) => !theirs.has(x)))]);
  return { ok: true };
}

/** When a save is removed from your board, it leaves every board it was on, shared ones too. */
export async function dropFromBoards(userId: string, itemId: string): Promise<void> {
  try {
    const d = await db();
    const rows = await d.query("select id, item_ids from life_boards where item_ids @> $1::jsonb", [JSON.stringify([itemId])]);
    for (const r of rows) {
      const ids = (parse(r.item_ids) as string[]).filter((x) => x !== itemId);
      await d.query("update life_boards set item_ids = $2::jsonb where id = $1", [r.id, JSON.stringify(ids)]);
    }
  } catch (e) {
    if (!missingTable(e)) throw e;
  }
}

/**
 * The saves friends put on a shared board, for the people editing it. Only titles, photos, the
 * idea and its state, plus who added it: never their notes, links or dates.
 */
export async function othersOnBoard(userId: string, b: LifeBoard): Promise<Record<string, any>[]> {
  const people = [b.owner.id, ...b.editors.map((e) => e.id)].filter((x) => x !== userId);
  const want = b.itemIds;
  if (!people.length || !want.length) return [];
  return (await db()).query(
    `select b.id, b.user_id, b.title, b.theme, b.state, b.activity_id, b.post_id, b.created_at, b.updated_at, u.name as added_by
       from board_items b join users u on u.id = b.user_id
      where b.id = any($1) and b.user_id = any($2)`,
    [want, people],
  );
}

// ---------- what other people see ----------

export interface SharedBoardTile { id: string; title: string; theme: string; state: BoardState; activity?: Activity; cover?: SharedCover }
/** The photo or video of a saved post. `still`: a picture from the video, when it has one. */
export interface SharedCover { kind: "image" | "video"; url: string; still?: string }
/** What a saved post shows on its tile, from the columns in COVER_SQL. */
export function coverFrom(r: Record<string, any>): SharedCover | undefined {
  if (!r.p_url || (r.p_kind !== "image" && r.p_kind !== "video")) return undefined;
  const slides = parse(r.p_slides), s = slidesOf({ mediaKind: r.p_kind, mediaUrl: r.p_url, slides: Array.isArray(slides) ? slides : [] })[0];
  return { kind: r.p_kind, url: r.p_url, ...(r.p_kind === "video" && s.poster ? { still: s.poster } : {}) };
}
export const COVER_SQL = ", p.media_url as p_url, p.media_kind as p_kind, p.slides as p_slides";
/** The saved post, unless it was taken down or archived, or its author and this viewer blocked each other. */
export const coverJoin = (viewer: string) => ` left join posts p on p.id = b.post_id and p.status = 'published' and not p.archived and ${notBlockedSql(viewer, "p.user_id")}`;
export interface SharedBoard {
  id: string;
  name: string;
  visibility: BoardVisibility;
  /** The look, with nothing private in it. */
  style: BoardStyle;
  tiles: SharedBoardTile[];
  /** The sections that show as a photo, as they do for the owner. */
  folders: string[];
  /** Goals, flow charts and checklists, only when the owner chose to show them. */
  pieces: Piece[];
  /** The owner's own photos, only when they chose to show them. Never the day they were taken. */
  mine: SharedPhoto[];
}

/** A board as visitors get it: only what's still on it, and nothing in its look that names something they can't see. */
export function forVisitors(b: { id: string; name: string; visibility: BoardVisibility; style: BoardStyle }, rows: Record<string, any>[], plans: Piece[], show: (r: Record<string, unknown>) => Activity, own: SharedPhoto[] = []): SharedBoard {
  const s = b.style, hidden = hiddenSections(s);
  const seen = (id: string, theme: string | null) => !isOff(s.off, id) && !(theme && inHidden(s, theme, hidden));
  const all = rows.map((r) => ({ theme: r.b_theme as string }));
  const tiles: SharedBoardTile[] = rows.filter((r) => seen(r.b_id, r.b_theme)).map((r) => ({
    id: r.b_id, title: r.b_title, theme: r.b_theme, state: r.b_state,
    activity: r.id ? show(r) : undefined,
    cover: coverFrom(r),
  }));
  const pieces = plans.filter((p) => seen(p.id, p.section));
  const mine = own.filter((p) => photoShown(s, p, hidden));
  const cards = s.cards.filter((c) => seen(c.id, c.section));
  // Only sections with something in them, and the ones those sit in: an empty one could be a private album.
  const used = new Set([...tiles.map((t) => t.theme), ...pieces.map((p) => p.section), ...mine.map((p) => p.section), ...cards.flatMap((c) => c.section ?? [])].flatMap((k) => pathOf(s.sections, k)));
  const folders = [...used].filter((k) => isFolder(s, k, all, pieces.some((p) => p.section === k) || mine.some((p) => p.section === k)));
  const sections = s.sections.filter((x) => used.has(x.key));
  const ids = new Set([...tiles.map((t) => t.id), ...pieces.map((p) => p.id), ...mine.map((p) => p.id), ...cards.map((c) => c.id), ...folders.map(sectionTileId), sectionTileId(REELS_KEY)]);
  const scopes = new Set(folders.map(freeScope));
  const known = (k: string) => {
    const at = k.indexOf("."), id = at < 0 ? k : k.slice(at + 1);
    return (at < 0 || scopes.has(k.slice(0, at))) && (ids.has(id) || id === TITLE_ID || id === BOARD_ID);
  };
  const keep = <T,>(o: Record<string, T> | undefined) => Object.fromEntries(Object.entries(o ?? {}).filter(([k]) => ids.has(k) || k === "__cover"));
  const { look: _l, plans: _p, pics: _o, ...rest } = s;
  const free = Object.fromEntries(Object.entries(s.free).filter(([k]) => known(k)));
  // Boards arranged by hand: close up the places of anything the owner has there and visitors don't see.
  const ownFolders = [...new Set([...all.map((x) => x.theme), ...s.sections.map((x) => x.key)])].filter((k) => k && isFolder(s, k, all));
  for (const at of [null, ...folders]) {
    const before = placesIn(s, at), scope = at ? `${freeScope(at)}.` : "", own = at ? familyOf(s.sections, at) : null;
    const under = (keys: string[]) => new Set(s.showAll ? [] : keys.filter((k) => k !== at && (s.sections.find((x) => x.key === k)?.parent ?? null) === at).flatMap((k) => [...familyOf(s.sections, k)]));
    const theirOwn = under(ownFolders), tucked = under(folders), on = (theme: string | null, t: Set<string>) => (!own || own.has(theme ?? "")) && !t.has(theme ?? "");
    const saves = tiles.filter((t) => on(t.theme, tucked)), photoCards = cards.filter((c) => c.kind === "photo" && on(c.section, tucked));
    const parts = folders.filter((k) => k !== at && (s.sections.find((x) => x.key === k)?.parent ?? null) === at).map(sectionTileId);
    const pics = mine.filter((p) => (p.section || null) === at).map((p) => p.id);
    const shown = [TITLE_ID, ...saves.map((t) => t.id), ...parts, ...cards.filter((c) => on(c.section, tucked)).map((c) => c.id), ...pieces.filter((p) => (p.section || null) === at).map((p) => p.id), ...pics, ...(!at && tiles.filter((t) => t.cover).length > 1 ? [sectionTileId(REELS_KEY)] : [])]
      .filter((id) => !s.off.includes(scope + id));
    const theirs = new Set([
      ...rows.filter((r) => on(r.b_theme, theirOwn)).map((r) => r.b_id as string), ...ownFolders.map(sectionTileId), ...s.cards.filter((c) => on(c.section, theirOwn)).map((c) => c.id),
      ...Object.keys(before).filter((id) => id.startsWith("bb") || id.startsWith("bp")), // plan pieces and your own photos
    ]);
    const gone = Object.keys(before).filter((id) => theirs.has(id) && !shown.includes(id) && !s.off.includes(scope + id));
    if (!gone.length) continue;
    const closed = closeGaps(before, shown, new Set([...saves.filter((t) => t.cover || t.activity || s.photos[t.id]).map((t) => t.id), ...parts, ...pics, ...photoCards.map((c) => c.id)]), gone);
    for (const [id, q] of Object.entries(closed)) if (scope + id in free) free[scope + id] = q;
  }
  return {
    id: b.id, name: b.name, visibility: b.visibility, tiles, folders, pieces, mine,
    style: {
      ...rest, cards, sections, order: s.order.filter((x) => ids.has(x)), sizes: keep(s.sizes), photos: keep(s.photos), shapes: keep(s.shapes), labels: keep(s.labels), flat: s.flat.filter((k) => used.has(k)),
      off: s.off.filter((x) => x === TITLE_ID || (x.endsWith(`.${TITLE_ID}`) && known(x))), coverId: s.coverId && ids.has(s.coverId) ? s.coverId : null, free,
    },
  };
}

/** A save with its idea and, when it's a post, the post's photo. `where` picks the saves. */
async function visitorRows(viewerId: string, where: string, params: unknown[]): Promise<Record<string, any>[]> {
  const sql = (posts: boolean) => `select a.*, b.id as b_id, b.user_id as b_user, b.title as b_title, b.theme as b_theme, b.state as b_state${posts ? COVER_SQL : ""}
       from board_items b left join activities a on a.id = b.activity_id and a.status = 'published'${posts ? coverJoin(`$${params.length + 1}`) : ""}
      where ${where}`;
  const d = await db();
  return d.query(sql(true), [...params, viewerId]).catch((e) => {
    // Older databases without posts.status: fall back to the board items alone.
    if (!/column|does not exist/i.test(String((e as Error)?.message))) throw e;
    return d.query(sql(false), params);
  });
}

/**
 * Someone's Life Board the way they designed it, if they chose to show it like that. Otherwise null,
 * and visitors get the simple grid (boardForViewer). `trying` is the owner looking at a choice before making it.
 */
export async function designedBoard(ownerId: string, viewerId: string, trying?: { plans: boolean; pics?: boolean }): Promise<SharedBoard | null> {
  if (trying ? ownerId !== viewerId : !(await mayView(viewerId, ownerId))) return null;
  const { available, style } = await getBoardStyle(ownerId);
  if (!trying && !style.look) return null;
  if (!available) return null;
  return drawn(ownerId, viewerId, style, trying ? trying.plans : !!style.plans, trying ? !!trying.pics : !!style.pics);
}

/**
 * The same, for someone with the public link who may not have an account. Only while the board is open to
 * everyone: on a board shared with friends, or one never set to show its design, the link stays a simple grid.
 */
export async function linkedBoard(ownerId: string, viewerId: string | null): Promise<SharedBoard | null> {
  if (viewerId && !(await mayView(viewerId, ownerId))) return null;
  const [{ visibility }, { available, style }] = await Promise.all([getBoardVisibility(ownerId), getBoardStyle(ownerId)]);
  return available && style.look && visibility === "public" ? drawn(ownerId, viewerId ?? "guest", style, !!style.plans, !!style.pics) : null;
}

async function drawn(ownerId: string, viewerId: string, style: BoardStyle, showPlans: boolean, showPics: boolean): Promise<SharedBoard | null> {
  const [u] = await (await db()).query("select name, board_visibility from users where id = $1", [ownerId]);
  if (!u) return null;
  const rows = await visitorRows(viewerId, "b.user_id = $1 order by b.updated_at desc limit 300", [ownerId]);
  const plans = showPlans ? await visitorPieces(ownerId, null, rows) : [], own = showPics ? await visitorPhotos(ownerId, null) : [];
  const first = String(u.name ?? "").trim().split(/\s+/)[0];
  return forVisitors({ id: "main", name: first ? `${first}'s Life Board` : "Life Board", visibility: cleanVis(u.board_visibility) ?? "private", style }, rows, plans, await listed(), own);
}
const visitorPieces = async (ownerId: string, boardId: string | null, rows: Record<string, any>[]) => (await import("./boardBlocks")).piecesForVisitors(ownerId, boardId, new Set(rows.map((r) => r.b_id as string)));
const visitorPhotos = async (ownerId: string, boardId: string | null) => (await (await import("./boardPhotos")).photosForVisitors(ownerId, boardId));

/** One of your own boards as others would see it with this choice. */
export async function previewBoard(userId: string, id: string | null, plans: boolean, pics = false): Promise<SharedBoard> {
  const b = id ? (await mine(userId, id), (await boardsForViewer(userId, userId, { id, plans, pics })).find((x) => x.id === id)) : await designedBoard(userId, userId, { plans, pics });
  if (!b) throw notSwitchedOn();
  return b;
}

/** Someone's other boards that this viewer may see (never their personal board: that has its own setting). */
export async function boardsForViewer(ownerId: string, viewerId: string, trying?: { id: string; plans: boolean; pics?: boolean }): Promise<SharedBoard[]> {
  let rows;
  try {
    rows = await (await db()).query(
      `select lb.* from life_boards lb
        where lb.user_id = $2
          and (lb.user_id = $1 or ($1 <> 'guest' and ${notBlockedSql("$1", "lb.user_id")}
               and (lb.visibility = 'public' or (lb.visibility = 'friends' and ${mutualSql("$1", "lb.user_id")}))))
        order by lb.updated_at desc`,
      [viewerId, ownerId],
    );
  } catch (e) {
    if (missingTable(e)) return [];
    throw e;
  }
  return asSeen((await withEditors(rows.map((r) => toBoard(r, viewerId)))).filter((b) => ownerId === viewerId || b.visibility !== "private"), viewerId, trying);
}

/** One of someone's other boards, for a person with its public link who may not have an account. Only while it's open to everyone. */
export async function linkedOther(ownerId: string, boardId: string, viewerId: string | null): Promise<SharedBoard | null> {
  const viewer = viewerId ?? "guest";
  const rows = await (await db()).query(`${BOARD_SELECT} where lb.id = $3 and lb.user_id = $2 and lb.visibility = 'public' and (lb.user_id = $1 or ${notBlockedSql("$1", "lb.user_id")})`, [viewer, ownerId, boardId])
    .catch((e) => { if (missingTable(e)) return []; throw e; });
  const boards = (await withEditors(rows.map((r) => toBoard(r, viewer)))).filter((b) => !b.style.album);
  return (await asSeen(boards, viewer))[0] ?? null;
}

async function asSeen(boards: LifeBoard[], viewerId: string, trying?: { id: string; plans: boolean; pics?: boolean }): Promise<SharedBoard[]> {
  if (!boards.length) return [];
  const all = [...new Set(boards.flatMap((b) => b.itemIds))];
  const byId = new Map((all.length ? await visitorRows(viewerId, "b.id = any($1)", [all]) : []).map((r) => [r.b_id as string, r]));
  const show = await listed();
  return Promise.all(boards.map(async (b) => {
    // Only saves of the owner and the people editing it with them.
    const people = new Set([b.owner.id, ...b.editors.map((e) => e.id)]);
    const here = b.itemIds.flatMap((x) => byId.get(x) ?? []).filter((r) => people.has(r.b_user));
    const plans = trying?.id === b.id ? trying.plans : b.style.plans, pics = trying?.id === b.id ? trying.pics : b.style.pics;
    // Plans and photos are the owner's own: a friend's never show, even on a board made together.
    return forVisitors(b, here, plans ? await visitorPieces(b.owner.id, b.id, here) : [], show, pics && !b.style.album ? await visitorPhotos(b.owner.id, b.id) : []);
  }));
}

/** Your own uploads used on your other boards, so they can be removed with the account. */
export async function boardUploads(userId: string): Promise<BoardStyle[]> {
  return (await listBoards(userId)).boards.filter((b) => b.role === "owner").map((b) => b.style);
}
