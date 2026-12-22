// Saves the recipes and fitness plans people write themselves (see lib/ownKinds.ts for what they are).
// Private unless the person shares one. A shared one can be opened and copied by other members, is
// checked for abuse first, and can be hidden by a curator. Online the table arrives with
// supabase/039_own_guides_food_diary.sql; until then reads say available: false.
import { REAL_ACCOUNT } from "./accountReview";
import { hasPublicPage } from "./creators";
import { db, newId, now } from "./db";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { isBlockedEitherWay, reportUser } from "./blocks";
import { guideFor } from "./guides";
import { screenText } from "./moderationServer";
import { cleanProgram, cleanRecipe, line, ownFacts, ownHref, ownPlanId, planFromProgram, recipeFromGuide, wordsIn, type OwnData, type OwnGuide, type OwnKind } from "./ownKinds";
import { programById } from "./programs";
import type { OwnPiece } from "./boardPieces";
import { kindOfPath, objectExists, ownsPath, publicUrl } from "./storage";
import type { PublicUser } from "./services";

export const MAX_OWN = 300;
const parse = (v: unknown) => (typeof v === "string" ? JSON.parse(v) : v);
const isKind = (k: unknown): k is OwnKind => k === "recipe" || k === "program";
const SELECT = "select g.*, u.username, u.name as by_name, u.account_type, u.role as by_role from own_guides g join users u on u.id = g.user_id";

const toGuide = (r: Record<string, any>, viewerId: string): OwnGuide => ({
  id: r.id, kind: r.kind, title: r.title, data: parse(r.data), shared: !!r.shared, hidden: !!r.hidden_at, mine: r.user_id === viewerId,
  by: { username: r.username ?? "", name: r.by_name ?? "" }, updatedAt: new Date(r.updated_at).toISOString(),
});
async function guard<T>(fn: () => Promise<T>, fallback?: T): Promise<T> {
  try { return await fn(); } catch (e) {
    if (!missingTable(e)) throw e;
    if (fallback !== undefined) return fallback;
    throw notSwitchedOn();
  }
}

/** A photo has to be one this person uploaded, or one of the stock photos a Lively recipe came with. */
async function checkPhoto(userId: string, photo: string | null, before: string | null): Promise<string | null> {
  if (!photo || photo === before) return photo;
  if (/^https:\/\/images\.unsplash\.com\/photo-[\w-]+\?[\w=&]*$/.test(photo)) return photo;
  if (!ownsPath(userId, photo) || kindOfPath(photo) !== "image" || !(await objectExists(photo))) throw new AppError(400, "That photo didn't upload. Try again.");
  return publicUrl(photo);
}

async function prepare(userId: string, kind: OwnKind, input: Record<string, unknown>, before: string | null) {
  const title = line(input.title, 100);
  if (title.length < 2) throw new AppError(400, "Give it a name.");
  const data = kind === "recipe" ? cleanRecipe(input.data) : cleanProgram(input.data);
  if ("error" in data) throw new AppError(400, data.error);
  data.photo = await checkPhoto(userId, data.photo, before);
  const shared = input.shared === true;
  // Only words other people will see are checked. Your private notes are yours.
  if (shared) {
    const v = await screenText(userId, "caption", wordsIn(title, data));
    if (v.action === "hold" && ["slur", "insult", "sensitive", "spam"].includes(v.reason)) throw new AppError(400, "Some of those words aren't allowed on something you share. Reword it, or keep it private.");
  }
  return { title, data, shared };
}

export async function addOwnGuide(userId: string, input: Record<string, unknown>): Promise<OwnGuide> {
  const kind = input.kind;
  if (!isKind(kind)) throw new AppError(400, "Pick a recipe or a fitness plan.");
  return guard(async () => {
    const d = await db();
    const [{ n }] = await d.query("select count(*)::int as n from own_guides where user_id = $1", [userId]);
    if (n >= MAX_OWN) throw new AppError(400, `You can keep up to ${MAX_OWN} recipes and plans. Delete one you don't use first.`);
    const g = await prepare(userId, kind, input, null);
    const id = newId("own");
    await d.query("insert into own_guides (id, user_id, kind, title, data, shared, created_at, updated_at) values ($1,$2,$3,$4,$5::jsonb,$6,$7,$7)", [id, userId, kind, g.title, JSON.stringify(g.data), g.shared, now()]);
    return toGuide((await d.query(`${SELECT} where g.id = $1`, [id]))[0], userId);
  });
}

export async function updateOwnGuide(userId: string, id: string, input: Record<string, unknown>): Promise<OwnGuide> {
  return guard(async () => {
    const d = await db();
    const [r] = await d.query("select * from own_guides where id = $1 and user_id = $2", [id, userId]);
    if (!r) throw new AppError(404, "Not found.");
    const g = await prepare(userId, r.kind, input, parse(r.data).photo ?? null);
    await d.query("update own_guides set title = $3, data = $4::jsonb, shared = $5, updated_at = $6 where id = $1 and user_id = $2", [id, userId, g.title, JSON.stringify(g.data), g.shared, now()]);
    // Its tile on your Life Board keeps up with the new name and photo.
    await d.query("update board_blocks set data = $3::jsonb where user_id = $1 and kind in ('recipe','program') and data->>'guideId' = $2", [userId, id, JSON.stringify(pieceOf(id, g.title, g.data))]);
    return toGuide((await d.query(`${SELECT} where g.id = $1`, [id]))[0], userId);
  });
}

const pieceOf = (id: string, title: string, data: OwnData[OwnKind]): OwnPiece => ({ guideId: id, title, photo: data.photo, facts: ownFacts(data).join(" · ") });

/** What a Life Board piece keeps about one of your recipes or plans. Only your own can go on your board. */
export async function ownPiece(userId: string, kind: OwnKind, id: string): Promise<OwnPiece> {
  return guard(async () => {
    const [r] = await (await db()).query("select title, data from own_guides where id = $1 and user_id = $2 and kind = $3", [id, userId, kind]);
    if (!r) throw new AppError(404, kind === "recipe" ? "That recipe isn't one of yours. Save your own copy first." : "That plan isn't one of yours. Save your own copy first.");
    return pieceOf(id, r.title, parse(r.data));
  });
}

export async function deleteOwnGuide(userId: string, id: string) {
  await guard(async () => {
    const d = await db();
    const gone = await d.query("delete from own_guides where id = $1 and user_id = $2 returning id", [id, userId]);
    if (!gone.length) throw new AppError(404, "Not found.");
    await d.query("delete from career_plans where user_id = $1 and career_id = $2", [userId, ownPlanId(id)]);
    await d.query("delete from board_blocks where user_id = $1 and kind in ('recipe','program') and data->>'guideId' = $2", [userId, id]);
  });
}

/** Yours, newest first. */
export async function myGuides<K extends OwnKind>(userId: string, kind: K): Promise<{ available: boolean; guides: OwnGuide<K>[] }> {
  return guard<{ available: boolean; guides: OwnGuide<K>[] }>(async () => ({ available: true, guides: (await (await db()).query(`${SELECT} where g.user_id = $1 and g.kind = $2 order by g.updated_at desc`, [userId, kind])).map((r) => toGuide(r, userId)) as OwnGuide<K>[] }), { available: false, guides: [] });
}

/** Shared by other members: real accounts only, nobody either of you has blocked. Guests see creators and businesses. */
export async function sharedGuides<K extends OwnKind>(viewerId: string, kind: K, limit = 24): Promise<OwnGuide<K>[]> {
  return guard(async () => (await (await db()).query(
    `${SELECT} where g.kind = $2 and g.shared and g.hidden_at is null and g.user_id <> $1 and ${REAL_ACCOUNT}
        and ($4 or u.account_type in ('creator','business'))
        and not exists (select 1 from user_blocks bk where (bk.blocker_id = $1 and bk.blocked_id = u.id) or (bk.blocker_id = u.id and bk.blocked_id = $1))
      order by g.updated_at desc limit $3`, [viewerId, kind, limit, viewerId !== "guest"],
  )).map((r) => toGuide(r, viewerId)) as OwnGuide<K>[], []);
}

/** One to read: yours, or one that's shared. "login" means a member shared it and only members can open it. */
export async function readOwnGuide<K extends OwnKind>(viewer: PublicUser | null, id: string, kind: K): Promise<OwnGuide<K> | "login" | null> {
  return guard(async () => {
    const [r] = await (await db()).query(`${SELECT} where g.id = $1 and g.kind = $2`, [id, kind]);
    if (!r) return null;
    const viewerId = viewer?.id ?? "guest";
    const g = toGuide(r, viewerId) as OwnGuide<K>;
    if (g.mine) return g;
    if (!g.shared || (g.hidden && viewer?.role !== "admin")) return null;
    if (!viewer) return hasPublicPage({ accountType: r.account_type }) ? g : "login";
    return (await isBlockedEitherWay(viewer.id, r.user_id)) ? null : g;
  }, null);
}

/** What a new one starts with: blank, a Lively recipe or program, or someone's shared one. */
export async function startFrom<K extends OwnKind>(viewer: PublicUser, kind: K, from: string | undefined): Promise<{ title: string; data: OwnData[K] } | null> {
  if (!from) return null;
  if (from.startsWith("own_")) {
    const g = await readOwnGuide(viewer, from, kind);
    if (!g || g === "login") return null;
    // Their photo stays theirs.
    return { title: g.title, data: { ...g.data, photo: null, basedOn: g.mine ? g.data.basedOn : `${g.title} by @${g.by.username}`.slice(0, 160) } };
  }
  if (kind === "recipe") {
    const g = guideFor(from);
    return g?.kind === "recipe" ? (recipeFromGuide(g) as { title: string; data: OwnData[K] }) : null;
  }
  const p = programById(from);
  return p ? (planFromProgram(p) as { title: string; data: OwnData[K] }) : null;
}

/** Reporting goes to the same queue as reported accounts, with the link so a curator can open it. */
export async function reportOwnGuide(userId: string, id: string, input: { kind?: unknown; reason?: unknown }) {
  return guard(async () => {
    const [r] = await (await db()).query(`${SELECT} where g.id = $1 and g.shared`, [id]);
    if (!r) throw new AppError(404, "Not found.");
    return reportUser(userId, r.username, { kind: input.kind, reason: `${r.kind === "recipe" ? "Shared recipe" : "Shared fitness plan"} "${r.title}" (${ownHref({ id, kind: r.kind })}). ${line(input.reason, 700)}` });
  });
}

export async function setGuideHidden(admin: PublicUser, id: string, hidden: boolean) {
  if (admin.role !== "admin") throw new AppError(403, "Admins only.");
  return guard(async () => {
    const rows = await (await db()).query("update own_guides set hidden_at = $2 where id = $1 returning id", [id, hidden ? now() : null]);
    if (!rows.length) throw new AppError(404, "Not found.");
    return { hidden };
  });
}

export async function exportOwnGuides(userId: string) {
  return guard(async () => (await (await db()).query("select kind, title, data, shared, created_at, updated_at from own_guides where user_id = $1 order by created_at", [userId])).map((r) => ({ kind: r.kind, title: r.title, ...parse(r.data), shared: r.shared, createdAt: r.created_at, updatedAt: r.updated_at })), []);
}
