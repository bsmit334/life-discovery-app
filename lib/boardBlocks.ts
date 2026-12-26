// Saves the plan pieces on a Life Board (see lib/boardPieces.ts for what they are). Private by
// default: a piece is only ever read by the person who made it, or, when they turn on sharing for
// it, by the people editing that board with them. Nothing here is part of what visitors, profiles
// or share links get. Online the table arrives with supabase/030_board_blocks.sql; until then
// reads say available: false and the board shows no plan pieces.
import { db, newId, now } from "./db";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { sectionKey } from "./boardTheme";
import { cleanPiece, PIECE_KINDS, type Piece, type PieceKind } from "./boardPieces";
import { pieceForVisitors, SHOWN_PIECES } from "./boardView";
import { reach } from "./boards";
import { ownPiece } from "./ownGuides";
import { isBook } from "./bookKinds";
import { settleBook } from "./bookServer";

export const MAX_PIECES = 2000;
const MAX_BYTES = 120_000;
/** A cookbook or a long list holds many small things. */
const MAX_BOOK_BYTES = 300_000;

const parse = (v: unknown) => (typeof v === "string" ? JSON.parse(v) : v);
const toPiece = (r: Record<string, any>, userId: string): Piece => ({
  id: r.id, kind: r.kind, data: parse(r.data), boardId: r.board_id ?? null, section: r.section, position: Number(r.position),
  shared: !!r.shared, mine: r.user_id === userId, ...(r.user_id === userId ? {} : { by: r.by_name ?? "" }), updatedAt: new Date(r.updated_at).toISOString(),
}) as Piece;
const isKind = (k: unknown): k is PieceKind => typeof k === "string" && Object.prototype.hasOwnProperty.call(PIECE_KINDS, k);

/** The pieces on your personal board (boardId null) or on a board you own or edit. */
export async function listPieces(userId: string, boardId: string | null): Promise<{ available: boolean; pieces: Piece[] }> {
  const d = await db();
  if (boardId) await reach(userId, boardId);
  try {
    const rows = boardId
      ? await d.query(
        `select b.*, u.name as by_name from board_blocks b join users u on u.id = b.user_id
          where b.board_id = $2 and (b.user_id = $1 or (b.shared and (
            exists (select 1 from life_boards lb where lb.id = b.board_id and lb.user_id = b.user_id)
            or exists (select 1 from life_board_members m where m.board_id = b.board_id and m.user_id = b.user_id))))
          order by b.position, b.created_at`, [userId, boardId])
      : await d.query("select * from board_blocks where user_id = $1 and board_id is null order by position, created_at", [userId]);
    return { available: true, pieces: rows.map((r) => toPiece(r, userId)) };
  } catch (e) {
    if (missingTable(e)) return { available: false, pieces: [] };
    throw e;
  }
}

/** Whether something with this address is already on your board, so buttons can say so. */
/** The goals, flow charts and checklists on one of someone's boards, cut down to what a visitor may see. Only for boards whose owner chose to show them. */
export async function piecesForVisitors(ownerId: string, boardId: string | null, saves: Set<string>): Promise<Piece[]> {
  try {
    const rows = await (await db()).query(
      `select * from board_blocks where user_id = $1 and ${boardId ? "board_id = $3" : "board_id is null"} and kind = any($2) order by position, created_at`,
      [ownerId, [...SHOWN_PIECES], ...(boardId ? [boardId] : [])],
    );
    return rows.flatMap((r) => pieceForVisitors(toPiece(r, ownerId), saves) ?? []);
  } catch (e) {
    if (missingTable(e)) return [];
    throw e;
  }
}

/** Your own goals, flow charts and checklists on each of your boards (null: your Life Board). */
export async function shownPieces(userId: string): Promise<Map<string | null, string[]>> {
  const out = new Map<string | null, string[]>();
  try {
    for (const r of await (await db()).query("select id, board_id from board_blocks where user_id = $1 and kind = any($2)", [userId, [...SHOWN_PIECES]])) {
      const k = (r.board_id as string | null) ?? null;
      out.set(k, [...(out.get(k) ?? []), r.id]);
    }
  } catch (e) {
    if (!missingTable(e)) throw e;
  }
  return out;
}

export async function onMyBoard(userId: string, path: string): Promise<boolean> {
  try {
    const rows = await (await db()).query("select 1 from board_blocks where user_id = $1 and kind = 'booking' and right(data->>'link', length($2)) = $2 limit 1", [userId, path]);
    return rows.length > 0;
  } catch (e) {
    if (missingTable(e)) return false;
    throw e;
  }
}

async function checked(userId: string, kind: PieceKind, data: unknown, boardId: string | null, editor = userId, before: unknown = null) {
  let clean = cleanPiece(kind, data);
  if ("error" in clean) throw new AppError(400, clean.error as string);
  if (kind === "board") {
    const to = (clean as { boardId: string }).boardId;
    if (to === boardId) throw new AppError(400, "A board can't sit inside itself.");
    await reach(userId, to);
  }
  if (kind === "recipe" || kind === "program") clean = await ownPiece(userId, kind, (clean as { guideId: string }).guideId);
  if (isBook(kind)) clean = (await settleBook(editor, kind, clean as Parameters<typeof settleBook>[2], before as Parameters<typeof settleBook>[3])) as typeof clean;
  const json = JSON.stringify(clean);
  if (isBook(kind) && Buffer.byteLength(json) > MAX_BOOK_BYTES) throw new AppError(400, "This is full. Start a second one, or shorten some notes.");
  if (!isBook(kind) && Buffer.byteLength(json) > MAX_BYTES) throw new AppError(400, "That's too big for one piece. Split it into two.");
  return json;
}

export async function addPiece(userId: string, input: Record<string, unknown>): Promise<Piece> {
  if (!isKind(input.kind)) throw new AppError(400, "Pick what to add.");
  const boardId = typeof input.boardId === "string" && input.boardId ? input.boardId : null;
  if (boardId) await reach(userId, boardId);
  const json = await checked(userId, input.kind, input.data, boardId);
  const d = await db();
  try {
    // The same recipe or plan sits on a board once, however often the button is pressed.
    if (input.kind === "recipe" || input.kind === "program") {
      const [there] = await d.query("select * from board_blocks where user_id = $1 and kind = $2 and data->>'guideId' = $3 and board_id is not distinct from $4", [userId, input.kind, JSON.parse(json).guideId, boardId]);
      if (there) return toPiece(there, userId);
    }
    const [{ n, last }] = await d.query("select count(*)::int as n, coalesce(max(position), 0) as last from board_blocks where user_id = $1", [userId]);
    if (n >= MAX_PIECES) throw new AppError(400, `You can have up to ${MAX_PIECES} plan pieces. Remove one you're done with first.`);
    const [row] = await d.query(
      `insert into board_blocks (id, user_id, board_id, section, kind, data, position, shared, created_at, updated_at)
       values ($1, $2, $3, $4, $5, $6::jsonb, $7, $8, $9, $9) returning *`,
      [newId("bb"), userId, boardId, sectionKey(String(input.section ?? "")), input.kind, json, Number(last) + 1, !!boardId && input.shared === true && input.kind !== "journal", now()],
    );
    return toPiece(row, userId);
  } catch (e) {
    // A newer kind of piece also waits for its database update.
    if (missingTable(e) || (e as { code?: string }).code === "23514") throw notSwitchedOn();
    throw e;
  }
}

/** A piece you made, or one shared with you on a board you still edit. */
export async function reachPiece(userId: string, id: string): Promise<Record<string, any>> {
  let row;
  try {
    [row] = await (await db()).query("select b.*, u.name as by_name from board_blocks b join users u on u.id = b.user_id where b.id = $1", [id]);
  } catch (e) {
    if (missingTable(e)) throw notSwitchedOn();
    throw e;
  }
  const gone = new AppError(404, "That isn't on your board any more.");
  if (!row) throw gone;
  if (row.user_id === userId) return row;
  if (!row.shared || !row.board_id) throw gone;
  await reach(userId, row.board_id).catch(() => { throw gone; });
  return row;
}

/**
 * Change a piece. Friends it's shared with can change what's in it; only the person who made it
 * can move it, share it or stop sharing it. base is the updatedAt the change was made on, so two
 * people editing at once can't silently wipe out each other's work.
 */
export async function updatePiece(userId: string, id: string, input: Record<string, unknown>): Promise<Piece> {
  const row = await reachPiece(userId, id);
  const mine = row.user_id === userId;
  if (!mine && (input.section !== undefined || input.shared !== undefined || input.position !== undefined)) throw new AppError(403, "Only the person who made this can move or share it.");
  const json = input.data !== undefined ? await checked(row.user_id, row.kind, input.data, row.board_id, userId, parse(row.data)) : JSON.stringify(parse(row.data));
  const section = input.section !== undefined ? sectionKey(String(input.section)) : row.section;
  const shared = input.shared !== undefined ? input.shared === true && !!row.board_id && row.kind !== "journal" : row.shared;
  const position = typeof input.position === "number" && Number.isFinite(input.position) ? input.position : Number(row.position);
  const base = typeof input.base === "string" ? input.base : new Date(row.updated_at).toISOString();
  // Always later than the version it replaces, so each version has its own time.
  const at = new Date(Math.max(Date.now(), new Date(row.updated_at).getTime() + 1)).toISOString();
  const [saved] = await (await db()).query(
    "update board_blocks set data = $2::jsonb, section = $3, shared = $4, position = $5, updated_at = $6 where id = $1 and updated_at = $7 returning *",
    [id, json, section, shared, position, at, base],
  ).catch((e) => { if (/invalid input syntax/i.test(String(e?.message))) return []; throw e; });
  if (!saved) throw new AppError(409, "This changed somewhere else a moment ago. Here's the latest version, so make your change again.");
  return toPiece({ ...saved, by_name: row.by_name }, userId);
}

export async function removePiece(userId: string, id: string): Promise<{ ok: true }> {
  const row = await reachPiece(userId, id);
  if (row.user_id !== userId) throw new AppError(403, "Only the person who made this can remove it.");
  if (row.kind === "journal") await (await import("./journalStore")).clearJournal(userId, id);
  await (await db()).query("delete from board_blocks where id = $1 and user_id = $2", [id, userId]);
  return { ok: true };
}

/** When someone leaves a board (or it's deleted), their pieces go back to their own personal board, private again. */
export async function bringPiecesHome(boardId: string, userId?: string): Promise<void> {
  try {
    await (await db()).query(`update board_blocks set board_id = null, shared = false where board_id = $1 ${userId ? "and user_id = $2" : ""}`, userId ? [boardId, userId] : [boardId]);
  } catch (e) {
    if (!missingTable(e)) throw e;
  }
}

export async function exportPieces(userId: string) {
  try {
    return (await (await db()).query("select kind, board_id, section, data, shared, created_at, updated_at from board_blocks where user_id = $1 order by created_at", [userId]))
      .map((r) => ({ kind: r.kind, boardId: r.board_id, section: r.section, data: parse(r.data), shared: r.shared, createdAt: r.created_at, updatedAt: r.updated_at }));
  } catch (e) {
    if (missingTable(e)) return [];
    throw e;
  }
}
