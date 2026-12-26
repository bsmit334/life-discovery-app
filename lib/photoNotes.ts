// Notes on single photos of a board. They sit beside the board's look in the same row ("notes" in
// style), but cleanStyle never reads them, so nothing that shows a board to other people can pass
// them on. Only listNotes gives them out: to you, and to the people who edit that board with you.
import { db, now } from "./db";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { reach } from "./boards";
import { readPhotoInfo } from "./boardPhotos";
import { notBlockedSql } from "./going";
import { NOTE_MAX, type PhotoNote } from "./photoNoteKinds";

const MAX_NOTES = 1000;
const ID = /^[A-Za-z0-9_-]{1,64}$/;
type Row = Record<string, { text: string; by: string }>;
const parse = (v: unknown): Row => (typeof v === "string" ? JSON.parse(v) : v) ?? {};
const clean = (v: unknown) => (typeof v === "string" ? v.replace(/\r\n?/g, "\n").replace(/\n{3,}/g, "\n\n").trim().slice(0, NOTE_MAX) : "");

async function raw(userId: string, boardId: string | null): Promise<Row> {
  try {
    const [r] = await (await db()).query(boardId ? "select style->'notes' as notes from life_boards where id = $1" : "select style->'notes' as notes from board_styles where user_id = $1", [boardId ?? userId]);
    return parse(r?.notes);
  } catch (e) {
    if (missingTable(e)) return {};
    throw e;
  }
}

/** The notes on the pieces you can see. `seen` holds their ids: a note on a photo a friend keeps to themselves isn't given to you. */
export async function listNotes(userId: string, boardId: string | null, seen: string[]): Promise<Record<string, PhotoNote>> {
  if (boardId) await reach(userId, boardId);
  const all = await raw(userId, boardId), may = new Set(seen);
  const mine = Object.entries(all).filter(([id]) => may.has(id));
  const others = [...new Set(mine.map(([, n]) => n.by).filter((x) => x && x !== userId))];
  const rows = others.length ? await (await db()).query(`select u.id, u.name, ${notBlockedSql("$1", "u.id")} as open from users u where u.id = any($2)`, [userId, others]) : [];
  const who = new Map(rows.map((r) => [r.id as string, r]));
  return Object.fromEntries(mine.filter(([, n]) => who.get(n.by)?.open !== false).map(([id, n]) => [id, { text: n.text, ...(who.has(n.by) ? { by: String(who.get(n.by)!.name).split(" ")[0] } : {}) }]));
}

/** Writes, changes or (when it's empty) removes the note on one photo. One statement, so two people writing on different photos never undo each other. */
export async function saveNote(userId: string, input: Record<string, unknown>): Promise<{ note: PhotoNote | null }> {
  const boardId = typeof input.boardId === "string" && input.boardId ? input.boardId : null, id = String(input.id ?? ""), text = clean(input.text);
  if (!ID.test(id)) throw new AppError(400, "That photo isn't here any more.");
  if (boardId) await reach(userId, boardId);
  if (/^bp/.test(id)) await readPhotoInfo(userId, id);
  const d = await db();
  const table = boardId ? "life_boards" : "board_styles", key = boardId ? "id" : "user_id", at = boardId ?? userId;
  try {
    if (!text) {
      await d.query(`update ${table} set style = style #- array['notes', $2::text] where ${key} = $1`, [at, id]);
      return { note: null };
    }
    const have = await raw(userId, boardId);
    if (!have[id] && Object.keys(have).length >= MAX_NOTES) throw new AppError(400, `A board holds up to ${MAX_NOTES} notes. Remove a few first.`);
    if (!boardId) await d.query("insert into board_styles (user_id, style, updated_at) values ($1, '{}'::jsonb, $2) on conflict (user_id) do nothing", [userId, now()]);
    await d.query(`update ${table} set style = style || jsonb_build_object('notes', coalesce(style->'notes', '{}'::jsonb) || jsonb_build_object($2::text, $3::jsonb)) where ${key} = $1`, [at, id, JSON.stringify({ text, by: userId })]);
    return { note: { text } };
  } catch (e) {
    if (missingTable(e)) throw notSwitchedOn();
    throw e;
  }
}

/** A photo that goes back to its owner's own board takes its note along, unless they already have one on it. Call it before the photo moves. */
export async function bringNotesHome(boardId: string, only: { userId?: string; photoId?: string } = {}): Promise<void> {
  const d = await db();
  const rows = await d.query(
    `select p.user_id, jsonb_object_agg(p.id, b.style->'notes'->p.id) as notes from board_photos p join life_boards b on b.id = p.board_id
      where p.board_id = $1 and b.style->'notes'->p.id is not null and ($2::text is null or p.user_id = $2) and ($3::text is null or p.id = $3) group by p.user_id`,
    [boardId, only.userId ?? null, only.photoId ?? null]);
  for (const r of rows) await addNotes(r.user_id, parse(r.notes));
}

/** A separate board became a section of your Life Board: the notes on it come along. */
export async function foldNotes(userId: string, boardId: string): Promise<void> {
  await addNotes(userId, await raw(userId, boardId));
}

async function addNotes(userId: string, notes: Row): Promise<void> {
  if (!Object.keys(notes).length) return;
  await (await db()).query(
    `insert into board_styles (user_id, style, updated_at) values ($1, jsonb_build_object('notes', $2::jsonb), $3)
      on conflict (user_id) do update set style = board_styles.style || jsonb_build_object('notes', $2::jsonb || coalesce(board_styles.style->'notes', '{}'::jsonb))`, [userId, JSON.stringify(notes), now()]);
}

/** Everything you wrote on photos, for your data download. */
export async function exportNotes(userId: string): Promise<{ boardId: string | null; photo: string; text: string }[]> {
  const out = Object.entries(await raw(userId, null)).map(([photo, n]) => ({ boardId: null as string | null, photo, text: n.text }));
  try {
    const rows = await (await db()).query("select b.id, e.key as photo, e.value->>'text' as text from life_boards b, jsonb_each(coalesce(b.style->'notes', '{}'::jsonb)) e where e.value->>'by' = $1", [userId]);
    return [...out, ...rows.map((r) => ({ boardId: r.id as string, photo: r.photo as string, text: r.text as string }))];
  } catch (e) {
    if (missingTable(e)) return out;
    throw e;
  }
}

/** Takes what someone wrote off their friends' boards, when their account is deleted. */
export async function forgetNotes(userId: string): Promise<void> {
  try {
    await (await db()).query(
      `update life_boards b set style = jsonb_set(b.style, '{notes}', (select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb) from jsonb_each(b.style->'notes') e where e.value->>'by' is distinct from $1))
        where exists (select 1 from jsonb_each(coalesce(b.style->'notes', '{}'::jsonb)) x where x.value->>'by' = $1)`, [userId]);
  } catch (e) {
    if (!missingTable(e)) throw e;
  }
}
