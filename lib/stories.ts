// "Out now" stories: a photo or short video of where you are or what you tried, gone after 24 hours.
// Followers see it by default; "Friends" keeps it to people you follow who follow you back.
// Blocked accounts never see each other's stories. Only the author sees who viewed.
import { screenText } from "./moderationServer";
import { db, newId, now } from "./db";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { mutualSql, notBlockedSql } from "./going";
import { dropStoryFromHighlights, inHighlight } from "./highlights";
import { toProfile } from "./repo";
import { kindOfPath, objectExists, ownsPath, publicUrl, removeObject } from "./storage";
import type { Profile } from "./types";

export const STORY_HOURS = 24;
export type Audience = "followers" | "friends";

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
}
export interface StoryRing { user: Profile; stories: Story[]; seen: boolean; isMe: boolean }

async function guard<T>(fn: () => Promise<T>, fallback?: T): Promise<T> {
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

/** Remove stories (and their files) once they're over a day past expiry. */
async function purgeExpired() {
  const d = await db();
  const old = await d.query("delete from stories where expires_at < now() - interval '1 day' returning user_id, storage_path");
  // A story kept in a highlight keeps its photo or video.
  for (const r of old) if (r.storage_path && !(await inHighlight(r.user_id, r.storage_path))) await removeObject(r.storage_path).catch(() => {});
}

export async function createStory(userId: string, input: { path?: unknown; caption?: unknown; activityId?: unknown; audience?: unknown }): Promise<Story> {
  const path = typeof input.path === "string" ? input.path : "";
  if (!path || !ownsPath(userId, path)) throw new AppError(400, "Add a photo or video first.");
  if (!(await objectExists(path))) throw new AppError(400, "That file didn't finish uploading. Try again.");
  const audience: Audience = input.audience === "friends" ? "friends" : "followers";
  const caption = typeof input.caption === "string" ? input.caption.trim().slice(0, 200) : "";
  if (caption && (await screenText(userId, "story", caption)).action === "hold") throw new AppError(400, "Please reword that caption. Stories go up right away, so we can't check it first.");
  return guard(async () => {
    const d = await db();
    await purgeExpired();
    const [{ n }] = await d.query("select count(*)::int as n from stories where user_id = $1 and expires_at > now()", [userId]);
    if (n >= 20) throw new AppError(400, "That's 20 stories today. Let some expire first.");
    let activityId: string | null = null;
    if (typeof input.activityId === "string" && input.activityId) {
      const [a] = await d.query("select id from activities where id = $1 and status = 'published'", [input.activityId]);
      activityId = a?.id ?? null;
    }
    const created = now();
    const expires = new Date(Date.parse(created) + STORY_HOURS * 3600000).toISOString();
    const id = newId("sty");
    await d.query(
      "insert into stories (id, user_id, media_kind, media_url, storage_path, caption, activity_id, audience, created_at, expires_at) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",
      [id, userId, kindOfPath(path), publicUrl(path), path, caption, activityId, audience, created, expires],
    );
    return { id, userId, mediaKind: kindOfPath(path), mediaUrl: publicUrl(path), caption, activityId: activityId ?? undefined, audience, createdAt: created, seen: true };
  });
}

/** SQL: may viewer $1 see stories by the author in column `s.user_id`? */
const canSeeSql = `(s.user_id = $1 or (${notBlockedSql("$1", "s.user_id")} and (
    (s.audience = 'followers' and exists (select 1 from follows fo where fo.follower_id = $1 and fo.followee_id = s.user_id))
    or (s.audience = 'friends' and ${mutualSql("$1", "s.user_id")}))))`;

/** Your own story first, then people you follow with stories you haven't seen, then the rest. */
export async function storyRings(viewerId: string): Promise<{ available: boolean; rings: StoryRing[] }> {
  return guard(async () => {
    const rows = await (await db()).query(
      `select s.*, a.title as activity_title, u.username, u.name, u.avatar_url, u.account_type, u.is_demo, u.bio, u.website,
              exists (select 1 from story_views v where v.story_id = s.id and v.viewer_id = $1) as seen,
              (select r.reaction from reactions r where r.user_id = $1 and r.target_kind = 'story' and r.target_id = s.id) as my_reaction
         from stories s join users u on u.id = s.user_id left join activities a on a.id = s.activity_id
        where s.expires_at > now() and ${canSeeSql}
        order by s.created_at`,
      [viewerId],
    );
    const by = new Map<string, StoryRing>();
    for (const r of rows) {
      const isMe = r.user_id === viewerId;
      const ring = by.get(r.user_id) ?? { user: toProfile({ ...r, id: r.user_id }), stories: [], seen: true, isMe };
      const seen = isMe || !!r.seen;
      ring.stories.push({
        id: r.id, userId: r.user_id, mediaKind: r.media_kind, mediaUrl: r.media_url, caption: r.caption, activityId: r.activity_id ?? undefined,
        activityTitle: r.activity_title ?? undefined, audience: r.audience, createdAt: new Date(r.created_at).toISOString(), seen, myReaction: r.my_reaction ?? undefined,
      });
      if (!seen) ring.seen = false;
      by.set(r.user_id, ring);
    }
    const rings = [...by.values()].sort((x, y) =>
      Number(y.isMe) - Number(x.isMe) || Number(x.seen) - Number(y.seen) || y.stories[y.stories.length - 1].createdAt.localeCompare(x.stories[x.stories.length - 1].createdAt));
    return { available: true as boolean, rings };
  }, { available: false, rings: [] });
}

export async function markStoryViewed(viewerId: string, storyId: string) {
  await guard(async () => {
    const d = await db();
    const [s] = await d.query(`select s.id, s.user_id from stories s where s.id = $2 and s.expires_at > now() and ${canSeeSql}`, [viewerId, storyId]);
    if (!s || s.user_id === viewerId) return;
    await d.query("insert into story_views (story_id, viewer_id) values ($1,$2) on conflict do nothing", [storyId, viewerId]);
  });
}

/** Who saw your story, and their reaction if they left one. Only the author can ask. */
export async function storyViewers(userId: string, storyId: string): Promise<{ profile: Profile; reaction?: string }[]> {
  return guard(async () => {
    const d = await db();
    const [s] = await d.query("select user_id from stories where id = $1", [storyId]);
    if (!s || s.user_id !== userId) throw new AppError(404, "Not found.");
    const rows = await d.query(
      `select u.*, (select r.reaction from reactions r where r.user_id = u.id and r.target_kind = 'story' and r.target_id = $1) as reaction
         from story_views v join users u on u.id = v.viewer_id where v.story_id = $1 order by v.created_at desc limit 500`,
      [storyId],
    );
    return rows.map((r) => ({ profile: toProfile(r), reaction: r.reaction ?? undefined }));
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
export async function storyOwnerFor(viewerId: string, storyId: string): Promise<string | null> {
  const [s] = await (await db()).query(`select s.user_id from stories s where s.id = $2 and s.expires_at > now() and ${canSeeSql}`, [viewerId, storyId]);
  return s?.user_id ?? null;
}
