// More than one Life Board. Your personal board (every save, private by default) stays as it is;
// on top of it you can make other boards, each with its own name, look, words and photos, and its
// own audience: only you, friends (mutual follows) or everyone signed in. A board shows things you
// already saved: adding to a board never copies or shares anything else. Visitors see titles,
// photos and your words only, never notes, goals, dates or your Journey.
// Online the table arrives with supabase/020_life_boards.sql; until then boards say available: false.
import { db, newId, now } from "./db";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { cleanStyle, DEFAULT_STYLE, type BoardStyle } from "./boardTheme";
import { BOARD_VISIBILITIES, type BoardVisibility } from "./sharing";
import { mutualSql, notBlockedSql } from "./going";
import { toActivity } from "./repo";
import type { Activity, BoardState } from "./types";

export const MAX_BOARDS = 20;
export const MAX_BOARD_ITEMS = 300;

export interface LifeBoard {
  id: string;
  name: string;
  visibility: BoardVisibility;
  style: BoardStyle;
  itemIds: string[];
  updatedAt: string;
}

const parse = (v: unknown) => (typeof v === "string" ? JSON.parse(v) : v);
const toBoard = (r: Record<string, any>): LifeBoard => ({
  id: r.id,
  name: r.name,
  visibility: (BOARD_VISIBILITIES as readonly string[]).includes(r.visibility) ? r.visibility : "private",
  style: cleanStyle(parse(r.style) ?? {}),
  itemIds: (parse(r.item_ids) as unknown[] ?? []).filter((x): x is string => typeof x === "string"),
  updatedAt: new Date(r.updated_at).toISOString(),
});
const cleanName = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, 60) : "");
const cleanVis = (v: unknown): BoardVisibility | null => ((BOARD_VISIBILITIES as readonly string[]).includes(v as string) ? (v as BoardVisibility) : null);

export async function listBoards(userId: string): Promise<{ available: boolean; boards: LifeBoard[] }> {
  try {
    const rows = await (await db()).query("select * from life_boards where user_id = $1 order by created_at", [userId]);
    return { available: true, boards: rows.map(toBoard) };
  } catch (e) {
    if (missingTable(e)) return { available: false, boards: [] };
    throw e;
  }
}

async function mine(userId: string, id: string): Promise<LifeBoard> {
  let rows;
  try {
    rows = await (await db()).query("select * from life_boards where id = $1 and user_id = $2", [id, userId]);
  } catch (e) {
    if (missingTable(e)) throw notSwitchedOn();
    throw e;
  }
  if (!rows[0]) throw new AppError(404, "That board isn't yours or doesn't exist.");
  return toBoard(rows[0]);
}

export async function createBoard(userId: string, input: { name?: unknown; visibility?: unknown; itemIds?: unknown }): Promise<LifeBoard> {
  const name = cleanName(input.name);
  if (!name) throw new AppError(400, "Give your board a name.");
  const visibility = cleanVis(input.visibility) ?? "private";
  const d = await db();
  try {
    const [{ n }] = await d.query("select count(*)::int as n from life_boards where user_id = $1", [userId]);
    if (n >= MAX_BOARDS) throw new AppError(400, `You can have up to ${MAX_BOARDS} boards.`);
  } catch (e) {
    if (missingTable(e)) throw notSwitchedOn();
    throw e;
  }
  const itemIds = await ownItems(userId, Array.isArray(input.itemIds) ? input.itemIds : []);
  const id = newId("lb");
  const at = now();
  await d.query(
    "insert into life_boards (id, user_id, name, visibility, style, item_ids, created_at, updated_at) values ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7, $7)",
    [id, userId, name, visibility, JSON.stringify({ ...DEFAULT_STYLE, title: name }), JSON.stringify(itemIds), at],
  );
  return mine(userId, id);
}

/** Only ids of the owner's own saves get onto a board. */
async function ownItems(userId: string, ids: unknown[]): Promise<string[]> {
  const want = [...new Set(ids.filter((x): x is string => typeof x === "string" && /^[A-Za-z0-9_-]{1,64}$/.test(x)))].slice(0, MAX_BOARD_ITEMS);
  if (!want.length) return [];
  const rows = await (await db()).query("select id from board_items where user_id = $1", [userId]);
  const have = new Set(rows.map((r) => r.id as string));
  return want.filter((x) => have.has(x));
}

/** Rename, change who can see it, change its look, or add and remove saves. */
export async function updateBoard(userId: string, id: string, input: Record<string, unknown>): Promise<LifeBoard> {
  const cur = await mine(userId, id);
  const name = input.name !== undefined ? cleanName(input.name) || cur.name : cur.name;
  const visibility = input.visibility !== undefined ? cleanVis(input.visibility) ?? cur.visibility : cur.visibility;
  const style = input.style !== undefined ? cleanStyle(input.style, cur.style) : cur.style;
  let itemIds = cur.itemIds;
  if (Array.isArray(input.itemIds)) itemIds = await ownItems(userId, input.itemIds);
  if (typeof input.add === "string") {
    const [ok] = await ownItems(userId, [input.add]);
    if (!ok) throw new AppError(404, "That isn't on your board.");
    if (!itemIds.includes(ok)) {
      if (itemIds.length >= MAX_BOARD_ITEMS) throw new AppError(400, `A board holds up to ${MAX_BOARD_ITEMS} saves.`);
      itemIds = [ok, ...itemIds];
    }
  }
  if (typeof input.remove === "string") itemIds = itemIds.filter((x) => x !== input.remove);
  await (await db()).query(
    "update life_boards set name = $3, visibility = $4, style = $5::jsonb, item_ids = $6::jsonb, updated_at = $7 where id = $1 and user_id = $2",
    [id, userId, name, visibility, JSON.stringify(style), JSON.stringify(itemIds), now()],
  );
  return { ...cur, name, visibility, style, itemIds, updatedAt: now() };
}

export async function deleteBoard(userId: string, id: string): Promise<{ ok: true }> {
  await mine(userId, id);
  await (await db()).query("delete from life_boards where id = $1 and user_id = $2", [id, userId]);
  return { ok: true };
}

/** When a save is removed from your board, it leaves your other boards too. */
export async function dropFromBoards(userId: string, itemId: string): Promise<void> {
  try {
    const { boards } = await listBoards(userId);
    for (const b of boards.filter((x) => x.itemIds.includes(itemId))) {
      await (await db()).query("update life_boards set item_ids = $3::jsonb where id = $1 and user_id = $2", [b.id, userId, JSON.stringify(b.itemIds.filter((x) => x !== itemId))]);
    }
  } catch (e) {
    if (!missingTable(e)) throw e;
  }
}

// ---------- what other people see ----------

export interface SharedBoardTile { id: string; title: string; theme: string; state: BoardState; activity?: Activity; photo?: string }
export interface SharedBoard {
  id: string;
  name: string;
  visibility: BoardVisibility;
  /** The look, with nothing private in it. */
  style: BoardStyle;
  tiles: SharedBoardTile[];
}

/** The look of a board as visitors get it: the layout and your words, without anything about saves they can't see. */
function publicStyle(s: BoardStyle, ids: Set<string>): BoardStyle {
  const keep = <T,>(o: Record<string, T>) => Object.fromEntries(Object.entries(o).filter(([k]) => ids.has(k) || k === "__cover"));
  return { ...s, order: s.order.filter((x) => ids.has(x) || x.startsWith("c_")), sizes: keep(s.sizes), photos: keep(s.photos), shapes: keep(s.shapes ?? {}), coverId: s.coverId && ids.has(s.coverId) ? s.coverId : null, free: {} };
}

/** Someone's other boards that this viewer may see (never their personal board: that has its own setting). */
export async function boardsForViewer(ownerId: string, viewerId: string): Promise<SharedBoard[]> {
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
  const boards = rows.map(toBoard).filter((b) => ownerId === viewerId || b.visibility !== "private");
  if (!boards.length) return [];
  const all = [...new Set(boards.flatMap((b) => b.itemIds))];
  const items = all.length
    ? await (await db()).query(
        `select a.*, b.id as b_id, b.title as b_title, b.theme as b_theme, b.state as b_state, p.media_url as p_url, p.media_kind as p_kind
           from board_items b
           left join activities a on a.id = b.activity_id and a.status = 'published'
           left join posts p on p.id = b.post_id and p.status = 'published'
          where b.user_id = $1`,
        [ownerId],
      ).catch(async (e) => {
        // Older databases without posts.status: fall back to the board items alone.
        if (!/column|does not exist/i.test(String((e as Error)?.message))) throw e;
        return (await db()).query(
          `select a.*, b.id as b_id, b.title as b_title, b.theme as b_theme, b.state as b_state from board_items b
             left join activities a on a.id = b.activity_id and a.status = 'published' where b.user_id = $1`,
          [ownerId],
        );
      })
    : [];
  const byId = new Map(items.map((r) => [r.b_id as string, r]));
  return boards.map((b) => {
    const tiles = b.itemIds.map((x) => byId.get(x)).filter(Boolean).map((r) => ({
      id: r!.b_id,
      title: r!.b_title,
      theme: r!.b_theme,
      state: r!.b_state,
      activity: r!.id ? toActivity(r!) : undefined,
      photo: r!.p_kind === "image" ? r!.p_url : undefined,
    }));
    return { id: b.id, name: b.name, visibility: b.visibility, style: publicStyle(b.style, new Set(tiles.map((t) => t.id))), tiles };
  });
}

/** Your own uploads used on your other boards, so they can be removed with the account. */
export async function boardUploads(userId: string): Promise<BoardStyle[]> {
  return (await listBoards(userId)).boards.map((b) => b.style);
}
