import { cache } from "react";
import { hiddenDemo, notDemoSql } from "./demo";
import { notBlockedSql } from "./nameRules";
import { specificTags } from "./tags";
// Social layer: public profiles (Instagram-style), photo/video posts, Reels feed,
// follows, likes, account search and post reports. Life Boards stay private: saving
// a post puts it on the saver's own board, which nobody else can see.
import { citySql, DEFAULT_CITY, type CityId } from "./cities";
import { db, newId, now, type Tx } from "./db";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { notify } from "./notifications";
import { strangerMayBuzz } from "./push";
import { cleanCategory, cleanPronouns, isPreset, MAX_FORMER_NAMES, MAX_ORDER, MAX_PINS, styleOf, type ProfileStyle } from "./profileStyle";
import { cleanDesign, isPlain, onlyVisible, pickedIds, type ProfileDesign } from "./profileDesign";
import { cleanAspect, cleanFormat, cleanFraming, MAX_SLIDES, slidesOf, type Slide } from "./postMedia";
import { REPORT_KINDS, type ReportKind } from "./reportKinds";
export { REPORT_KINDS, type ReportKind };
export { searchAccounts } from "./people";
import { insertBoard, insertPost, toActivity, toBoard, toPost, toProfile } from "./repo";
import { objectExists, ownsPath, kindOfPath, publicUrl, removeObject } from "./storage";
import type { Activity, AccountType, BoardItem, Post, PostView, Profile } from "./types";
import { REAL_ACCOUNT } from "./accountReview";
import { farmSignals } from "./moderation";
import { screenProfileText, screenText } from "./moderationServer";
import { isPostTopic, TOPIC_CATEGORY, type PostTopic } from "./postTopics";
import type { About } from "./topics";
import { blockState, isBlockedEitherWay } from "./blocks";

// Posts from accounts you blocked, or that blocked you, never show up ($1 is the viewer).
const HIDE_BLOCKED = `${notDemoSql("p.user_id")} and not exists (select 1 from user_blocks bk where (bk.blocker_id = $1 and bk.blocked_id = p.user_id) or (bk.blocker_id = p.user_id and bk.blocked_id = $1))`;

// What this viewer may see on shared pages: nothing from blocked accounts, and signed-out visitors
// only see posts from public accounts (creators, businesses and our own demo accounts).
// (Suspended accounts are read through to_jsonb so these queries also work before supabase/025 adds the column.)
export const VISIBLE_AUTHOR = `${HIDE_BLOCKED} and ${REAL_ACCOUNT} and ($1 <> 'guest' or u.is_demo or u.account_type in ('creator','business'))`;

// ---------- usernames ----------

const USERNAME_RE = /^[a-z0-9._]{3,24}$/;
const RESERVED = new Set(["admin", "support", "help", "settings", "reels", "explore", "discover", "about", "api", "new", "archive", "firsts", "lively"]);

function slug(name: string): string {
  const s = name.toLowerCase().normalize("NFKD").replace(/[^a-z0-9._]+/g, "").replace(/^[._]+|[._]+$/g, "").slice(0, 18);
  return s.length >= 3 ? s : `${s || "user"}${"000".slice(s.length)}`;
}

const cleanUsername = (v: string) => v.trim().toLowerCase().replace(/^@/, "");

/** Throws, in words for the person typing, unless this account may have this username. */
async function requireFreeUsername(tx: Tx, userId: string, u: string) {
  if (!USERNAME_RE.test(u)) throw new AppError(400, "Usernames are 3–24 characters: letters, numbers, dots and underscores.");
  if (RESERVED.has(u)) throw new AppError(400, "That username is reserved.");
  if ((await tx.query("select 1 from users where username = $1 and id <> $2", [u, userId])).length) throw new AppError(409, "That username is taken.");
}

/** While someone types a new username: can they have it, and if not, why. */
export async function checkUsername(userId: string, raw: string): Promise<{ ok: boolean; message: string }> {
  const u = cleanUsername(raw);
  try {
    await requireFreeUsername(await db(), userId, u);
    await screenProfileText(null, "username", u);
    return { ok: true, message: `@${u} is available.` };
  } catch (e) {
    if (e instanceof AppError) return { ok: false, message: e.message };
    throw e;
  }
}

/**
 * Nobody has this username now: who had it last, under their new name. Null when this viewer couldn't open
 * that profile anyway, so a new name isn't given away to someone they blocked.
 */
export async function movedTo(username: string, viewerId: string): Promise<string | null> {
  const old = cleanUsername(username);
  if (!USERNAME_RE.test(old)) return null;
  const d = await db();
  if (await profileRow(d, old)) return null;
  const rows = await d.query("select * from users where profile_style @> $1::jsonb", [JSON.stringify({ formerNames: [{ name: old }] })]);
  const left = (r: Record<string, any>) => styleOf(r.profile_style).formerNames?.find((f) => f.name === old)?.at ?? "";
  const [row] = rows.sort((a, b) => left(b).localeCompare(left(a)));
  if (!row || row.suspended_at || hiddenDemo(row.id)) return null;
  if (viewerId === "guest" ? row.account_type === "person" : (await blockState(viewerId, row.id)).byThem) return null;
  return row.username;
}

/** Links in alerts people already have should open the new name, even once someone else takes the old one. */
async function renameInAlerts(tx: Tx, from: string, to: string) {
  await tx.query(
    `update notifications set url = '/' || split_part(url, '/', 2) || '/' || $2::text || substr(url, length(split_part(url, '/', 2)) + length($1::text) + 3)
     where split_part(url, '/', 2) in ('u', 'messages', 'stories') and split_part(split_part(url, '?', 1), '/', 3) = $1::text`, [from, to]);
}

/** Give a new account a unique handle based on their name (they can change it later). */
export async function assignUsername(tx: Tx, userId: string, name: string): Promise<string> {
  const base = slug(name);
  for (let i = 0; i < 50; i++) {
    const candidate = i === 0 && !RESERVED.has(base) ? base : `${base}${Math.floor(100 + Math.random() * 9900)}`;
    if (!(await tx.query("select 1 from users where username = $1", [candidate])).length) {
      await tx.query("update users set username = $2 where id = $1", [userId, candidate]);
      return candidate;
    }
  }
  throw new AppError(500, "Couldn't pick a username.");
}

/** Accounts created before profiles existed get a handle the first time it's needed. */
export async function ensureUsername(userId: string): Promise<string> {
  const d = await db();
  const [u] = await d.query("select username, name from users where id = $1", [userId]);
  if (!u) throw new AppError(404, "Not found.");
  return u.username || d.transaction((tx) => assignUsername(tx, userId, u.name));
}

// ---------- profiles ----------

async function profileRow(tx: Tx, username: string) {
  const [row] = await tx.query("select * from users where username = $1", [username.toLowerCase()]);
  return row ?? null;
}
/** The same, looked up once per page load. Only for showing a page: a save must read it afresh. */
const rowOnce = cache(async (username: string) => profileRow(await db(), username));

/** Just who they are, for a page's title and link previews. */
export async function publicProfile(username: string): Promise<Profile | null> {
  const row = await rowOnce(username);
  return !row || row.suspended_at || hiddenDemo(row.id) ? null : toProfile(row);
}

export async function getProfile(username: string, viewerId: string) {
  const d = await db();
  const row = await rowOnce(username);
  if (!row || row.suspended_at || hiddenDemo(row.id)) return null;
  const profile = toProfile(row);
  const isMe = profile.id === viewerId;
  const [block, design, [c]] = await Promise.all([isMe ? { byMe: false, byThem: false } : blockState(viewerId, profile.id), designFor(d, row, isMe), d.query(
    `select (select count(*)::int from posts where user_id = $1 and not archived and status = 'published') as posts,
            (select count(*)::int from follows where followee_id = $1 and ${notDemoSql("follower_id")}) as followers,
            (select count(*)::int from follows where follower_id = $1 and ${notDemoSql("followee_id")}) as following,
            exists(select 1 from follows where follower_id = $2 and followee_id = $1) as is_following,
            exists(select 1 from follows where follower_id = $1 and followee_id = $2) as follows_me`,
    [profile.id, viewerId],
  )]);
  // Someone who blocked you is simply not there for you.
  if (block.byThem) return null;
  return { profile, isMe, design, blockedByMe: block.byMe, isFollowing: !!c.is_following, followsMe: !isMe && !!c.follows_me, stats: { posts: c.posts, followers: c.followers, following: c.following } };
}

/** Their own layout, without posts this viewer can't see. Null: the standard grid. */
async function designFor(d: Tx, row: Record<string, any>, isMe: boolean): Promise<ProfileDesign | null> {
  const saved = styleOf(row.profile_style).design;
  if (!saved) return null;
  const design = cleanDesign(saved);
  const ids = pickedIds(design);
  if (!ids.length) return design;
  const live = await d.query(`select id from posts where user_id = $1 and not archived ${isMe ? "" : "and status = 'published'"} and id = any($2::text[])`, [row.id, ids]);
  return onlyVisible(design, new Set(live.map((r) => r.id as string)));
}

/** Save the layout of your profile. A plain one goes back to the standard grid. */
export async function saveProfileDesign(userId: string, input: unknown): Promise<{ design: ProfileDesign | null }> {
  const d = await db();
  const [cur] = await d.query("select * from users where id = $1", [userId]);
  if (!cur) throw new AppError(404, "Not found.");
  const design = cleanDesign(input);
  const before = new Set((styleOf(cur.profile_style).design?.sections ?? []).map((s) => s.title));
  for (const s of design.sections) if (s.title && !before.has(s.title)) await screenProfileText(userId, "section name", s.title);
  return d.transaction(async (tx) => {
    const [row] = await tx.query("select * from users where id = $1 for update", [userId]);
    const mine = new Set((await tx.query("select id from posts where user_id = $1 and not archived and id = any($2::text[])", [userId, pickedIds(design)])).map((r) => r.id as string));
    const next = isPlain(design) ? undefined : onlyVisible(design, mine);
    await saveStyle(tx, userId, { ...styleOf(row.profile_style), design: next });
    return { design: next ?? null };
  });
}

export async function updateProfile(
  userId: string,
  input: { username?: string; name?: string; bio?: string; website?: string; accountType?: AccountType; avatarPath?: string | null; banner?: unknown; pronouns?: unknown; category?: unknown },
): Promise<Profile> {
  // Check only what's changing, so someone with older words can still update their photo.
  const [cur] = await (await db()).query("select * from users where id = $1", [userId]);
  if (cur) {
    const changes = [
      ["username", input.username, cur.username], ["name", input.name, cur.name], ["bio", input.bio, cur.bio], ["pronouns", input.pronouns, styleOf(cur.profile_style).pronouns],
    ] as const;
    for (const [field, next, was] of changes) if (typeof next === "string" && next.trim() && next.trim() !== (was ?? "").trim()) await screenProfileText(userId, field, next);
  }
  const oldFiles: string[] = [];
  let leftName: string | undefined;
  const saved = await (await db()).transaction(async (tx) => {
    const [row] = await tx.query("select * from users where id = $1 for update", [userId]);
    if (!row) throw new AppError(404, "Not found.");
    const p = toProfile(row);
    if (typeof input.username === "string" && cleanUsername(input.username) !== p.username) {
      const u = cleanUsername(input.username);
      await requireFreeUsername(tx, userId, u);
      leftName = p.username || undefined;
      p.username = u;
    }
    if (typeof input.name === "string" && input.name.trim()) p.name = input.name.trim().slice(0, 60);
    if (typeof input.bio === "string") p.bio = input.bio.slice(0, 300);
    if (typeof input.website === "string") {
      const w = input.website.trim();
      if (w && !/^https:\/\/[^\s]+$/.test(w)) throw new AppError(400, "Website must start with https://");
      p.website = w || undefined;
    }
    if (input.accountType === "person" || input.accountType === "creator" || input.accountType === "business") p.accountType = input.accountType;
    const oldAvatar = /u\/[^/]+\/[a-f0-9]{24}\.\w+$/.exec(p.avatarUrl ?? "")?.[0];
    if (input.avatarPath === null) p.avatarUrl = undefined;
    else if (typeof input.avatarPath === "string") {
      if (!ownsPath(userId, input.avatarPath) || kindOfPath(input.avatarPath) !== "image") throw new AppError(400, "Pick a photo for your profile picture.");
      if (!(await objectExists(input.avatarPath))) throw new AppError(400, "That photo didn't finish uploading. Try again.");
      p.avatarUrl = publicUrl(input.avatarPath);
    }
    await tx.query("update users set username=$2, name=$3, bio=$4, website=$5, account_type=$6, avatar_url=$7 where id=$1", [
      userId, p.username, p.name, p.bio, p.website ?? null, p.accountType, p.avatarUrl ?? null,
    ]);
    if (leftName) await renameInAlerts(tx, leftName, p.username);
    if (oldAvatar && ownsPath(userId, oldAvatar) && !p.avatarUrl?.endsWith(oldAvatar)) oldFiles.push(oldAvatar);
    // Banner, pronouns, category and earlier usernames live in profile_style (supabase/028); only touched when they change.
    const was = styleOf(row.profile_style);
    const next: ProfileStyle = { ...was };
    if (leftName) next.formerNames = [...(was.formerNames ?? []).filter((f) => f.name !== leftName && f.name !== p.username), { name: leftName, at: now() }].slice(-MAX_FORMER_NAMES);
    if (typeof input.pronouns === "string") next.pronouns = cleanPronouns(input.pronouns);
    if (typeof input.category === "string") next.category = cleanCategory(input.category);
    if (input.banner !== undefined) {
      next.banner = await cleanBanner(userId, input.banner);
      if (was.banner?.path && was.banner.path !== next.banner?.path) oldFiles.push(was.banner.path);
    }
    if (JSON.stringify(next) !== JSON.stringify(was)) {
      const [out] = await saveStyle(tx, userId, next);
      return toProfile(out);
    }
    return p;
  }).catch((e) => {
    // Two people saved the same name at the same moment: the database lets only one have it.
    if ((e as { code?: string }).code === "23505") throw new AppError(409, "That username is taken.");
    throw e;
  });
  for (const f of oldFiles) await removeObject(f);
  return saved;
}

async function saveStyle(tx: Tx, userId: string, style: ProfileStyle) {
  try {
    return await tx.query("update users set profile_style = $2::jsonb where id = $1 returning *", [userId, JSON.stringify(style)]);
  } catch (e) {
    throw missingTable(e) ? notSwitchedOn() : e;
  }
}

/** A banner is a photo they uploaded for it, or one of our ready-made ones. */
async function cleanBanner(userId: string, input: unknown): Promise<ProfileStyle["banner"]> {
  if (input === null) return undefined;
  const b = (input ?? {}) as { path?: unknown; preset?: unknown };
  if (isPreset(b.preset)) return { preset: b.preset };
  if (typeof b.path !== "string" || !ownsPath(userId, b.path) || kindOfPath(b.path) !== "image") throw new AppError(400, "Pick a photo for your banner.");
  if (!(await objectExists(b.path))) throw new AppError(400, "That photo didn't finish uploading. Try again.");
  return { path: b.path, url: publicUrl(b.path) };
}

/** Take down someone's banner, profile photo or profile layout (reported accounts). They're told, and can add another. */
export async function adminClearProfilePicture(adminId: string, username: string, what: "banner" | "avatar" | "design") {
  const d = await db();
  if (!(await isAdmin(d, adminId))) throw new AppError(403, "Admins only.");
  const row = await profileRow(d, username);
  if (!row) throw new AppError(404, "Account not found.");
  if (what === "design") await saveProfileDesign(row.id, null);
  else await updateProfile(row.id, what === "banner" ? { banner: null } : { avatarPath: null });
  await notify(row.id, {
    kind: "post_hidden", title: what === "banner" ? "Your banner was taken down" : what === "design" ? "Your profile layout was reset" : "Your profile photo was taken down",
    body: `A curator ${what === "design" ? "reset it because the section names or arrangement break" : "removed it because it breaks"} the community guidelines. You can ${what === "design" ? "design it again" : "add a different one"}. If you think that's a mistake, use the Contact page.`,
    url: "/guidelines", dedupe: `clear-${what}:${row.id}:${now()}`,
  });
}

// ---------- your grid: pinned posts and your own order ----------

/** Keep a post at the front of your profile, newest pin first. */
export async function pinPost(userId: string, postId: string, pin: boolean): Promise<{ pinned: boolean }> {
  return (await db()).transaction(async (tx) => {
    const [row] = await tx.query("select * from users where id = $1 for update", [userId]);
    const post = await ownedPost(tx, userId, postId);
    if (pin && post.archived) throw new AppError(400, "Show this post on your profile first, then pin it.");
    const style = styleOf(row.profile_style);
    // Deleted and archived posts give their place back.
    const live = new Set((await tx.query("select id from posts where user_id = $1 and not archived and id = any($2::text[])", [userId, style.pins ?? []])).map((r) => r.id as string));
    const pins = (style.pins ?? []).filter((id) => live.has(id) && id !== postId);
    if (pin && pins.length >= MAX_PINS) throw new AppError(400, `You can pin up to ${MAX_PINS} posts. Unpin one first.`);
    await saveStyle(tx, userId, { ...style, pins: pin ? [postId, ...pins] : pins });
    return { pinned: pin };
  });
}

/** Save the arrangement of your grid. New posts still appear at the front, after your pins. No ids: back to newest first. */
export async function arrangeGrid(userId: string, input: { order?: unknown; pins?: unknown }): Promise<{ order: string[]; pins: string[] }> {
  const ids = (v: unknown, max: number) => [...new Set(Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : [])].slice(0, max);
  const order = ids(input.order, MAX_ORDER);
  const pins = ids(input.pins, MAX_PINS + 1);
  if (pins.length > MAX_PINS) throw new AppError(400, `You can pin up to ${MAX_PINS} posts. Unpin one first.`);
  return (await db()).transaction(async (tx) => {
    const [row] = await tx.query("select * from users where id = $1 for update", [userId]);
    if (!row) throw new AppError(404, "Not found.");
    const mine = new Set((await tx.query("select id from posts where user_id = $1 and not archived and id = any($2::text[])", [userId, [...order, ...pins]])).map((r) => r.id as string));
    const next = { order: order.filter((id) => mine.has(id)), pins: pins.filter((id) => mine.has(id)) };
    await saveStyle(tx, userId, { ...styleOf(row.profile_style), ...next });
    return next;
  });
}

/** Accounts to follow when your Following page is still empty: people and places that have posted something. */
export async function suggestedAccounts(viewerId: string, limit = 8): Promise<Profile[]> {
  const rows = await (await db()).query(
    `select u.* from users u
      where u.username is not null and u.role = 'user' and u.id <> $1 and ${REAL_ACCOUNT}
        and exists (select 1 from posts p where p.user_id = u.id and p.status = 'published' and not p.archived)
        and not exists (select 1 from follows f where f.follower_id = $1 and f.followee_id = u.id)
        and not exists (select 1 from user_blocks b where (b.blocker_id = $1 and b.blocked_id = u.id) or (b.blocker_id = u.id and b.blocked_id = $1))
      order by (select count(*) from follows f where f.followee_id = u.id and ${notDemoSql("f.follower_id")}) desc, u.username
      limit $2`,
    [viewerId, limit],
  );
  return rows.map(toProfile);
}

// ---------- follows ----------

/**
 * A friend request: without this, nobody knew to follow back and become friends. Once per person, however
 * often they unfollow and follow again. Returns what to tell the person who followed.
 */
async function tellFollowed(followerId: string, to: { id: string; name: string; username: string; account_type: string }): Promise<string> {
  const d = await db();
  const [me] = await d.query(
    "select name, username, is_demo, exists(select 1 from follows where follower_id = $2 and followee_id = $1) as mutual from users where id = $1", [followerId, to.id]);
  const them = to.name || to.username;
  const plain = `You're following ${them}`;
  if (!me?.username || me.is_demo) return plain;
  const who = me.name || me.username;
  if (me.mutual) {
    await notify(to.id, { kind: "new_follower", title: `You and ${who} are friends now`, body: "You follow each other, so you can make plans and share boards together.", url: `/u/${me.username}`, dedupe: `friends:${followerId}` });
    return `You and ${them} are friends now`;
  }
  // Creators and businesses would get one of these for every follower.
  if (to.account_type !== "person") return plain;
  const told = await notify(to.id, { kind: "new_follower", title: `${who} sent you a friend request`, body: "They followed you. Follow back and you're friends.", url: `/u/${me.username}`, dedupe: `follow:${followerId}`, push: await strangerMayBuzz(to.id) });
  return told ? `Friend request sent to ${them}` : plain;
}

export async function setFollow(userId: string, username: string, follow: boolean) {
  const d = await db();
  const row = await profileRow(d, username);
  if (!row) throw new AppError(404, "Account not found.");
  if (row.id === userId) throw new AppError(400, "You can't follow yourself.");
  if (follow && (await isBlockedEitherWay(userId, row.id))) throw new AppError(404, "Account not found.");
  let notice: string | undefined;
  if (follow) {
    const added = await d.query("insert into follows (follower_id, followee_id) values ($1,$2) on conflict do nothing returning follower_id", [userId, row.id]);
    if (added.length) notice = await tellFollowed(userId, row as Parameters<typeof tellFollowed>[1]);
  }
  else await d.query("delete from follows where follower_id = $1 and followee_id = $2", [userId, row.id]);
  const [{ n }] = await d.query(`select count(*)::int as n from follows where followee_id = $1 and ${notDemoSql("follower_id")}`, [row.id]);
  return { following: follow, followers: n, notice };
}

/** Which of these accounts someone follows. */
export async function followsAmong(userId: string, usernames: string[]): Promise<string[]> {
  if (!usernames.length) return [];
  return (await (await db()).query("select u.username from follows f join users u on u.id = f.followee_id where f.follower_id = $1 and u.username = any($2::text[])", [userId, usernames])).map((r) => r.username);
}

export async function listFollows(username: string, type: "followers" | "following", viewerId: string): Promise<Profile[]> {
  const d = await db();
  const row = await profileRow(d, username);
  if (!row || row.suspended_at || (row.id !== viewerId && (await blockState(viewerId, row.id)).byThem)) throw new AppError(404, "Account not found.");
  const [them, me] = type === "followers" ? ["follower_id", "followee_id"] : ["followee_id", "follower_id"];
  return (await d.query(
    `select u.* from follows f join users u on u.id = f.${them} where f.${me} = $1 and ${notDemoSql("u.id")} and to_jsonb(u)->>'suspended_at' is null
        and not exists (select 1 from user_blocks bk where bk.blocker_id = u.id and bk.blocked_id = $2) order by f.created_at desc limit 200`,
    [row.id, viewerId],
  )).map(toProfile);
}

// ---------- posts ----------

export const POST_VIEW_SQL = `
  select p.*, a.title as activity_title, u.id as a_id, u.username as a_username, u.name as a_name, u.bio as a_bio,
         u.avatar_url as a_avatar_url, u.website as a_website, u.account_type as a_account_type, u.is_demo as a_is_demo,
         (select count(*)::int from post_likes l where l.post_id = p.id and ${notDemoSql("l.user_id")}) as likes,
         exists(select 1 from post_likes l where l.post_id = p.id and l.user_id = $1) as liked
    from posts p
    join users u on u.id = p.user_id
    left join activities a on a.id = p.activity_id and a.status = 'published'`;

export function toView(r: Record<string, any>): PostView {
  return {
    ...toPost(r),
    author: toProfile({ id: r.a_id, username: r.a_username, name: r.a_name, bio: r.a_bio, avatar_url: r.a_avatar_url, website: r.a_website, account_type: r.a_account_type, is_demo: r.a_is_demo }),
    likes: r.likes,
    liked: !!r.liked,
    activityTitle: r.activity_title ?? undefined,
  };
}

/** Grid for a profile. The archive tab is only ever shown to the owner. */
export async function profilePosts(username: string, viewerId: string, tab: "posts" | "videos" | "archive" = "posts"): Promise<PostView[]> {
  const d = await db();
  const row = await rowOnce(username);
  if (!row || hiddenDemo(row.id)) return [];
  const isMe = row.id === viewerId;
  if (tab === "archive" && !isMe) throw new AppError(403, "Only you can see your archive.");
  const where = [
    "p.user_id = $2",
    tab === "archive" ? "p.archived" : "not p.archived",
    isMe ? "true" : "p.status = 'published'",
    tab === "videos" ? "p.media_kind = 'video'" : "true",
  ].join(" and ");
  // The main grid follows its owner's arrangement: pins, then anything new, then their own order.
  const { pins = [], order = [] } = tab === "posts" ? styleOf(row.profile_style) : {};
  if (!pins.length && !order.length) return (await d.query(`${POST_VIEW_SQL} where ${where} order by p.created_at desc limit 300`, [viewerId, row.id])).map(toView);
  const rows = await d.query(
    `${POST_VIEW_SQL} where ${where}
      order by array_position($3::text[], p.id) nulls last, array_position($4::text[], p.id) nulls first, p.created_at desc limit 300`,
    [viewerId, row.id, pins, order],
  );
  return rows.map(toView).map((p) => (pins.includes(p.id) ? { ...p, pinned: true } : p));
}

export async function followingIds(viewerId: string): Promise<Set<string>> {
  return new Set((await (await db()).query("select followee_id from follows where follower_id = $1", [viewerId])).map((r) => r.followee_id as string));
}

/** Reels: everything public, newest first, with accounts you follow pulled forward. */
export async function reelsFeed(viewerId: string, opts: { startId?: string; limit?: number; where?: (from: number) => { sql: string; params: unknown[] } } = {}): Promise<PostView[]> {
  const d = await db();
  const only = opts.where?.(3) ?? { sql: "true", params: [] };
  const rows = await d.query(
    `${POST_VIEW_SQL}
      left join follows f on f.follower_id = $1 and f.followee_id = p.user_id
     where p.status = 'published' and not p.archived and ${HIDE_BLOCKED} and ${REAL_ACCOUNT} and ${only.sql}
     order by (p.media_kind = 'video' and not p.is_demo) desc,
              (extract(epoch from p.created_at) + case when f.follower_id is not null then 3*86400 else 0 end) desc
     limit $2`,
    [viewerId, opts.limit ?? 60, ...only.params],
  );
  const posts = rows.map(toView);
  if (opts.startId) {
    const i = posts.findIndex((p) => p.id === opts.startId);
    if (i > 0) return [...posts.slice(i), ...posts.slice(0, i)];
    if (i < 0) {
      const start = await getPost(opts.startId, viewerId);
      if (start) return [start, ...posts];
    }
  }
  return posts;
}

async function isAdmin(tx: Tx, userId: string) {
  const [r] = await tx.query("select role from users where id = $1", [userId]);
  return r?.role === "admin";
}

/** The pictures of saved posts on a board, in one trip: the same rules as getPost, without what only a post's own page needs. */
export async function postCovers(ids: string[], viewerId: string): Promise<Map<string, PostView>> {
  const want = [...new Set(ids)];
  if (!want.length) return new Map();
  const rows = await (await db()).query(
    `${POST_VIEW_SQL} where p.id = any($2::text[]) and (p.user_id = $1 or (not p.archived and ${notBlockedSql("$1", "p.user_id")}
       and (p.status = 'published' or exists (select 1 from users v where v.id = $1 and v.role = 'admin'))))`,
    [viewerId, want],
  );
  return new Map(rows.filter((r) => !hiddenDemo(r.user_id)).map((r) => [r.id as string, toView(r)]));
}

export async function getPost(postId: string, viewerId: string): Promise<PostView | null> {
  const d = await db();
  const [row] = await d.query(`${POST_VIEW_SQL} where p.id = $2`, [viewerId, postId]);
  if (!row || hiddenDemo(row.user_id)) return null;
  const v = toView(row);
  if (v.userId === viewerId) {
    const [me] = await d.query("select * from users where id = $1", [viewerId]);
    return { ...v, pinned: !!styleOf(me?.profile_style).pins?.includes(v.id) };
  }
  if (v.archived) return null;
  if (viewerId !== "guest" && (await isBlockedEitherWay(viewerId, v.userId))) return null;
  if (v.status !== "published" && !(await isAdmin(d, viewerId))) return null;
  return v;
}

export interface NewPostInput {
  path: string;
  caption?: string;
  activityId?: string;
  rightsConfirmed?: boolean;
  sponsored?: boolean;
  /** What it's about (lib/postTopics.ts), when it isn't tagged to a place or idea. */ topic?: string;
  format?: string;
  aspect?: string;
  /** Every slide in order (the first must be `path`). Older clients send only `path`. */
  slides?: { path: string; filter?: string; x?: number; y?: number; start?: number; end?: number; /** A video's still, uploaded beside it. */ poster?: string }[];
}

const MAX_POSTS_A_DAY = 10; // real people don't post more; clip farms do
const AUTO = "Automatic check: ";

interface CaptionCheck { hide: boolean; kind: ReportKind; reason: string }
/** Refuses abuse. Doubtful words hide the post until a curator looks; hints of a clip or meme page only flag it. */
async function checkCaption(userId: string, caption: string): Promise<CaptionCheck> {
  const v = await screenText(userId, "caption", caption);
  if (v.action === "hold" && ["sensitive", "slur", "insult", "crisis"].includes(v.reason)) return { hide: true, kind: "unsafe", reason: `${AUTO}hidden until a curator looks (${v.reason})` };
  const farm = farmSignals(caption);
  return { hide: false, kind: "clip", reason: farm.length ? `${AUTO}${farm.join(", ")}` : "" };
}
/** Put a flagged post in the reported posts queue, once. */
async function fileCheck(post: Post, c: CaptionCheck) {
  if (!c.reason) return;
  const d = await db();
  if ((await d.query("select 1 from post_reports where post_id = $1 and status = 'open' and reason = $2", [post.id, c.reason])).length) return;
  await d.query("insert into post_reports (id, user_id, post_id, reason, kind, status, created_at) values ($1,$2,$3,$4,$5,'open',$6)", [newId("prp"), post.userId, post.id, c.reason, c.kind, now()]);
}

export async function createPost(userId: string, input: NewPostInput): Promise<Post> {
  const path = String(input.path || "");
  if (!input.rightsConfirmed) throw new AppError(400, "Please confirm you made this (or have permission), including any music or audio.");
  const format = cleanFormat(input.format);
  const raw = Array.isArray(input.slides) && input.slides.length ? input.slides : [{ path }];
  if (raw.length > MAX_SLIDES) throw new AppError(400, `A post can have up to ${MAX_SLIDES} photos.`);
  if (String(raw[0]?.path) !== path) throw new AppError(400, "Upload a photo or video first.");
  const slides: Slide[] = [];
  for (const r of raw) {
    const p = String(r?.path || "");
    if (!ownsPath(userId, p)) throw new AppError(400, "Upload a photo or video first.");
    if (slides.some((x) => x.path === p)) continue;
    const kind = kindOfPath(p);
    const still = kind === "video" ? String(r.poster || "") : "";
    // A still that didn't make it never costs someone their post.
    const poster = still && ownsPath(userId, still) && kindOfPath(still) === "image" && (await objectExists(still)) ? { poster: publicUrl(still), posterPath: still } : {};
    slides.push({ kind, url: publicUrl(p), path: p, ...cleanFraming(r as Record<string, unknown>, kind), ...poster });
  }
  if (slides.length > 1 && slides.some((x) => x.kind === "video")) throw new AppError(400, "Share one video on its own, or up to 10 photos together.");
  if (format === "reel" && slides[0].kind !== "video") throw new AppError(400, "Reels are videos. To share photos, choose Post.");
  for (const x of slides) if (!(await objectExists(x.path!))) throw new AppError(400, "That file didn't finish uploading. Try again.");
  const caption = String(input.caption || "").slice(0, 2200);
  const check = await checkCaption(userId, caption);
  const d = await db();
  const [{ today }] = await d.query("select count(*)::int as today from posts where user_id = $1 and created_at > now() - interval '1 day'", [userId]);
  if (today >= MAX_POSTS_A_DAY) throw new AppError(429, `You can share ${MAX_POSTS_A_DAY} posts a day. Pick your favourites and come back tomorrow.`);
  let activityId: string | undefined;
  if (input.activityId) {
    const [a] = await d.query("select id from activities where id = $1 and status = 'published'", [input.activityId]);
    activityId = a?.id;
  }
  const post: Post = {
    id: newId("pst"), userId, mediaKind: slides[0].kind, mediaUrl: slides[0].url, storagePath: path,
    caption, activityId, archived: false, status: check.hide ? "hidden" : "published", isDemo: false, createdAt: now(),
  };
  await insertPost(d, post);
  if (isPostTopic(input.topic)) await d.query("update posts set topic = $2 where id = $1", [post.id, input.topic]);
  await fileCheck(post, check);
  // Creators (supabase/011): keep a record of the rights confirmation and label paid partnerships.
  post.sponsored = !!input.sponsored;
  await d.query("update posts set rights_confirmed_at = now(), sponsored = $2 where id = $1", [post.id, post.sponsored]).catch((e) => {
    if (!missingTable(e)) throw e;
  });
  // Instagram-style posting (supabase/013): format, crop shape, carousel slides and framing.
  post.format = format;
  post.aspect = cleanAspect(input.aspect, format);
  const framed = slides.length > 1 || slides.some((x) => Object.keys(x).length > 3);
  post.slides = framed ? slides : undefined;
  await d.query("update posts set format = $2, aspect = $3, slides = $4::jsonb where id = $1", [post.id, post.format, post.aspect, JSON.stringify(post.slides ?? [])]).catch((e) => {
    if (!missingTable(e)) throw e;
  });
  return post;
}

async function ownedPost(tx: Tx, userId: string, postId: string): Promise<Post> {
  const [row] = await tx.query("select * from posts where id = $1 and user_id = $2", [postId, userId]);
  if (!row) throw new AppError(404, "Post not found.");
  return toPost(row);
}

export async function updatePost(userId: string, postId: string, patch: { archived?: boolean; caption?: string }): Promise<Post> {
  const caption = typeof patch.caption === "string" ? patch.caption.slice(0, 2200) : undefined;
  const check = caption === undefined ? null : await checkCaption(userId, caption);
  const post = await (await db()).transaction(async (tx) => {
    const p = await ownedPost(tx, userId, postId);
    if (typeof patch.archived === "boolean") p.archived = patch.archived;
    if (caption !== undefined) p.caption = caption;
    if (check?.hide) p.status = "hidden";
    await tx.query("update posts set archived = $2, caption = $3, status = $4 where id = $1", [p.id, p.archived, p.caption, p.status]);
    return p;
  });
  if (check) await fileCheck(post, check);
  return post;
}

export async function deletePost(userId: string, postId: string) {
  const d = await db();
  const [row] = await d.query("select * from posts where id = $1", [postId]);
  if (!row || (row.user_id !== userId && !(await isAdmin(d, userId)))) throw new AppError(404, "Post not found.");
  const extra = await (await import("./postMore")).morePhotos(postId); // loaded here because that file uses this one
  await d.query("delete from posts where id = $1", [postId]);
  const paths = new Set<string>([...extra, row.storage_path, ...(Array.isArray(row.slides) ? row.slides.flatMap((x: Slide) => [x.path, x.posterPath]) : [])].filter(Boolean));
  for (const p of paths) await removeObject(p);
}

/** What posts are about, for matching them to someone's taste: the idea they're tagged to, their topic and the caption. */
export async function aboutPosts(posts: Pick<Post, "id" | "caption" | "activityId">[]): Promise<Map<string, About>> {
  if (!posts.length) return new Map();
  const rows = await (await db()).query("select p.id, p.topic, a.category, a.tags, a.title from posts p left join activities a on a.id = p.activity_id and a.status = 'published' where p.id = any($1::text[])", [posts.map((p) => p.id)]);
  const by = new Map(rows.map((r) => [r.id as string, r]));
  return new Map(posts.map((p) => {
    const r = by.get(p.id);
    return [p.id, { category: r?.category ?? (r?.topic ? TOPIC_CATEGORY[r.topic as PostTopic] : undefined), tags: r?.tags ?? [], title: [r?.title, p.caption.slice(0, 300)].filter(Boolean).join(" | ") }];
  }));
}
/** Learn from a post someone liked or saved. Your own posts teach nothing: you already know what you're into. */
async function learnFromPost(userId: string, post: PostView, signal: "like" | "save", undo = false) {
  if (post.userId === userId) return;
  const about = (await aboutPosts([post])).get(post.id);
  if (about) await (await import("./services")).learnAbout(userId, about, signal, undo);
}

export async function setLike(userId: string, postId: string, like: boolean) {
  const d = await db();
  const post = await getPost(postId, userId);
  if (!post) throw new AppError(404, "Post not found.");
  const changed = like
    ? await d.query("insert into post_likes (user_id, post_id) values ($1,$2) on conflict do nothing returning 1 as ok", [userId, postId])
    : await d.query("delete from post_likes where user_id = $1 and post_id = $2 returning 1 as ok", [userId, postId]);
  if (changed.length) await learnFromPost(userId, post, "like", !like);
  const [{ n }] = await d.query(`select count(*)::int as n from post_likes where post_id = $1 and ${notDemoSql("user_id")}`, [postId]);
  return { liked: like, likes: n };
}

/** Saving a post puts it on your own (private) Life Board. */
export async function savePost(userId: string, postId: string): Promise<BoardItem> {
  const post = await getPost(postId, userId);
  if (!post) throw new AppError(404, "Post not found.");
  let fresh = false;
  const saved = await (await db()).transaction(async (tx) => {
    const activityId = post.activityTitle ? post.activityId : undefined; // only link ideas that are live
    const [existing] = await tx.query("select * from board_items where user_id = $1 and (post_id = $2 or ($3::text is not null and activity_id = $3))", [userId, postId, activityId ?? null]);
    if (existing) {
      const item = toBoard(existing);
      if (!item.postId) {
        // Already saved the idea; remember the post too so the board shows its photo or video.
        await tx.query("update board_items set post_id = $2 where id = $1", [item.id, postId]);
        item.postId = postId;
      }
      return item;
    }
    let title = post.caption.split("\n")[0].trim().slice(0, 80) || `Post by @${post.author.username}`;
    let theme = "saved posts";
    if (activityId) {
      const [a] = await tx.query("select * from activities where id = $1", [activityId]);
      if (a) ({ title, category: theme } = toActivity(a));
    }
    const item: BoardItem = {
      id: newId("brd"), userId, activityId, postId: post.id, title, state: "curious", theme, notes: "",
      links: [], isPrivate: true, createdAt: now(), updatedAt: now(),
    };
    await insertBoard(tx, item);
    fresh = true;
    return item;
  });
  if (fresh) await learnFromPost(userId, post, "save");
  return saved;
}


export async function reportPost(userId: string, postId: string, reason: string, kind: string = "other") {
  const d = await db();
  if (!(await getPost(postId, userId))) throw new AppError(404, "Post not found.");
  const k: ReportKind = kind in REPORT_KINDS ? (kind as ReportKind) : "other";
  const r = { id: newId("prp"), userId, postId, reason: String(reason || "").slice(0, 500), kind: k, status: "open", createdAt: now() };
  await d.query("insert into post_reports (id,user_id,post_id,reason,status,created_at) values ($1,$2,$3,$4,$5,$6)", [r.id, userId, postId, r.reason, r.status, r.createdAt]);
  await d.query("update post_reports set kind = $2 where id = $1", [r.id, k]).catch((e) => {
    if (!missingTable(e)) throw e;
  });
  return r;
}

// ---------- admin ----------

export async function adminPostReports(adminId: string) {
  const d = await db();
  if (!(await isAdmin(d, adminId))) throw new AppError(403, "Admins only.");
  const rows = await d.query(
    `select r.*, r.id, r.reason, r.created_at, p.id as post_id, p.media_url, p.media_kind, p.slides, p.caption, p.status, u.username
       from post_reports r join posts p on p.id = r.post_id join users u on u.id = p.user_id
      where r.status = 'open' order by r.created_at desc`,
    // copyright and privacy reports are sorted first below
  );
  const urgent = (k?: string) => (k === "copyright" || k === "privacy" ? 0 : 1);
  rows.sort((a, b) => urgent(a.kind) - urgent(b.kind));
  return rows.map((r) => ({ id: r.id, reason: r.reason, kind: (r.kind ?? "other") as ReportKind, postId: r.post_id, slide: slidesOf(toPost({ ...r, id: r.post_id }))[0], caption: r.caption, status: r.status, username: r.username }));
}

/** "untag" leaves the post up but takes it out of the skill pages: fine as a post, wrong as a lesson. */
export async function adminResolvePostReport(adminId: string, reportId: string, hide: boolean, untag = false) {
  const taken = await (await db()).transaction(async (tx) => {
    if (!(await isAdmin(tx, adminId))) throw new AppError(403, "Admins only.");
    const [r] = await tx.query("update post_reports set status = 'resolved' where id = $1 returning *", [reportId]);
    if (!r) throw new AppError(404, "Report not found.");
    if (untag) {
      await tx.query("delete from post_skills where post_id = $1", [r.post_id]);
      await tx.query("update post_reports set status = 'resolved' where post_id = $1 and kind = 'wrong'", [r.post_id]);
      const [p] = await tx.query("select user_id from posts where id = $1", [r.post_id]);
      return p ? { userId: p.user_id as string, postId: r.post_id as string, kind: "untag" as const } : null;
    }
    if (!hide) {
      // Hidden by the automatic check, and a curator says it's fine.
      if (String(r.reason).startsWith(`${AUTO}hidden`)) await tx.query("update posts set status = 'published' where id = $1", [r.post_id]);
      return null;
    }
    const auto = String(r.reason).startsWith(`${AUTO}hidden`);
    const [p] = await tx.query("update posts set status = 'hidden' where id = $1 and (status <> 'hidden' or $2) returning user_id", [r.post_id, auto]);
    return p ? { userId: p.user_id as string, postId: r.post_id as string, kind: (r.kind ?? "other") as ReportKind } : null;
  });
  // Tell the creator, so a takedown is never a mystery.
  if (taken?.kind === "untag") {
    await notify(taken.userId, { kind: "post_hidden", title: "Your video was taken off the skill pages", body: "Someone said the how-to could teach a mistake or get a person hurt, and a curator agreed. Your post is still up. If you think that's wrong, you can appeal from the community guidelines page.", url: `/p/${taken.postId}`, dedupe: `untag:${taken.postId}` });
  } else if (taken) {
    const why = taken.kind === "copyright" ? "someone said it uses their video, photo or music without permission" : taken.kind === "privacy" ? "someone shown in it said they didn't agree to be posted" : taken.kind === "wrong" ? "it showed a how-to that could get someone hurt" : taken.kind === "clip" ? "it looks like a meme, a clip or someone else's work, and Lively is for things people do themselves" : "it was reported and a curator found it breaks the community rules";
    await notify(taken.userId, { kind: "post_hidden", title: "One of your posts was taken down", body: `A curator hid one of your posts because ${why}. If you think that's a mistake, you can appeal from the community guidelines page.`, url: `/p/${taken.postId}`, dedupe: `hidden:${taken.postId}` });
  }
}

export async function getOwnProfile(userId: string): Promise<Profile> {
  await ensureUsername(userId);
  const [row] = await (await db()).query("select * from users where id = $1", [userId]);
  if (!row) throw new AppError(404, "Not found.");
  return toProfile(row);
}

/** Posts tagged with an idea or place (for its detail page and the map). */
export async function postsForActivity(activityId: string, viewerId: string, limit = 12): Promise<PostView[]> {
  const rows = await (await db()).query(
    `${POST_VIEW_SQL} where p.activity_id = $2 and p.status = 'published' and not p.archived and ${VISIBLE_AUTHOR} order by p.created_at desc limit $3`,
    [viewerId, activityId, limit],
  );
  return rows.map(toView);
}

/** Everything the map shows: places with a location, and posts tagged at those places. */
export async function mapPosts(viewerId: string, city: CityId = DEFAULT_CITY): Promise<PostView[]> {
  const d = await db();
  return (
    await d.query(
      `${POST_VIEW_SQL} where p.status = 'published' and not p.archived and ${VISIBLE_AUTHOR} and a.lat is not null and ${citySql(city, "a.id")} order by p.created_at desc limit 300`,
      [viewerId],
    )
  ).map(toView);
}

/** Posts about similar things (same category or shared tags), for "Videos like this" on an idea page. */
export async function relatedPosts(activity: { id: string; category: string; tags: string[] }, viewerId: string, limit = 12, city?: CityId): Promise<PostView[]> {
  // Same kind of thing only: the same category and at least one specific tag in common.
  // Category alone, or broad tags like "indoor", matched almost everything.
  const tags = specificTags(activity.tags);
  if (!tags.length) return [];
  const rows = await (await db()).query(
    `${POST_VIEW_SQL} where p.status = 'published' and not p.archived and ${VISIBLE_AUTHOR} and (p.activity_id is null or p.activity_id <> $2)
       and a.id is not null and a.category = $3 and a.tags ?| $4::text[]${city ? ` and ${citySql(city, "a.id")}` : ""}
     order by (p.media_kind = 'video') desc, p.created_at desc limit $5`,
    [viewerId, activity.id, activity.category, tags, limit],
  );
  return rows.map(toView);
}
