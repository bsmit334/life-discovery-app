// Stories: photos and short videos that everyone else stops seeing after 24 hours, like Instagram's.
// Followers see them by default. "Friends" is people you follow who follow you back; "Close friends" is a
// private list you pick. Blocked accounts, and anyone you hide stories from, never see them.
// Only the author sees who viewed, liked, voted or answered.
import { screenText } from "./moderationServer";
import { db, newId, now, type Row } from "./db";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { mutualSql, notBlockedSql } from "./going";
import { dropStoryFromHighlights, inHighlight } from "./highlights";
import { notify } from "./notifications";
import { slidesOf } from "./postMedia";
import { toPost, toProfile } from "./repo";
import { citySql, DEFAULT_CITY, type CityId } from "./cities";
import { kindOfPath, objectExists, ownsPath, publicUrl, removeObject } from "./storage";
import { canSeeStorySql, onListSql } from "./storyAccess";
import { cleanAudience, cleanLook, cleanStickers, wordsOn, type Audience, type Look, type PostSticker, type Sticker } from "./storyStickers";
import type { Profile } from "./types";

export type { Audience } from "./storyStickers";
export const STORY_HOURS = 24;
export const MAX_PER_DAY = 30;

export interface Story {
  id: string;
  userId: string;
  mediaKind: "image" | "video";
  mediaUrl: string;
  caption: string;
  activityId?: string;
  activityTitle?: string;
  audience: Audience;
  createdAt: string;
  seen: boolean;
  myReaction?: string;
  stickers: Sticker[];
  look: Look;
  /** By sticker id: what you picked or wrote, and a poll's votes once you've voted (or it's yours). */
  answers?: Record<string, { choice?: number; text?: string; votes?: number[] }>;
  /** Only on your own story. */
  views?: number;
  /** You may write back to it. */
  canReply?: boolean;
  /** It mentions you, so you can add it to your own story. */
  mentionsMe?: boolean;
}
export interface StoryRing { user: Profile; stories: Story[]; seen: boolean; isMe: boolean; muted?: boolean }

export async function storyGuard<T>(fn: () => Promise<T>, fallback?: T): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (missingTable(e)) {
      if (fallback !== undefined) return fallback;
      throw notSwitchedOn();
    }
    throw e;
  }
}
const guard = storyGuard;

/** Remove stories (and their files) once they're over a day past expiry, unless they're kept in the archive. */
async function purgeExpired() {
  const d = await db();
  const old = await d.query("delete from stories where expires_at < now() - interval '1 day' and not keep returning user_id, storage_path");
  // A story kept in a highlight keeps its photo or video.
  for (const r of old) if (r.storage_path && !(await inHighlight(r.user_id, r.storage_path))) await removeObject(r.storage_path).catch(() => {});
}

/** Check mentions, places and posts are real and allowed, and fill in their names. */
async function resolveStickers(userId: string, stickers: Sticker[]): Promise<{ stickers: Sticker[]; mentioned: string[]; activityId: string | null }> {
  const d = await db();
  const out: Sticker[] = [];
  const mentioned = new Set<string>();
  let activityId: string | null = null;
  for (const s of stickers) {
    if (s.kind === "mention") {
      const [u] = await d.query(
        `select u.id, u.username from users u where u.username = $2 and u.id <> $1 and ${notBlockedSql("$1", "u.id")} and (u.account_type <> 'person' or ${mutualSql("$1", "u.id")})`,
        [userId, s.username],
      );
      if (!u) throw new AppError(400, `You can mention friends, creators and businesses. @${s.username} isn't one of those yet.`);
      mentioned.add(u.id);
      out.push({ ...s, username: u.username });
    } else if (s.kind === "place") {
      const [a] = await d.query("select id, title from activities where id = $1 and status = 'published'", [s.activityId]);
      if (!a) continue;
      activityId ??= a.id;
      out.push({ ...s, title: a.title });
    } else if (s.kind === "post") {
      const [p] = await d.query(`select p.id, u.username from posts p join users u on u.id = p.user_id where p.id = $2 and p.status = 'published' and not p.archived and ${SHAREABLE_POST}`, [userId, s.postId]);
      if (!p) throw new AppError(400, "That post can't be shared to a story.");
      out.push({ ...s, username: p.username });
    } else out.push(s);
  }
  return { stickers: out, mentioned: [...mentioned], activityId };
}

/** SQL: your own posts, and posts by creators and businesses. Someone's personal photos aren't yours to pass on. */
export const SHAREABLE_POST = `(p.user_id = $1 or (u.account_type <> 'person' and ${notBlockedSql("$1", "p.user_id")}))`;

export async function createStory(userId: string, input: { path?: unknown; caption?: unknown; activityId?: unknown; audience?: unknown; stickers?: unknown; look?: unknown }): Promise<Story> {
  const path = typeof input.path === "string" ? input.path : "";
  if (!path || !ownsPath(userId, path)) throw new AppError(400, "Add a photo or video first.");
  if (!(await objectExists(path))) throw new AppError(400, "That file didn't finish uploading. Try again.");
  const audience = cleanAudience(input.audience);
  const caption = typeof input.caption === "string" ? input.caption.trim().slice(0, 200) : "";
  const wanted = cleanStickers(input.stickers);
  for (const words of [caption, ...wordsOn(wanted)]) {
    if (words && (await screenText(userId, "story", words)).action === "hold") throw new AppError(400, `Please reword "${words.slice(0, 40)}". Stories go up right away, so we can't check it first.`);
  }
  return guard(async () => {
    const d = await db();
    await purgeExpired();
    const [{ n }] = await d.query("select count(*)::int as n from stories where user_id = $1 and expires_at > now()", [userId]);
    if (n >= MAX_PER_DAY) throw new AppError(400, `That's ${MAX_PER_DAY} stories today. Let some expire first.`);
    const done = await resolveStickers(userId, wanted);
    let activityId = done.activityId;
    if (!activityId && typeof input.activityId === "string" && input.activityId) {
      const [a] = await d.query("select id from activities where id = $1 and status = 'published'", [input.activityId]);
      activityId = a?.id ?? null;
    }
    const kind = kindOfPath(path);
    const look = kind === "video" ? cleanLook(input.look) : {};
    // Photos stay in the private archive. Videos don't: they're big, and storage is limited.
    const keep = kind === "image" && (await storySettings(userId)).archive;
    const created = now();
    const expires = new Date(Date.parse(created) + STORY_HOURS * 3600000).toISOString();
    const id = newId("sty");
    await d.transaction(async (tx) => {
      await tx.query(
        `insert into stories (id, user_id, media_kind, media_url, storage_path, caption, activity_id, audience, created_at, expires_at, stickers, look, keep)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11::jsonb,$12::jsonb,$13)`,
        [id, userId, kind, publicUrl(path), path, caption, activityId, audience, created, expires, JSON.stringify(done.stickers), JSON.stringify(look), keep],
      );
      for (const m of done.mentioned) await tx.query("insert into story_mentions (story_id, user_id) values ($1,$2) on conflict do nothing", [id, m]);
    });
    if (done.mentioned.length) {
      const [me] = await d.query("select username from users where id = $1", [userId]);
      for (const m of done.mentioned) await notify(m, { kind: "story", title: `${me.username} mentioned you in their story`, body: "You can see it for 24 hours, and add it to your own story.", url: storyUrl(me.username, id), dedupe: `mention:${id}` });
    }
    return { id, userId, mediaKind: kind, mediaUrl: publicUrl(path), caption, activityId: activityId ?? undefined, audience, createdAt: created, seen: true, stickers: done.stickers, look };
  });
}

export const storyUrl = (username: string, id: string) => `/stories/${encodeURIComponent(username)}?s=${id}`;

const COLUMNS = `s.*, a.title as activity_title, u.username, u.name, u.avatar_url, u.account_type, u.is_demo, u.bio, u.website,
  exists (select 1 from story_views v where v.story_id = s.id and v.viewer_id = $1) as seen,
  (select r.reaction from reactions r where r.user_id = $1 and r.target_kind = 'story' and r.target_id = s.id) as my_reaction,
  exists (select 1 from story_mentions m where m.story_id = s.id and m.user_id = $1) as mentions_me,
  (select count(*)::int from story_views v where v.story_id = s.id) as views,
  ${onListSql("$1", "s.user_id", "muted")} as muted,
  coalesce((select ss.replies from story_settings ss where ss.user_id = s.user_id), 'everyone') as replies,
  ${mutualSql("$1", "s.user_id")} as is_friend`;
const FROM = "from stories s join users u on u.id = s.user_id left join activities a on a.id = s.activity_id";

const mayReply = (r: Row) => r.replies === "everyone" || (r.replies === "friends" && !!r.is_friend);

function toStory(r: Row, viewerId: string): Story {
  const isMe = r.user_id === viewerId;
  return {
    id: r.id, userId: r.user_id, mediaKind: r.media_kind, mediaUrl: r.media_url, caption: r.caption, activityId: r.activity_id ?? undefined,
    activityTitle: r.activity_title ?? undefined, audience: r.audience, createdAt: new Date(r.created_at).toISOString(), seen: isMe || !!r.seen, myReaction: r.my_reaction ?? undefined,
    stickers: Array.isArray(r.stickers) ? r.stickers : [], look: r.look ?? {},
    ...(isMe ? { views: r.views } : { canReply: mayReply(r), mentionsMe: (!!r.mentions_me && r.audience === "followers") || undefined }),
  };
}

/** Add what this viewer picked on polls and questions. Votes show once you've voted, or on your own story. */
async function withAnswers(viewerId: string, stories: Story[]): Promise<Story[]> {
  const asking = stories.filter((s) => s.stickers.some((k) => k.kind === "poll" || k.kind === "question"));
  if (!asking.length) return stories;
  const rows = await (await db()).query("select story_id, sticker_id, user_id, choice, body from story_answers where story_id = any($1::text[]) and (user_id = $2 or choice is not null)", [asking.map((s) => s.id), viewerId]);
  for (const s of asking) {
    s.answers = {};
    for (const k of s.stickers) {
      if (k.kind !== "poll" && k.kind !== "question") continue;
      const here = rows.filter((r) => r.story_id === s.id && r.sticker_id === k.id);
      const mine = here.find((r) => r.user_id === viewerId);
      if (k.kind === "question") { if (mine) s.answers[k.id] = { text: mine.body ?? "" }; continue; }
      if (mine || s.userId === viewerId) s.answers[k.id] = { choice: mine?.choice ?? undefined, votes: k.options.map((_, i) => here.filter((r) => r.choice === i).length) };
    }
  }
  return stories;
}

function toRings(rows: Row[], viewerId: string): StoryRing[] {
  const by = new Map<string, StoryRing>();
  for (const r of rows) {
    const isMe = r.user_id === viewerId;
    const ring = by.get(r.user_id) ?? { user: toProfile({ ...r, id: r.user_id }), stories: [], seen: true, isMe, muted: !!r.muted || undefined };
    const s = toStory(r, viewerId);
    ring.stories.push(s);
    if (!s.seen) ring.seen = false;
    by.set(r.user_id, ring);
  }
  return [...by.values()].sort((x, y) =>
    Number(y.isMe) - Number(x.isMe) || Number(x.seen) - Number(y.seen) || y.stories[y.stories.length - 1].createdAt.localeCompare(x.stories[x.stories.length - 1].createdAt));
}

/** Your own story first, then people you follow with stories you haven't seen, then the rest. Muted people are left out. */
export async function storyRings(viewerId: string): Promise<{ available: boolean; rings: StoryRing[] }> {
  return guard(async () => {
    const rows = await (await db()).query(
      `select ${COLUMNS} ${FROM}
        where s.expires_at > now() and ${canSeeStorySql("$1")} and not ${onListSql("$1", "s.user_id", "muted")}
          and (s.user_id = $1 or exists (select 1 from follows fo where fo.follower_id = $1 and fo.followee_id = s.user_id))
        order by s.created_at`,
      [viewerId],
    );
    const rings = toRings(rows, viewerId);
    await withAnswers(viewerId, rings.flatMap((r) => r.stories));
    return { available: true as boolean, rings };
  }, { available: false, rings: [] });
}

/** One person's stories, for their profile and for links. Null when there's nothing this viewer may see. */
export async function storyRingOf(viewerId: string, username: string): Promise<StoryRing | null> {
  return guard(async () => {
    const rows = await (await db()).query(`select ${COLUMNS} ${FROM} where u.username = $2 and s.expires_at > now() and ${canSeeStorySql("$1")} order by s.created_at`, [viewerId, username.toLowerCase()]);
    const [ring] = toRings(rows, viewerId);
    if (ring) await withAnswers(viewerId, ring.stories);
    return ring ?? null;
  }, null);
}

/** Your own past stories, newest first. Nobody else can see this. */
export async function storyArchive(userId: string): Promise<Story[]> {
  return guard(async () => {
    const rows = await (await db()).query(`select ${COLUMNS} ${FROM} where s.user_id = $1 and s.expires_at <= now() and s.keep order by s.created_at desc limit 500`, [userId]);
    return withAnswers(userId, rows.map((r) => toStory(r, userId)));
  }, []);
}

/** A live story this viewer may see, with what the owner allows. Throws if there isn't one. */
export async function seeableStory(viewerId: string, storyId: string): Promise<Row> {
  const [s] = await (await db()).query(`select ${COLUMNS} ${FROM} where s.id = $2 and s.expires_at > now() and ${canSeeStorySql("$1")}`, [viewerId, storyId]);
  if (!s) throw new AppError(404, "This story isn't available any more.");
  return { ...s, may_reply: mayReply(s) };
}

export async function markStoryViewed(viewerId: string, storyId: string) {
  await guard(async () => {
    const d = await db();
    const [s] = await d.query(`select s.id, s.user_id from stories s where s.id = $2 and s.expires_at > now() and ${canSeeStorySql("$1")}`, [viewerId, storyId]);
    if (!s || s.user_id === viewerId) return;
    await d.query("insert into story_views (story_id, viewer_id) values ($1,$2) on conflict do nothing", [storyId, viewerId]);
  });
}

async function myStory(userId: string, storyId: string): Promise<Row> {
  const [s] = await (await db()).query("select * from stories where id = $1 and user_id = $2", [storyId, userId]);
  if (!s) throw new AppError(404, "Not found.");
  return s;
}

/** Who saw your story, likes first. Only the author can ask, and people who blocked each other are left out. */
export async function storyViewers(userId: string, storyId: string): Promise<{ profile: Profile; reaction?: string }[]> {
  return guard(async () => {
    await myStory(userId, storyId);
    const rows = await (await db()).query(
      `select u.*, r.reaction from story_views v join users u on u.id = v.viewer_id
         left join reactions r on r.user_id = u.id and r.target_kind = 'story' and r.target_id = $1
        where v.story_id = $1 and ${notBlockedSql("$2", "u.id")} order by (r.reaction is null), v.created_at desc limit 500`,
      [storyId, userId],
    );
    return rows.map((r) => ({ profile: toProfile(r), reaction: r.reaction ?? undefined }));
  });
}

export interface StoryInsights { viewers: { profile: Profile; reaction?: string }[]; likes: number; answers: { stickerId: string; profile: Profile; choice?: number; text?: string }[] }

export async function storyInsights(userId: string, storyId: string): Promise<StoryInsights> {
  const viewers = await storyViewers(userId, storyId);
  const rows = await guard(async () => (await db()).query(
    `select u.*, x.sticker_id, x.choice as picked, x.body as answer from story_answers x join users u on u.id = x.user_id where x.story_id = $1 and ${notBlockedSql("$2", "u.id")} order by x.created_at desc limit 500`, [storyId, userId]));
  return {
    viewers, likes: viewers.filter((v) => v.reaction).length,
    answers: rows.map((r) => ({ stickerId: r.sticker_id, profile: toProfile(r), choice: r.picked ?? undefined, text: r.answer ?? undefined })),
  };
}

/** Vote in a poll or answer a question on someone's story. */
export async function answerStory(userId: string, storyId: string, input: { stickerId?: unknown; choice?: unknown; text?: unknown }) {
  return guard(async () => {
    const s = await seeableStory(userId, storyId);
    if (s.user_id === userId) throw new AppError(400, "That's your own story.");
    const k = (s.stickers as Sticker[]).find((x) => x.id === input.stickerId);
    if (!k || (k.kind !== "poll" && k.kind !== "question")) throw new AppError(404, "Not found.");
    const d = await db();
    if (k.kind === "poll") {
      const choice = Number(input.choice);
      if (!Number.isInteger(choice) || choice < 0 || choice >= k.options.length) throw new AppError(400, "Pick one of the answers.");
      await d.query("insert into story_answers (story_id, sticker_id, user_id, choice, created_at) values ($1,$2,$3,$4,$5) on conflict (story_id, sticker_id, user_id) do update set choice = excluded.choice", [storyId, k.id, userId, choice, now()]);
    } else {
      const words = typeof input.text === "string" ? input.text.trim().slice(0, 200) : "";
      if (!words) throw new AppError(400, "Write an answer first.");
      if ((await screenText(userId, "story", words)).action === "hold") throw new AppError(400, "Please reword that.");
      await d.query("insert into story_answers (story_id, sticker_id, user_id, body, created_at) values ($1,$2,$3,$4,$5) on conflict (story_id, sticker_id, user_id) do update set body = excluded.body, created_at = excluded.created_at", [storyId, k.id, userId, words, now()]);
      const [me] = await d.query("select username from users where id = $1", [userId]);
      await notify(s.user_id, { kind: "story", title: `${me.username} answered your question`, body: `"${words.slice(0, 120)}"`, url: storyUrl(s.username, storyId), dedupe: `answer:${storyId}:${k.id}:${userId}` });
    }
    const [story] = await withAnswers(userId, [toStory(s, userId)]);
    return { answer: story.answers![k.id] };
  });
}

export async function deleteStory(userId: string, storyId: string) {
  await guard(async () => {
    const rows = await (await db()).query("delete from stories where id = $1 and user_id = $2 returning storage_path", [storyId, userId]);
    if (!rows.length) throw new AppError(404, "Not found.");
    await dropStoryFromHighlights(userId, storyId); // deleting it means everywhere
    if (rows[0].storage_path) await removeObject(rows[0].storage_path).catch(() => {});
  });
}

/** For reactions: is this story visible to the viewer, and whose is it? */
export async function storyOwnerFor(viewerId: string, storyId: string): Promise<{ id: string; username: string } | null> {
  const [s] = await (await db()).query(`select s.user_id, u.username from stories s join users u on u.id = s.user_id where s.id = $2 and s.expires_at > now() and ${canSeeStorySql("$1")}`, [viewerId, storyId]);
  return s ? { id: s.user_id, username: s.username } : null;
}

// ---------- settings ----------

export type Replies = "everyone" | "friends" | "off";
export interface StorySettings { available: boolean; replies: Replies; archive: boolean; close: Profile[]; hidden: Profile[]; muted: Profile[] }

async function storySettings(userId: string): Promise<{ replies: Replies; archive: boolean }> {
  const [r] = await (await db()).query("select replies, archive from story_settings where user_id = $1", [userId]);
  return { replies: r?.replies ?? "everyone", archive: r?.archive ?? true };
}

export async function getStorySettings(userId: string): Promise<StorySettings> {
  return guard(async () => {
    const people = await (await db()).query("select u.*, sp.kind as list from story_people sp join users u on u.id = sp.other_id where sp.user_id = $1 order by sp.created_at desc", [userId]);
    const of = (k: string) => people.filter((p) => p.list === k).map(toProfile);
    return { available: true as boolean, ...(await storySettings(userId)), close: of("close"), hidden: of("hidden"), muted: of("muted") };
  }, { available: false, replies: "everyone", archive: true, close: [], hidden: [], muted: [] });
}

export async function saveStorySettings(userId: string, input: { replies?: unknown; archive?: unknown }) {
  return guard(async () => {
    const was = await storySettings(userId);
    const replies: Replies = input.replies === "friends" || input.replies === "off" || input.replies === "everyone" ? input.replies : was.replies;
    const archive = typeof input.archive === "boolean" ? input.archive : was.archive;
    await (await db()).query("insert into story_settings (user_id, replies, archive, updated_at) values ($1,$2,$3,$4) on conflict (user_id) do update set replies = excluded.replies, archive = excluded.archive, updated_at = excluded.updated_at", [userId, replies, archive, now()]);
    return { replies, archive };
  });
}

/** Put someone on one of your private lists, or take them off. They're never told. */
export async function setStoryPerson(userId: string, input: { username?: unknown; list?: unknown; on?: unknown }) {
  const list = input.list;
  if (list !== "close" && list !== "hidden" && list !== "muted") throw new AppError(400, "Pick a list.");
  return guard(async () => {
    const d = await db();
    const [u] = await d.query("select id from users where username = $1", [String(input.username ?? "").toLowerCase().replace(/^@/, "")]);
    if (!u) throw new AppError(404, "Account not found.");
    if (u.id === userId) throw new AppError(400, "That's you.");
    if (input.on === false) await d.query("delete from story_people where user_id = $1 and other_id = $2 and kind = $3", [userId, u.id, list]);
    else {
      const [{ n }] = await d.query("select count(*)::int as n from story_people where user_id = $1 and kind = $2", [userId, list]);
      if (n >= 500) throw new AppError(400, "That list is full.");
      await d.query("insert into story_people (user_id, other_id, kind) values ($1,$2,$3) on conflict do nothing", [userId, u.id, list]);
    }
    return { on: input.on !== false };
  });
}

/** People you may mention, or places to tag, by name. */
export async function searchForStory(userId: string, kind: "people" | "places", raw: string, city: CityId = DEFAULT_CITY): Promise<{ id: string; label: string; sub: string; image?: string }[]> {
  const q = `%${raw.trim().slice(0, 60).replace(/[\\%_]/g, "\\$&")}%`;
  const d = await db();
  if (kind === "places") {
    if (raw.trim().length < 2) return [];
    const rows = await d.query(
      `select id, title, location, address from activities where status = 'published' and title ilike $1 and ${citySql(city)} order by (address is null), position(lower($2) in lower(title)), length(title) limit 12`, [q, raw.trim()]);
    return rows.map((r) => ({ id: r.id, label: r.title, sub: r.address || r.location || "" }));
  }
  const rows = await d.query(
    `select u.* from users u where u.id <> $1 and u.username is not null and (u.username ilike $2 or u.name ilike $2) and ${notBlockedSql("$1", "u.id")}
        and (${mutualSql("$1", "u.id")} or ($3 and u.account_type <> 'person')) order by ${mutualSql("$1", "u.id")} desc, u.username limit 20`, [userId, q, raw.trim().length > 0]);
  return rows.map(toProfile).map((p) => ({ id: p.username, label: p.username, sub: p.name, image: p.avatarUrl }));
}

/** A post or a story that mentions you, ready to be placed on a new story of your own. */
export async function storySource(userId: string, from: { post?: string; story?: string }): Promise<{ url: string; kind: "image" | "video"; stickers: Omit<PostSticker, "id" | "x" | "y" | "scale" | "rot">[]; credit?: string } | null> {
  return guard(async () => {
    const d = await db();
    if (from.post) {
      const [p] = await d.query(`select p.*, u.username from posts p join users u on u.id = p.user_id where p.id = $2 and p.status = 'published' and not p.archived and ${SHAREABLE_POST}`, [userId, from.post]);
      if (!p) return null;
      const first = slidesOf(toPost(p))[0];
      return { url: first.url, kind: first.kind, stickers: [{ kind: "post", postId: p.id, username: p.username }] };
    }
    const s = from.story ? await seeableStory(userId, from.story).catch(() => null) : null;
    if (!s?.mentions_me || s.audience !== "followers") return null;
    return { url: s.media_url, kind: s.media_kind, stickers: [], credit: s.username };
  }, null);
}
