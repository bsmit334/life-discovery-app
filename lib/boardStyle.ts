// Saves how each person's Life Board looks. Private: every call takes the owner's userId and
// only reads or writes that user's row. Online the table arrives with supabase/010_board_styles.sql;
// until then reads say available: false and the board keeps the look on the device.
import { db, now } from "./db";
import { keepNotes } from "./photoNoteKinds";
import { cleanStyle, DEFAULT_STYLE, type BoardStyle } from "./boardTheme";

const missingTable = (e: unknown) => /does not exist|undefined_table|42P01/i.test(String((e as { message?: string })?.message ?? "") + String((e as { code?: string })?.code ?? ""));

export async function getBoardStyle(userId: string): Promise<{ available: boolean; style: BoardStyle }> {
  try {
    const [row] = await (await db()).query("select style from board_styles where user_id = $1", [userId]);
    const raw = row ? (typeof row.style === "string" ? JSON.parse(row.style) : row.style) : {};
    return { available: true, style: cleanStyle(raw) };
  } catch (e) {
    if (missingTable(e)) return { available: false, style: DEFAULT_STYLE };
    throw e;
  }
}

/** What others see of a board: its design (your Life Board only), the goals and plans on it, and your own photos. */
export interface Shown { look: boolean; plans: boolean; pics?: boolean }
/** A look, with what others may see of it taken from somewhere else. */
export function withShown(style: BoardStyle, from: { look?: boolean; plans?: boolean; pics?: boolean }): BoardStyle {
  const { look: _l, plans: _p, pics: _o, ...rest } = style;
  return { ...rest, ...(from.look ? { look: true as const } : {}), ...(from.plans ? { plans: true as const } : {}), ...(from.pics ? { pics: true as const } : {}) };
}
export async function setShown(userId: string, shown: Shown): Promise<void> {
  const cur = await getBoardStyle(userId);
  if (!cur.available) return;
  await (await db()).query(
    `insert into board_styles (user_id, style, updated_at) values ($1, $2::jsonb, $3) on conflict (user_id) do update set style = ${keepNotes("excluded.style", "board_styles.style")}`,
    [userId, JSON.stringify(withShown(cur.style, { look: shown.look, plans: shown.look && shown.plans, pics: shown.look && shown.pics })), now()],
  );
}

/** Merges the changed fields into the saved style. */
export async function saveBoardStyle(userId: string, patch: unknown): Promise<{ available: boolean; style: BoardStyle }> {
  const cur = await getBoardStyle(userId);
  if (!cur.available) return { available: false, style: cleanStyle(patch, cur.style) };
  // What others get to see is only changed from "Who can see it", never by saving how the board looks.
  const style = withShown(cleanStyle(patch, cur.style), cur.style);
  await (await db()).query(
    `insert into board_styles (user_id, style, updated_at) values ($1, $2::jsonb, $3) on conflict (user_id) do update set style = ${keepNotes("excluded.style", "board_styles.style")}, updated_at = excluded.updated_at`,
    [userId, JSON.stringify(style), now()],
  );
  return { available: true, style };
}

export interface LibraryPhoto { url: string; large: string; category: string }

/** Photos already in the app, for picking a board or tile cover. Unsplash only (free licence). */
export async function photoLibrary(): Promise<LibraryPhoto[]> {
  const rows = await (await db()).query(
    `select distinct on (split_part(media->>'url', '?', 1)) category, media->>'url' as url, coalesce(media->>'large', media->>'url') as large
       from activities where status = 'published' and media->>'url' like 'https://images.unsplash.com/%' order by split_part(media->>'url', '?', 1) limit 400`,
  );
  return rows.map((r) => ({ url: r.url, large: r.large, category: r.category }));
}

/** Your own uploads used on your board (tile photos, cover, background), so they can be removed with the account. */
export function ownUploadsIn(style: BoardStyle, userId: string): string[] {
  const id = userId.replace(/[^a-z0-9_]/gi, "");
  const re = new RegExp(`(u/${id}/[a-f0-9]{24}\\.(?:jpg|png|webp|gif))$`);
  return [...new Set([...Object.values(style.photos), style.bgPhoto ?? "", ...(style.cards ?? []).map((c) => c.photo ?? "")].map((u) => u.match(re)?.[1]).filter((p): p is string => !!p))];
}
