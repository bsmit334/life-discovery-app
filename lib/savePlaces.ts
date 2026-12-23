// Where a save goes: your Life Board, one of the boards inside it, and any other boards you can add to.
// Every save is yours and lives once; boards only point at it. "Not on my Life Board" is the same as
// taking it off there, so other people stop seeing it there too.
import { db } from "./db";
import { AppError } from "./errors";
import { createBoard, listBoards, updateBoard, MAX_BOARD_ITEMS, MAX_BOARDS } from "./boards";
import { getBoardStyle, saveBoardStyle } from "./boardStyle";
import { isOff, REELS_KEY, SECTION_PRESETS, sectionKey, type BoardStyle } from "./boardTheme";
import { freeScope } from "./freeBoard";
import type { BoardVisibility } from "./sharing";
import { deleteBoardItem, listBoard, saveToBoard, updateBoardItem } from "./services";
import { savePost } from "./social";
import { CATEGORY_LABELS, type BoardItem } from "./types";

/** What's being saved: an idea or place, a post, or something already on your board. */
export interface SaveTarget { activityId?: string; postId?: string; itemId?: string }
export interface SavePlaces {
  itemId: string | null;
  /** Something would be lost if the save went: your notes, date or place. */
  hasDetail: boolean;
  main: boolean;
  /** The board inside your Life Board it sits in, or null for the board itself. */
  section: string | null;
  sections: { key: string; name: string }[];
  boards: { id: string; name: string; on: boolean; owner: string | null; people: number; visibility: BoardVisibility; full: boolean }[];
  /** Separate boards are switched on, and there's room for another. */
  canMake: boolean;
}
const LOOSE = "my ideas";
const str = (v: unknown) => (typeof v === "string" && /^[A-Za-z0-9_-]{1,100}$/.test(v) ? v : undefined);

async function find(items: BoardItem[], t: SaveTarget): Promise<BoardItem | null> {
  const [item, post, activity] = [str(t.itemId), str(t.postId), str(t.activityId)];
  if (!item && !post && !activity) throw new AppError(400, "Pick something to save.");
  if (item) return items.find((i) => i.id === item) ?? null;
  if (!post) return items.find((i) => i.activityId === activity) ?? null;
  // A post about an idea you've already saved joins that save, so it counts as the same one.
  const [p] = await (await db()).query("select activity_id from posts where id = $1", [post]);
  return items.find((i) => i.postId === post) ?? (p?.activity_id ? items.find((i) => i.activityId === p.activity_id) : undefined) ?? null;
}

/** The boards inside your Life Board: the ones you made, and kinds of saves that already sit together there. */
function sectionsOf(style: BoardStyle, items: BoardItem[]): { key: string; name: string }[] {
  const conf = new Map(style.sections.map((s) => [s.key, s]));
  const label = (k: string) => {
    const names: string[] = [];
    for (let at: string | null | undefined = k; at && names.length < 4; at = conf.get(at)?.parent) names.unshift(conf.get(at)?.name ?? at);
    return names.join(" / ");
  };
  const made = style.sections.map((s) => ({ key: s.key, name: label(s.key) }));
  if (items.length <= 8) return made;
  const count = new Map<string, number>();
  for (const i of items) count.set(i.theme, (count.get(i.theme) ?? 0) + 1);
  const grouped = [...count].filter(([k, n]) => n > 1 && k !== LOOSE && k !== REELS_KEY && !conf.has(k) && !style.flat.includes(k))
    .map(([key]) => ({ key, name: SECTION_PRESETS.find((x) => x.key === key)?.name ?? (CATEGORY_LABELS as Record<string, string>)[key] ?? key[0].toUpperCase() + key.slice(1) }));
  return [...made, ...grouped];
}

export async function savePlaces(userId: string, target: SaveTarget): Promise<SavePlaces> {
  const [items, { style }, other] = await Promise.all([listBoard(userId), getBoardStyle(userId), listBoards(userId)]);
  const item = await find(items, target);
  const sections = sectionsOf(style, items);
  return {
    itemId: item?.id ?? null,
    hasDetail: !!item && !!(item.notes || item.planDate || item.place),
    main: item ? !isOff(style.off, item.id) : true,
    section: item && sections.some((s) => s.key === item.theme) ? item.theme : null,
    sections,
    // Shared albums hold photos, not saves.
    boards: other.boards.filter((b) => !b.style.album).map((b) => ({
      id: b.id, name: b.name, on: !!item && b.itemIds.includes(item.id), owner: b.role === "editor" ? b.owner.name : null, people: b.editors.length, visibility: b.visibility, full: b.itemIds.length >= MAX_BOARD_ITEMS,
    })),
    canMake: other.available && other.boards.filter((b) => b.role === "owner").length < MAX_BOARDS,
  };
}

/** Put a save exactly where you ticked. Nothing ticked takes the save away. */
export async function setSavePlaces(userId: string, target: SaveTarget, want: { main?: unknown; section?: unknown; boards?: unknown }): Promise<{ itemId: string | null; main: boolean; boards: string[] }> {
  const items = await listBoard(userId);
  let item = await find(items, target);
  const boards = (await listBoards(userId)).boards.filter((b) => !b.style.album);
  const picked = new Set((Array.isArray(want.boards) ? want.boards : []).filter((x): x is string => typeof x === "string"));
  for (const id of picked) if (!boards.some((b) => b.id === id)) throw new AppError(404, "One of those boards is gone, or you can't add to it any more. Close this and try again.");
  const main = want.main === true;

  if (!main && !picked.size) {
    if (item) await deleteBoardItem(userId, item.id);
    return { itemId: null, main: false, boards: [] };
  }
  if (!item) {
    const [post, activity] = [str(target.postId), str(target.activityId)];
    if (post) item = await savePost(userId, post);
    else if (activity) item = await saveToBoard(userId, activity, "want_to_try");
    else throw new AppError(404, "That save is gone.");
  }
  const id = item.id;
  for (const b of boards) {
    const on = b.itemIds.includes(id);
    if (picked.has(b.id) !== on) await updateBoard(userId, b.id, on ? { remove: id } : { add: id });
  }

  const { available, style } = await getBoardStyle(userId);
  // Which board inside your Life Board. Null puts it on the Life Board itself.
  let theme = item.theme;
  if (main && want.section !== undefined) {
    const known = sectionsOf(style, items);
    if (want.section === null) { if (known.some((s) => s.key === theme)) theme = LOOSE; }
    else if (known.some((s) => s.key === want.section)) theme = want.section as string;
    else throw new AppError(404, "That part of your Life Board is gone. Close this and try again.");
    if (theme !== item.theme) await updateBoardItem(userId, id, { theme });
  }
  if (available && main === isOff(style.off, id)) {
    const off = style.off.filter((x) => x !== id && !x.endsWith(`.${id}`));
    if (!main) {
      // Off the board itself, and off the part of it where it sits (and any that one is inside).
      off.push(id);
      for (let at: string | null | undefined = theme, n = 0; at && n < 4; at = style.sections.find((s) => s.key === at)?.parent, n++) off.push(`${freeScope(at)}.${id}`);
    }
    await saveBoardStyle(userId, { off });
  }
  return { itemId: id, main, boards: [...picked] };
}

/** A new board, made while saving: its own board, or one inside your Life Board. */
export async function makeSavePlace(userId: string, input: { name?: unknown; inside?: unknown }): Promise<{ id: string; inside: boolean; name: string }> {
  const name = typeof input.name === "string" ? input.name.replace(/\s+/g, " ").trim().slice(0, 40) : "";
  if (!name) throw new AppError(400, "Give your board a name.");
  if (input.inside !== true) {
    const b = await createBoard(userId, { name });
    return { id: b.id, inside: false, name: b.name };
  }
  const { available, style } = await getBoardStyle(userId);
  if (!available) throw new AppError(503, "Boards inside your Life Board need a quick database update. Try again soon.");
  const same = (x: { name: string }) => x.name.toLowerCase() === name.toLowerCase();
  const there = style.sections.find(same);
  if (there) return { id: there.key, inside: true, name: there.name };
  const key = SECTION_PRESETS.find(same)?.key ?? sectionKey(name);
  if (!key || key === REELS_KEY) throw new AppError(400, "Try a name with letters or numbers in it.");
  if (style.sections.some((x) => x.key === key)) return { id: key, inside: true, name: style.sections.find((x) => x.key === key)!.name };
  if (style.sections.length >= 40) throw new AppError(400, "Your Life Board has 40 boards inside it, which is the most it can hold.");
  await saveBoardStyle(userId, { sections: [...style.sections, { key, name, theme: null, layout: null, cover: null, parent: null }] });
  return { id: key, inside: true, name };
}
