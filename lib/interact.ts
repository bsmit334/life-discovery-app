// Interacting with friends: word reactions (no counts shown, no emoji), comments on posts, and tagging
// friends in posts. Every action checks the viewer may see the thing, and blocked pairs can't interact.
import { db, newId, now } from "./db";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { reportUser } from "./blocks";
import { planOwnerFor } from "./going";
import { notify } from "./notifications";
import { toProfile } from "./repo";
import { boardItemOwnerFor } from "./sharing";
import { getPost, POST_VIEW_SQL, toView } from "./social";
import { storyOwnerFor } from "./stories";
import type { PostView, Profile } from "./types";

export const REACTIONS = { love: "Love this", in: "I'm in", jealous: "So jealous", fun: "Have fun" } as const;
export type Reaction = keyof typeof REACTIONS;
export const REACTION_TARGETS = ["story", "post", "going", "board"] as const;
export type ReactionTarget = (typeof REACTION_TARGETS)[number];

async function guard<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (missingTable(e)) throw notSwitchedOn();
    throw e;
  }
}

async function nameOf(userId: string) {
  const [u] = await (await db()).query("select username from users where id = $1", [userId]);
  return u?.username ?? "Someone";
}

/** Who owns a target, what to call it in a notification, and where it lives. Null if the viewer can't see it. */
async function resolveTarget(viewerId: string, kind: ReactionTarget, id: string): Promise<{ ownerId: string; what: string; url: string } | null> {
  if (kind === "story") {
    const owner = await storyOwnerFor(viewerId, id);
    return owner ? { ownerId: owner, what: "your story", url: "/home" } : null;
  }
  if (kind === "post") {
    const p = await getPost(id, viewerId);
    return p && p.status === "published" ? { ownerId: p.userId, what: "your post", url: `/p/${p.id}` } : null;
  }
  if (kind === "going") {
    const g = await planOwnerFor(viewerId, id);
    return g ? { ownerId: g.ownerId, what: `your night out at ${g.title}`, url: `/activity/${g.activityId}` } : null;
  }
  const b = await boardItemOwnerFor(viewerId, id);
  return b ? { ownerId: b.ownerId, what: `${b.title} on your Life Board`, url: `/u/${b.username}?tab=board` } : null;
}

/** React to a friend's story, post, night out or board pick. null takes the reaction back. */
export async function react(userId: string, input: { kind?: unknown; id?: unknown; reaction?: unknown }): Promise<{ reaction: Reaction | null }> {
  const kind = input.kind as ReactionTarget;
  const id = typeof input.id === "string" ? input.id : "";
  if (!REACTION_TARGETS.includes(kind) || !id) throw new AppError(400, "Nothing to react to.");
  const reaction = input.reaction == null ? null : (String(input.reaction) as Reaction);
  if (reaction && !(reaction in REACTIONS)) throw new AppError(400, "Pick a reaction.");
  return guard(async () => {
    const t = await resolveTarget(userId, kind, id);
    if (!t) throw new AppError(404, "That isn't available.");
    if (t.ownerId === userId) throw new AppError(400, "That's yours.");
    const d = await db();
    if (!reaction) {
      await d.query("delete from reactions where user_id = $1 and target_kind = $2 and target_id = $3", [userId, kind, id]);
      return { reaction: null };
    }
    await d.query(
      `insert into reactions (user_id, target_kind, target_id, owner_id, reaction, created_at) values ($1,$2,$3,$4,$5,$6)
       on conflict (user_id, target_kind, target_id) do update set reaction = excluded.reaction, created_at = excluded.created_at`,
      [userId, kind, id, t.ownerId, reaction, now()],
    );
    const who = await nameOf(userId);
    await notify(t.ownerId, { kind: "reaction", title: `${who}: "${REACTIONS[reaction]}"`, body: `${who} reacted "${REACTIONS[reaction]}" to ${t.what}.`, url: t.url, dedupe: `react:${kind}:${id}:${userId}` });
    return { reaction };
  });
}

/** Your own reactions on a set of targets, so buttons can show what you picked. */
export async function myReactions(userId: string, kind: ReactionTarget, ids: string[]): Promise<Record<string, Reaction>> {
  if (!ids.length) return {};
  try {
    const rows = await (await db()).query("select target_id, reaction from reactions where user_id = $1 and target_kind = $2 and target_id = any($3::text[])", [userId, kind, ids]);
    return Object.fromEntries(rows.map((r) => [r.target_id, r.reaction]));
  } catch (e) {
    if (missingTable(e)) return {};
    throw e;
  }
}

// ---------- comments on posts ----------

export interface Comment { id: string; text: string; createdAt: string; author: Profile; canDelete: boolean }

export async function listComments(postId: string, viewerId: string): Promise<{ available: boolean; comments: Comment[] }> {
  const post = await getPost(postId, viewerId);
  if (!post) throw new AppError(404, "Post not found.");
  try {
    const rows = await (await db()).query(
      `select c.id as c_id, c.text as c_text, c.created_at as c_at, c.user_id as c_user, u.*
         from post_comments c join users u on u.id = c.user_id
        where c.post_id = $1 and c.status = 'published'
          and not exists (select 1 from user_blocks bk where (bk.blocker_id = $2 and bk.blocked_id = c.user_id) or (bk.blocker_id = c.user_id and bk.blocked_id = $2))
        order by c.created_at limit 300`,
      [postId, viewerId],
    );
    return {
      available: true,
      comments: rows.map((r) => ({ id: r.c_id, text: r.c_text, createdAt: new Date(r.c_at).toISOString(), author: toProfile(r), canDelete: r.c_user === viewerId || post.userId === viewerId })),
    };
  } catch (e) {
    if (missingTable(e)) return { available: false, comments: [] };
    throw e;
  }
}

export async function addComment(userId: string, postId: string, text: unknown) {
  const body = typeof text === "string" ? text.trim().slice(0, 500) : "";
  if (!body) throw new AppError(400, "Write something first.");
  const post = await getPost(postId, userId);
  if (!post || post.status !== "published") throw new AppError(404, "Post not found.");
  await guard(async () => {
    const d = await db();
    const [{ n }] = await d.query("select count(*)::int as n from post_comments where user_id = $1 and created_at > now() - interval '1 hour'", [userId]);
    if (n >= 60) throw new AppError(429, "That's a lot of comments. Take a break and try again soon.");
    await d.query("insert into post_comments (id, post_id, user_id, text, created_at) values ($1,$2,$3,$4,$5)", [newId("cmt"), postId, userId, body, now()]);
  });
  if (post.userId !== userId) {
    const who = await nameOf(userId);
    await notify(post.userId, { kind: "comment", title: `${who} commented on your post`, body: `${who}: ${body.slice(0, 140)}`, url: `/p/${postId}` });
  }
  return listComments(postId, userId);
}

/** Report a comment. It joins the reported accounts queue with the comment quoted, so deleting it can't hide it. */
export async function reportComment(userId: string, commentId: string) {
  const [c] = await (await db()).query("select c.text, c.post_id, u.username from post_comments c join users u on u.id = c.user_id where c.id = $1", [commentId]);
  if (!c || !(await getPost(c.post_id, userId))) throw new AppError(404, "Not found.");
  return reportUser(userId, c.username, { kind: "unsafe", reason: `Comment on /p/${c.post_id}: "${c.text}"` });
}

/** Report a story you can see. Curators get its address, so it can be checked after it expires. */
export async function reportStory(userId: string, storyId: string) {
  if (!(await storyOwnerFor(userId, storyId))) throw new AppError(404, "Not found.");
  const [s] = await (await db()).query("select s.media_url, s.caption, u.username from stories s join users u on u.id = s.user_id where s.id = $1", [storyId]);
  return reportUser(userId, s.username, { kind: "unsafe", reason: `Story: ${s.media_url}${s.caption ? ` "${s.caption}"` : ""}` });
}

export async function deleteComment(userId: string, commentId: string) {
  await guard(async () => {
    const rows = await (await db()).query(
      `delete from post_comments c using posts p where c.id = $1 and p.id = c.post_id and (c.user_id = $2 or p.user_id = $2) returning c.id`,
      [commentId, userId],
    );
    if (!rows.length) throw new AppError(404, "Not found.");
  });
}

// ---------- tagging friends in posts ----------

/** Tag friends (mutual follows) in your own post. Replaces the list; newly tagged people get a notification. */
export async function setPostTags(userId: string, postId: string, usernames: unknown): Promise<Profile[]> {
  const names = [...new Set((Array.isArray(usernames) ? usernames : []).filter((n): n is string => typeof n === "string").map((n) => n.toLowerCase().replace(/^@/, "")))].slice(0, 20);
  const d = await db();
  const [p] = await d.query("select user_id from posts where id = $1", [postId]);
  if (!p || p.user_id !== userId) throw new AppError(404, "Post not found.");
  return guard(async () => {
    const rows = names.length
      ? await d.query(
          `select u.id, exists (select 1 from follows a join follows b on b.follower_id = a.followee_id and b.followee_id = a.follower_id
                                 where a.follower_id = $1 and a.followee_id = u.id) as friend
             from users u where u.username = any($2::text[])`,
          [userId, names],
        )
      : [];
    if (rows.length < names.length || rows.some((r) => !r.friend)) throw new AppError(400, "You can only tag friends (people you follow who follow you back).");
    const ids: string[] = rows.map((r) => r.id).filter((id: string) => id !== userId);
    const before = new Set((await d.query("select user_id from post_tags where post_id = $1", [postId])).map((r) => r.user_id));
    await d.transaction(async (tx) => {
      await tx.query("delete from post_tags where post_id = $1", [postId]);
      for (const id of ids) await tx.query("insert into post_tags (post_id, user_id) values ($1,$2) on conflict do nothing", [postId, id]);
    });
    const who = await nameOf(userId);
    for (const id of ids.filter((x) => !before.has(x))) {
      await notify(id, { kind: "tag", title: `${who} tagged you in a post`, body: `${who} tagged you in a post. It shows on your profile under Tagged.`, url: `/p/${postId}`, dedupe: `tag:${postId}` });
    }
    return postTags(postId, userId);
  });
}

/** Take yourself off a post you were tagged in. */
export async function untagMe(userId: string, postId: string) {
  await guard(async () => (await db()).query("delete from post_tags where post_id = $1 and user_id = $2", [postId, userId]));
}

export async function postTags(postId: string, viewerId: string): Promise<Profile[]> {
  try {
    const rows = await (await db()).query(
      `select u.* from post_tags t join users u on u.id = t.user_id where t.post_id = $1
          and not exists (select 1 from user_blocks bk where (bk.blocker_id = $2 and bk.blocked_id = t.user_id) or (bk.blocker_id = t.user_id and bk.blocked_id = $2))
        order by u.username`,
      [postId, viewerId],
    );
    return rows.map(toProfile);
  } catch (e) {
    if (missingTable(e)) return [];
    throw e;
  }
}

/** Posts someone was tagged in, for the Tagged tab on their profile. */
export async function taggedPosts(userId: string, viewerId: string): Promise<PostView[]> {
  try {
    const rows = await (await db()).query(
      `${POST_VIEW_SQL} join post_tags t on t.post_id = p.id and t.user_id = $2
        where p.status = 'published' and not p.archived
          and not exists (select 1 from user_blocks bk where (bk.blocker_id = $1 and bk.blocked_id = p.user_id) or (bk.blocker_id = p.user_id and bk.blocked_id = $1))
        order by p.created_at desc limit 60`,
      [viewerId, userId],
    );
    return rows.map(toView);
  } catch (e) {
    if (missingTable(e)) return [];
    throw e;
  }
}

export async function exportInteractions(userId: string) {
  try {
    const d = await db();
    const [reactions, comments, stories] = await Promise.all([
      d.query("select target_kind, target_id, reaction, created_at from reactions where user_id = $1", [userId]),
      d.query("select post_id, text, created_at from post_comments where user_id = $1", [userId]),
      d.query("select id, media_url, caption, audience, created_at, expires_at from stories where user_id = $1", [userId]),
    ]);
    return { reactions, comments, stories };
  } catch (e) {
    if (missingTable(e)) return { reactions: [], comments: [], stories: [] };
    throw e;
  }
}

