// Comments on posts: replies, mentions, hearts (no counts), pins, and who may comment. Every comment goes
// through the word check first: abuse is refused, and anything doubtful waits for a curator before others see it.
import { notDemoSql } from "./demo";
import { isBlockedEitherWay } from "./blocks";
import { COMMENT_REPORT_KINDS, COMMENTS_FROM, type CommentReportKind, type CommentsFrom } from "./commentKinds";
import { db, newId, now } from "./db";
import { AppError, missingTable } from "./errors";
import { usesHiddenWord, type HoldReason, type Support } from "./moderation";
import { requireCanComment, screenText } from "./moderationServer";
import { notify } from "./notifications";
import { toProfile } from "./repo";
import { getPost } from "./social";
import type { PostView, Profile } from "./types";

const REPORTS_TO_HOLD = 2; // this many different members reporting a comment hides it until a curator looks
const MAX_PINS = 3;
const MAX_MENTIONS = 5;

export interface Comment {
  id: string;
  text: string;
  createdAt: string;
  author: Profile;
  parentId?: string;
  canDelete: boolean;
  pinned: boolean;
  liked: boolean;
  /** The person who made the post liked it. */
  likedByPoster: boolean;
  /** Waiting: only its author can see it. "yours" means the post's owner can show it (it used a word they hide). */
  waiting?: "curator" | "yours";
}
export interface CommentList {
  available: boolean;
  comments: Comment[];
  /** May this viewer comment? If not, why. */
  canComment: boolean;
  closed?: string;
  mine: boolean;
  /** Only for the post's owner. */
  settings?: { from: CommentsFrom; words: string[] };
}
export type AddResult = CommentList & { held?: boolean; support?: Support };

const asFrom = (v: unknown): CommentsFrom => (typeof v === "string" && v in COMMENTS_FROM ? (v as CommentsFrom) : "everyone");

async function hiddenWords(userId: string): Promise<string[]> {
  const [r] = await (await db()).query("select hidden_words from comment_settings where user_id = $1", [userId]);
  return Array.isArray(r?.hidden_words) ? r.hidden_words : [];
}

async function commentsFrom(postId: string): Promise<CommentsFrom> {
  const [r] = await (await db()).query("select comments_from from posts where id = $1", [postId]);
  return asFrom(r?.comments_from);
}

/** Why this person can't comment here, or null if they can. */
async function closedFor(post: PostView, userId: string, from: CommentsFrom): Promise<string | null> {
  if (from === "off") return "Comments are off for this post.";
  if (post.userId === userId || from === "everyone") return null;
  const [r] = await (await db()).query(
    `select exists(select 1 from follows where follower_id = $1 and followee_id = $2) as follows,
            exists(select 1 from follows where follower_id = $2 and followee_id = $1) as followed`,
    [userId, post.userId],
  );
  if (from === "followers") return r.follows ? null : `Only people who follow @${post.author.username} can comment.`;
  return r.follows && r.followed ? null : `Only friends of @${post.author.username} can comment.`;
}

export async function listComments(postId: string, viewerId: string): Promise<CommentList> {
  const post = await getPost(postId, viewerId);
  if (!post) throw new AppError(404, "Post not found.");
  const mine = post.userId === viewerId;
  try {
    const rows = await (await db()).query(
      `select c.id as c_id, c.text as c_text, c.created_at as c_at, c.user_id as c_user, c.parent_id as c_parent, c.status as c_status,
              c.hold_reason as c_hold, c.pinned_at as c_pin, u.*,
              exists (select 1 from comment_likes l where l.comment_id = c.id and l.user_id = $2) as c_liked,
              exists (select 1 from comment_likes l where l.comment_id = c.id and l.user_id = $3) as c_poster_liked
         from post_comments c join users u on u.id = c.user_id
        where c.post_id = $1 and ${notDemoSql("c.user_id")}
          and (c.status = 'published' or (c.status = 'held' and (c.user_id = $2 or (c.hold_reason = 'owner_words' and $2 = $3))))
          and not exists (select 1 from user_blocks bk where (bk.blocker_id = $2 and bk.blocked_id = c.user_id) or (bk.blocker_id = c.user_id and bk.blocked_id = $2))
        order by c.pinned_at is null, case when c.pinned_at is null then c.created_at end, c.pinned_at desc limit 500`,
      [postId, viewerId, post.userId],
    );
    const shown = new Set(rows.map((r) => r.c_id));
    const from = await commentsFrom(postId);
    const closed = await closedFor(post, viewerId, from);
    return {
      available: true,
      mine,
      canComment: !closed,
      closed: closed ?? undefined,
      settings: mine ? { from, words: await hiddenWords(viewerId) } : undefined,
      // A reply goes away with the comment it answers.
      comments: rows.filter((r) => !r.c_parent || shown.has(r.c_parent)).map((r) => ({
        id: r.c_id, text: r.c_text, createdAt: new Date(r.c_at).toISOString(), author: toProfile(r), parentId: r.c_parent ?? undefined,
        canDelete: r.c_user === viewerId || mine, pinned: !!r.c_pin, liked: !!r.c_liked, likedByPoster: !!r.c_poster_liked,
        waiting: r.c_status !== "held" ? undefined : r.c_hold === "owner_words" && mine && r.c_user !== viewerId ? "yours" : "curator",
      })),
    };
  } catch (e) {
    if (missingTable(e)) return { available: false, comments: [], canComment: false, mine };
    throw e;
  }
}

/** Tell the post's owner, the person replied to, and anyone mentioned. Only once a comment is public. */
async function announce(commentId: string) {
  const d = await db();
  const [c] = await d.query(
    `select c.id, c.text, c.user_id, c.post_id, u.username, p.user_id as owner_id, pc.user_id as parent_user
       from post_comments c join users u on u.id = c.user_id join posts p on p.id = c.post_id left join post_comments pc on pc.id = c.parent_id
      where c.id = $1 and c.status = 'published'`,
    [commentId],
  );
  if (!c) return;
  const told = new Set<string>([c.user_id]);
  const tell = async (userId: string, title: string) => {
    if (told.has(userId)) return;
    told.add(userId);
    if (await isBlockedEitherWay(c.user_id, userId)) return;
    await notify(userId, { kind: "comment", title, body: `${c.username}: ${c.text.slice(0, 140)}`, url: `/p/${c.post_id}#comments`, dedupe: `comment:${c.id}` });
  };
  if (c.parent_user) await tell(c.parent_user, `${c.username} replied to your comment`);
  await tell(c.owner_id, `${c.username} commented on your post`);
  const names = [...new Set([...String(c.text).matchAll(/(?<![\w@.])@([a-z0-9._]{3,24})/gi)].map((m) => m[1].toLowerCase().replace(/\.+$/, "")))].slice(0, MAX_MENTIONS);
  if (names.length) {
    for (const u of await d.query("select id from users where username = any($1::text[])", [names])) {
      if (await getPost(c.post_id, u.id)) await tell(u.id, `${c.username} mentioned you in a comment`);
    }
  }
}

export async function addComment(userId: string, postId: string, text: unknown, replyTo?: unknown): Promise<AddResult> {
  const body = typeof text === "string" ? text.trim().slice(0, 500) : "";
  if (!body) throw new AppError(400, "Write something first.");
  const post = await getPost(postId, userId);
  if (!post || post.status !== "published") throw new AppError(404, "Post not found.");
  await requireCanComment(userId);
  const closed = await closedFor(post, userId, await commentsFrom(postId));
  if (closed) throw new AppError(403, closed);
  const d = await db();
  let parentId: string | null = null;
  if (replyTo) {
    const [p] = await d.query("select id, parent_id, user_id from post_comments where id = $1 and post_id = $2 and status = 'published'", [String(replyTo), postId]);
    if (!p || (await isBlockedEitherWay(userId, p.user_id))) throw new AppError(404, "That comment isn't there any more.");
    parentId = p.parent_id ?? p.id; // one level of replies, like Instagram
  }
  const [r] = await d.query(
    `select count(*)::int as n, count(*) filter (where text = $2 and created_at > now() - interval '10 minutes')::int as same
       from post_comments where user_id = $1 and created_at > now() - interval '1 hour'`,
    [userId, body],
  );
  if (r.n >= 60) throw new AppError(429, "That's a lot of comments. Take a break and try again soon.");
  if (r.same >= 2) throw new AppError(429, "You've posted that a few times already.");

  const v = await screenText(userId, "comment", body);
  const own = post.userId === userId;
  let hold: HoldReason | "owner_words" | null = v.action === "hold" ? v.reason : null;
  // Sharing your own link or booking number under your own post is fine.
  if (own && (hold === "link" || hold === "contact")) hold = null;
  if (!hold && !own && usesHiddenWord(body, await hiddenWords(post.userId))) hold = "owner_words";
  const id = newId("cmt");
  await d.query("insert into post_comments (id, post_id, user_id, text, status, hold_reason, parent_id, created_at) values ($1,$2,$3,$4,$5,$6,$7,$8)", [
    id, postId, userId, body, hold ? "held" : "published", hold ?? "", parentId, now(),
  ]);
  if (!hold) await announce(id);
  return { ...(await listComments(postId, userId)), held: !!hold, support: v.support };
}

export async function deleteComment(userId: string, commentId: string) {
  const rows = await (await db()).query(
    `delete from post_comments c using posts p where c.id = $1 and p.id = c.post_id and (c.user_id = $2 or p.user_id = $2) returning c.id`,
    [commentId, userId],
  );
  if (!rows.length) throw new AppError(404, "Not found.");
}

/** A public comment this person can see, with the post it's on. */
async function visibleComment(userId: string, commentId: string) {
  const [c] = await (await db()).query("select c.*, u.username from post_comments c join users u on u.id = c.user_id where c.id = $1", [commentId]);
  const post = c && (await getPost(c.post_id, userId));
  if (!post || c.status !== "published" || (await isBlockedEitherWay(userId, c.user_id))) throw new AppError(404, "Not found.");
  return { c, post };
}

export async function likeComment(userId: string, commentId: string, like: boolean) {
  const { c } = await visibleComment(userId, commentId);
  const d = await db();
  if (!like) {
    await d.query("delete from comment_likes where comment_id = $1 and user_id = $2", [commentId, userId]);
    return { liked: false };
  }
  await d.query("insert into comment_likes (comment_id, user_id) values ($1,$2) on conflict do nothing", [commentId, userId]);
  if (c.user_id !== userId) {
    const [me] = await d.query("select username from users where id = $1", [userId]);
    await notify(c.user_id, { kind: "reaction", title: `${me.username} liked your comment`, body: c.text.slice(0, 140), url: `/p/${c.post_id}#comments`, dedupe: `clike:${commentId}:${userId}` });
  }
  return { liked: true };
}

export async function pinComment(userId: string, commentId: string, pin: boolean) {
  const { c, post } = await visibleComment(userId, commentId);
  if (post.userId !== userId) throw new AppError(403, "Only the person who posted can pin comments.");
  if (c.parent_id) throw new AppError(400, "You can pin comments, not replies.");
  const d = await db();
  if (pin && !c.pinned_at) {
    const [{ n }] = await d.query("select count(*)::int as n from post_comments where post_id = $1 and pinned_at is not null", [c.post_id]);
    if (n >= MAX_PINS) throw new AppError(400, `You can pin up to ${MAX_PINS} comments. Unpin one first.`);
  }
  await d.query("update post_comments set pinned_at = $2 where id = $1", [commentId, pin ? now() : null]);
  return listComments(c.post_id, userId);
}

/** The post's owner lets through a comment that used one of their hidden words. They can't release one a curator should read. */
export async function showComment(userId: string, commentId: string) {
  const [c] = await (await db()).query(
    "update post_comments c set status = 'published', hold_reason = '' from posts p where c.id = $1 and p.id = c.post_id and p.user_id = $2 and c.status = 'held' and c.hold_reason = 'owner_words' returning c.post_id",
    [commentId, userId],
  );
  if (!c) throw new AppError(404, "Not found.");
  await announce(commentId);
  return listComments(c.post_id, userId);
}

export async function reportComment(userId: string, commentId: string, kindIn?: unknown) {
  const { c } = await visibleComment(userId, commentId);
  if (c.user_id === userId) throw new AppError(400, "That's your own comment. You can delete it.");
  const kind: CommentReportKind = typeof kindIn === "string" && kindIn in COMMENT_REPORT_KINDS ? (kindIn as CommentReportKind) : "other";
  const d = await db();
  await d.query(
    "insert into comment_reports (id, comment_id, post_id, reporter_id, author_id, kind, snapshot) values ($1,$2,$3,$4,$5,$6,$7) on conflict (comment_id, reporter_id) do nothing",
    [newId("crp"), commentId, c.post_id, userId, c.user_id, kind, c.text],
  );
  // Reports a curator has already looked at don't count again.
  const [{ n }] = await d.query("select count(*)::int as n from comment_reports where comment_id = $1 and status = 'open'", [commentId]);
  if (n >= REPORTS_TO_HOLD) await d.query("update post_comments set status = 'held', hold_reason = 'reports', pinned_at = null where id = $1 and status = 'published'", [commentId]);
  return { ok: true };
}

/** Who can comment on this post, and the words this person hides under all their posts. */
export async function saveCommentSettings(userId: string, postId: string, input: { from?: unknown; words?: unknown }) {
  const d = await db();
  const [p] = await d.query("select user_id from posts where id = $1", [postId]);
  if (p?.user_id !== userId) throw new AppError(404, "Post not found.");
  if (typeof input.from === "string") {
    if (!(input.from in COMMENTS_FROM)) throw new AppError(400, "Pick who can comment.");
    await d.query("update posts set comments_from = $2 where id = $1", [postId, input.from]);
  }
  if (Array.isArray(input.words)) {
    const words = [...new Set(input.words.filter((x): x is string => typeof x === "string").map((x) => x.trim().toLowerCase().slice(0, 40)).filter(Boolean))].slice(0, 100);
    await d.query(
      "insert into comment_settings (user_id, hidden_words, updated_at) values ($1,$2::jsonb,now()) on conflict (user_id) do update set hidden_words = excluded.hidden_words, updated_at = now()",
      [userId, JSON.stringify(words)],
    );
  }
  return listComments(postId, userId);
}

// ---------- admin ----------

async function requireAdmin(adminId: string) {
  const [r] = await (await db()).query("select role from users where id = $1", [adminId]);
  if (r?.role !== "admin") throw new AppError(403, "Admins only.");
}

export interface CommentReview {
  id: string; postId: string; text: string; username: string; reason: HoldReason | "reports" | null; createdAt: string;
  /** Still showing to everyone (one report so far), or already removed by someone. */
  state: "waiting" | "showing" | "gone";
  reports: CommentReportKind[];
}
export interface Strike { id: string; username: string; place: string; reason: string; text: string; createdAt: string }

/** Comments waiting for a curator (possible crises first), and what was refused outright this month. */
export async function adminComments(adminId: string): Promise<{ queue: CommentReview[]; refused: Strike[] }> {
  await requireAdmin(adminId);
  const d = await db();
  const [held, reports, refused] = await Promise.all([
    d.query(
      `select c.*, u.username from post_comments c join users u on u.id = c.user_id
        where (c.status = 'held' and c.hold_reason <> 'owner_words')
        order by (c.hold_reason = 'crisis') desc, c.created_at limit 200`,
    ),
    d.query(
      `select r.*, u.username, c.status as c_status, c.created_at as c_at from comment_reports r join users u on u.id = r.author_id
         left join post_comments c on c.id = r.comment_id where r.status = 'open' order by r.created_at limit 300`,
    ),
    d.query("select s.*, u.username from moderation_strikes s join users u on u.id = s.user_id where s.created_at > now() - interval '30 days' order by s.created_at desc limit 50"),
  ]);
  const queue = new Map<string, CommentReview>();
  for (const c of held) {
    queue.set(c.id, { id: c.id, postId: c.post_id, text: c.text, username: c.username, reason: c.hold_reason || null, createdAt: new Date(c.created_at).toISOString(), state: "waiting", reports: [] });
  }
  for (const r of reports) {
    const item: CommentReview = queue.get(r.comment_id) ?? {
      id: r.comment_id, postId: r.post_id, text: r.snapshot, username: r.username, reason: null, createdAt: new Date(r.c_at ?? r.created_at).toISOString(),
      state: r.c_status === "published" ? "showing" : r.c_status === "held" ? "waiting" : "gone", reports: [],
    };
    item.reports.push(r.kind);
    queue.set(r.comment_id, item);
  }
  return {
    queue: [...queue.values()],
    refused: refused.map((s) => ({ id: s.id, username: s.username, place: s.place, reason: s.reason, text: s.text, createdAt: new Date(s.created_at).toISOString() })),
  };
}

export async function adminReviewComment(adminId: string, commentId: string, show: boolean) {
  await requireAdmin(adminId);
  const d = await db();
  const [before] = await d.query("select status, hold_reason, user_id, post_id, text from post_comments where id = $1", [commentId]);
  await d.query("update comment_reports set status = 'resolved' where comment_id = $1", [commentId]);
  if (!before) return; // its author already deleted it
  if (show) {
    await d.query("update post_comments set status = 'published', hold_reason = '' where id = $1 and status = 'held' and hold_reason <> 'owner_words'", [commentId]);
    // A comment hidden by reports was already announced once; the dedupe key stops a second message.
    if (before.status === "held") await announce(commentId);
    return;
  }
  await d.query("update post_comments set status = 'hidden', pinned_at = null where id = $1", [commentId]);
  if (before.status !== "hidden") {
    await notify(before.user_id, {
      kind: "comment_removed", title: "One of your comments was removed", dedupe: `cremoved:${commentId}`, url: "/guidelines",
      body: `A curator removed "${before.text.slice(0, 120)}" because it breaks the community guidelines. If you think that's a mistake, you can appeal from the guidelines page.`,
    });
  }
}
