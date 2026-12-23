// Saves and reads "See more" on posts (lib/moreKinds.ts says what one looks like).
//  - Whoever can see the post can open it. It's hidden, archived and deleted with the post.
//  - Its words get the same check as anything else people share.
//  - Links open exactly as the author pasted them: Lively never adds its own referral ID.
//  - The author sees how many times it was opened and each link was tapped, never by whom, and we don't keep who.
// Online the table arrives with supabase/049_post_more.sql; until then posts work as before.
import { hasPublicPage } from "./creators";
import { db, now, type Tx } from "./db";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { screenText } from "./moderationServer";
import { cleanMore, teaserOf, wordsInMore, type More, type MoreStats } from "./moreKinds";
import type { Recipe } from "./ownKinds";
import { limit } from "./rateLimit";
import { getPost } from "./social";
import { kindOfPath, objectExists, ownsPath, publicUrl, removeObject } from "./storage";
import type { PostView } from "./types";

const parse = <T>(v: unknown): T => (typeof v === "string" ? JSON.parse(v) : v) as T;
const pathsIn = (m: More | null | undefined) => (m?.items ?? []).flatMap((x) => (x.photoPath ? [x.photoPath] : []));

/** False until supabase/049 has run. */
export async function moreOn(): Promise<boolean> {
  try {
    await (await db()).query("select 1 from post_more limit 1");
    return true;
  } catch (e) {
    if (missingTable(e)) return false;
    throw e;
  }
}

/** Check what someone wrote before anything is saved, so a problem never costs them their post. null: nothing in it. */
export async function prepareMore(userId: string, input: unknown, before?: More): Promise<More | null> {
  const more = cleanMore(input);
  if (more && "error" in more) throw new AppError(400, more.error);
  if (!more) return null;
  if (!(await moreOn())) throw notSwitchedOn();
  const v = await screenText(userId, "caption", wordsInMore(more));
  if (v.action === "hold" && ["slur", "insult", "sensitive", "spam"].includes(v.reason)) throw new AppError(400, "Some of the words in See more aren't allowed. Reword them and try again.");
  for (const x of more.items) {
    if (!x.photo) continue;
    const kept = before?.items.find((b) => b.photo === x.photo);
    if (kept) { if (kept.photoPath) x.photoPath = kept.photoPath; continue; }
    if (ownsPath(userId, x.photo) && kindOfPath(x.photo) === "image" && (await objectExists(x.photo))) { x.photoPath = x.photo; x.photo = publicUrl(x.photo); continue; }
    // Picked from their own page: that photo belongs to the product, so it isn't ours to delete.
    const mine = await (await db()).query("select 1 from page_items i join page_sections s on s.id = i.section_id where s.user_id = $1 and i.image_url = $2 limit 1", [userId, x.photo]);
    if (!mine.length) throw new AppError(400, `The photo for ${x.name} didn't upload. Try again.`);
  }
  return more;
}

export async function insertMore(postId: string, more: More, tx?: Tx) {
  await (tx ?? (await db())).query(
    "insert into post_more (post_id, data, created_at, updated_at) values ($1,$2::jsonb,$3,$3) on conflict (post_id) do update set data = excluded.data, updated_at = excluded.updated_at",
    [postId, JSON.stringify(more), now()],
  );
}

/** Add, change or clear it on your own post. Returns the words for the reel, or null when it's gone. */
export async function saveMore(userId: string, postId: string, input: unknown): Promise<{ teaser: string | null }> {
  const d = await db();
  if (!(await d.query("select 1 from posts where id = $1 and user_id = $2", [postId, userId])).length) throw new AppError(404, "Post not found.");
  if (!(await moreOn())) throw notSwitchedOn();
  await limit("post-more", userId, 60, 60, "That's a lot of changes at once. Try again in a bit.");
  const [row] = await d.query("select data from post_more where post_id = $1", [postId]);
  const before = row ? parse<More>(row.data) : undefined;
  const more = await prepareMore(userId, input, before);
  if (more) await insertMore(postId, more);
  else await d.query("delete from post_more where post_id = $1", [postId]);
  const still = new Set(pathsIn(more));
  for (const p of pathsIn(before)) if (!still.has(p)) await removeObject(p);
  return { teaser: more && teaserOf(more) };
}

/** What's inside, for whoever can see the post. Its author also gets the counts. */
export async function readMore(viewerId: string, postId: string): Promise<{ on: boolean; more: More | null; stats?: MoreStats }> {
  const post = await postFor(viewerId, postId);
  try {
    const [r] = await (await db()).query("select data, opens, taps from post_more where post_id = $1", [postId]);
    if (!r) return { on: true, more: null };
    const more = parse<More>(r.data);
    return post.userId === viewerId
      ? { on: true, more, stats: { opens: r.opens, taps: parse(r.taps) } }
      : { on: true, more: { ...more, items: more.items.map(({ photoPath: _p, ...x }) => x) } };
  } catch (e) {
    if (missingTable(e)) return { on: false, more: null };
    throw e;
  }
}

/** Signed-out visitors only see posts from creators and businesses, the same as on the post's own page. */
async function postFor(viewerId: string, postId: string): Promise<PostView> {
  const post = await getPost(postId, viewerId);
  if (!post || (viewerId === "guest" && !hasPublicPage(post.author))) throw new AppError(404, "Post not found.");
  return post;
}

/** Count an open, or a tap on one link: once per person a day. `who` is only used, scrambled, to skip repeats, and is gone in a day. */
export async function countMore(viewerId: string, postId: string, who: string, item?: unknown): Promise<void> {
  const post = await postFor(viewerId, postId);
  if (post.userId === viewerId) return;
  try {
    const d = await db();
    const [r] = await d.query("select data from post_more where post_id = $1", [postId]);
    const id = typeof item === "string" ? item : null;
    if (!r || (id && !parse<More>(r.data).items.some((x) => x.id === id && x.url))) return;
    await limit("more-count", `${who}|${postId}|${id ?? ""}`, 1, 1440);
    if (id) await d.query("update post_more set taps = jsonb_set(taps, array[$2::text], to_jsonb(coalesce((taps->>$2::text)::int, 0) + 1)) where post_id = $1", [postId, id]);
    else await d.query("update post_more set opens = opens + 1 where post_id = $1", [postId]);
  } catch (e) {
    if (e instanceof AppError && e.status === 429) return; // counted already today
    if (!missingTable(e)) throw e;
  }
}

/** The words on the "See more" button for each of these posts that has one. */
export async function teasersFor(postIds: string[]): Promise<Record<string, string>> {
  if (!postIds.length) return {};
  try {
    const rows = await (await db()).query("select post_id, data from post_more where post_id = any($1::text[])", [postIds]);
    return Object.fromEntries(rows.map((r) => [r.post_id, teaserOf(parse<More>(r.data))]));
  } catch (e) {
    if (missingTable(e)) return {};
    throw e;
  }
}

/** Opens and link taps per post, for its author's studio. */
export async function moreCounts(userId: string): Promise<Record<string, { opens: number; taps: number }>> {
  try {
    const rows = await (await db()).query("select m.post_id, m.opens, m.taps from post_more m join posts p on p.id = m.post_id where p.user_id = $1", [userId]);
    return Object.fromEntries(rows.map((r) => [r.post_id, { opens: r.opens, taps: Object.values(parse<Record<string, number>>(r.taps)).reduce((a, b) => a + b, 0) }]));
  } catch (e) {
    if (missingTable(e)) return {};
    throw e;
  }
}

/** Files to delete along with a post. */
export async function morePhotos(postId: string): Promise<string[]> {
  const rows = await (await db()).query("select data from post_more where post_id = $1", [postId]).catch((e) => { if (missingTable(e)) return []; throw e; });
  return rows.flatMap((r) => pathsIn(parse<More>(r.data)));
}

export async function exportMore(userId: string) {
  const rows = await (await db()).query("select m.* from post_more m join posts p on p.id = m.post_id where p.user_id = $1 order by m.created_at", [userId]).catch((e) => { if (missingTable(e)) return []; throw e; });
  return rows.map((r) => ({ postId: r.post_id, ...parse<More>(r.data), opens: r.opens, taps: parse(r.taps), at: r.updated_at }));
}

/** What the form can fill in for you: products from your business page, and recipes you've written. */
export async function moreOptions(userId: string): Promise<{ on: boolean; products: { name: string; price: string; url: string; photo: string | null }[]; recipes: { title: string; data: Recipe }[] }> {
  if (!(await moreOn())) return { on: false, products: [], recipes: [] };
  const d = await db();
  const none = (e: unknown) => { if (missingTable(e)) return []; throw e; };
  const [products, recipes] = await Promise.all([
    d.query(
      `select i.title, i.price_text, i.url, i.image_url from page_items i join page_sections s on s.id = i.section_id
        where s.user_id = $1 and s.kind in ('products','featured') and i.status = 'published' and s.status = 'published' order by s.position, i.position limit 60`, [userId]).catch(none),
    d.query("select title, data from own_guides where user_id = $1 and kind = 'recipe' order by updated_at desc limit 60", [userId]).catch(none),
  ]);
  return {
    on: true,
    products: products.map((r) => ({ name: r.title, price: r.price_text, url: r.url ?? "", photo: r.image_url ?? null })),
    recipes: recipes.map((r) => ({ title: r.title, data: parse<Recipe>(r.data) })),
  };
}
