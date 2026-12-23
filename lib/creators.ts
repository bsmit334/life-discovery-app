// Creators: anyone who makes content about trying things in London (local creators and everyday
// people). The studio shows how their posts are doing and which places they've featured.
// Totals only: a creator never sees who viewed or saved a post.
import { toPost } from "./repo";
import { slidesOf, type Slide } from "./postMedia";
import { hiddenDemo, notDemoSql } from "./demo";
import { db } from "./db";
import { AppError, missingTable } from "./errors";
import { applyCreatorId, cleanEarningIds, cleanLinks, type EarningIds } from "./creatorEarn";
import { localDate } from "./notifications";
import { getOwnProfile } from "./social";
import type { Profile, ProfileLink } from "./types";

/** One view per person per post per day. The author's own views don't count. Never throws. */
export async function recordPostView(postId: string, viewerId: string): Promise<void> {
  try {
    await (await db()).query(
      `insert into post_views (post_id, viewer_id, day)
       select p.id, $2, $3::date from posts p where p.id = $1 and p.user_id <> $2 and p.status = 'published'
       on conflict do nothing`,
      [postId, viewerId, localDate()],
    );
  } catch (e) {
    if (!missingTable(e)) console.error("post view not recorded", e);
  }
}

export interface StudioPost {
  id: string;
  kind: "image" | "video";
  slide: Slide;
  caption: string;
  activityId?: string;
  activityTitle?: string;
  views30: number;
  views: number;
  likes: number;
  saves: number;
  plans: number;
  sponsored: boolean;
  status: "published" | "hidden";
  archived: boolean;
  createdAt: string;
}

export interface Studio {
  profile: Profile;
  followers: number;
  viewsAvailable: boolean;
  totals: { posts: number; views7: number; views30: number; likes: number; saves: number; plans: number };
  posts: StudioPost[];
  places: { id: string; title: string; posts: number }[];
}

export async function creatorStudio(userId: string): Promise<Studio> {
  const d = await db();
  const profile = await getOwnProfile(userId);
  const [{ n: followers }] = await d.query("select count(*)::int as n from follows where followee_id = $1 and " + notDemoSql("follower_id"), [userId]);
  const base = await d.query(
    `select p.*, a.title as activity_title,
            (select count(*)::int from post_likes l where l.post_id = p.id and ${notDemoSql("l.user_id")}) as likes,
            (select count(*)::int from board_items b where b.post_id = p.id) as saves,
            (select count(*)::int from board_items b where b.post_id = p.id and b.state in ('planning','tried','ongoing')) as plans
       from posts p left join activities a on a.id = p.activity_id and a.status = 'published'
      where p.user_id = $1 order by p.created_at desc limit 300`,
    [userId],
  );
  let views: Record<string, { all: number; d30: number; d7: number }> = {};
  let viewsAvailable = true;
  try {
    const rows = await d.query(
      `select v.post_id, count(*)::int as all_views,
              count(*) filter (where v.day > current_date - 30)::int as d30,
              count(*) filter (where v.day > current_date - 7)::int as d7
         from post_views v join posts p on p.id = v.post_id where p.user_id = $1 group by v.post_id`,
      [userId],
    );
    views = Object.fromEntries(rows.map((r) => [r.post_id, { all: r.all_views, d30: r.d30, d7: r.d7 }]));
  } catch (e) {
    if (!missingTable(e)) throw e;
    viewsAvailable = false;
  }
  const posts: StudioPost[] = base.map((r) => ({
    id: r.id, kind: r.media_kind, slide: slidesOf(toPost(r))[0], caption: r.caption, activityId: r.activity_title ? r.activity_id : undefined, activityTitle: r.activity_title ?? undefined,
    views30: views[r.id]?.d30 ?? 0, views: views[r.id]?.all ?? 0, likes: r.likes, saves: r.saves, plans: r.plans, sponsored: !!r.sponsored,
    status: r.status, archived: !!r.archived, createdAt: new Date(r.created_at).toISOString(),
  }));
  const places = new Map<string, { id: string; title: string; posts: number }>();
  for (const p of posts) if (p.activityId && p.activityTitle) {
    const cur = places.get(p.activityId) ?? { id: p.activityId, title: p.activityTitle, posts: 0 };
    cur.posts++;
    places.set(p.activityId, cur);
  }
  const sum = (f: (p: StudioPost) => number) => posts.reduce((n, p) => n + f(p), 0);
  return {
    profile, followers, viewsAvailable,
    totals: {
      posts: posts.filter((p) => !p.archived && p.status === "published").length,
      views7: Object.values(views).reduce((n, v) => n + v.d7, 0), views30: sum((p) => p.views30),
      likes: sum((p) => p.likes), saves: sum((p) => p.saves), plans: sum((p) => p.plans),
    },
    posts,
    places: [...places.values()].sort((a, b) => b.posts - a.posts),
  };
}

// ---------- link in bio, own referral IDs and visit counts (migration 016) ----------

/** Count a visit to a creator's page or post: totals per day, split into signed-in members and
 * guests (people arriving from a link on Instagram or TikTok). Never who. Own visits don't count. */
export async function recordPageVisit(kind: "profile" | "post" | "guide", targetId: string, ownerId: string, viewerId: string | null): Promise<void> {
  if (viewerId && viewerId === ownerId) return;
  const col = viewerId ? "members" : "guests";
  try {
    await (await db()).query(
      `insert into page_visits (kind, target_id, day, ${col}) values ($1, $2, $3::date, 1)
       on conflict (kind, target_id, day) do update set ${col} = page_visits.${col} + 1`,
      [kind, targetId, localDate()],
    );
  } catch (e) {
    if (!missingTable(e)) console.error("page visit not recorded", e);
  }
}

/** Accounts that show a public page (link in bio) to people who aren't signed in. */
export const hasPublicPage = (p: Pick<Profile, "accountType">) => p.accountType === "creator" || p.accountType === "business";

export async function getEarningIds(userId: string): Promise<EarningIds> {
  try {
    const [r] = await (await db()).query("select earning_ids from users where id = $1", [userId]);
    return (r?.earning_ids ?? {}) as EarningIds;
  } catch (e) {
    if (missingTable(e) || /column/i.test(String((e as Error).message))) return {};
    throw e;
  }
}

/** Save a creator's link in bio and their own referral IDs. */
export async function saveCreatorLinks(userId: string, input: { links?: unknown; earningIds?: unknown }): Promise<{ links: ProfileLink[]; earningIds: EarningIds }> {
  const profile = await getOwnProfile(userId);
  if (!hasPublicPage(profile)) throw new AppError(400, "Switch to a Creator or Business account first.");
  let links: ProfileLink[];
  let ids: EarningIds;
  try {
    links = input.links === undefined ? profile.links ?? [] : cleanLinks(input.links);
    ids = input.earningIds === undefined ? await getEarningIds(userId) : cleanEarningIds(input.earningIds);
  } catch (e) {
    throw new AppError(400, (e as Error).message);
  }
  if (profile.accountType !== "creator" && Object.keys(ids).length) throw new AppError(400, "Earning IDs are for Creator accounts.");
  await (await db()).query("update users set links = $2::jsonb, earning_ids = $3::jsonb where id = $1", [userId, JSON.stringify(links), JSON.stringify(ids)]);
  return { links, earningIds: ids };
}

/** Where a creator's link-in-bio link goes, with their own ID added for referral sites. */
export async function creatorLinkTarget(username: string, index: number): Promise<{ url: string; creatorId: string; program?: string; affiliated: boolean } | null> {
  const [r] = await (await db()).query("select id, account_type, links, earning_ids from users where username = $1", [username.toLowerCase()]);
  if (!r || hiddenDemo(r.id) || !hasPublicPage({ accountType: r.account_type })) return null;
  const link = (Array.isArray(r.links) ? r.links : [])[index] as ProfileLink | undefined;
  if (!link?.url) return null;
  const out = r.account_type === "creator" ? applyCreatorId(link.url, r.earning_ids ?? {}) : { url: link.url, affiliated: false, program: undefined };
  return { url: out.url, creatorId: r.id, program: out.program, affiliated: out.affiliated };
}

/** A creator's referral IDs, looked up by username, for links on their posts. Only Creator accounts. */
export async function creatorIdsFor(username: string): Promise<{ id: string; ids: EarningIds } | null> {
  try {
    const [r] = await (await db()).query("select id, account_type, earning_ids from users where username = $1", [username.toLowerCase()]);
    if (!r || r.account_type !== "creator") return null;
    return { id: r.id, ids: (r.earning_ids ?? {}) as EarningIds };
  } catch (e) {
    if (missingTable(e) || /column/i.test(String((e as Error).message))) return null;
    throw e;
  }
}

export interface CreatorReach {
  available: boolean;
  pageVisits30: { guests: number; members: number };
  postGuests: Record<string, number>;
  linkClicks: { index: number; label: string; url: string; clicks: number }[];
  earningClicks: { program: string; clicks: number }[];
}

/** Last 30 days: page visits, guest views per post, taps per link, taps that carried the creator's ID. */
export async function creatorReach(userId: string, links: ProfileLink[]): Promise<CreatorReach> {
  const d = await db();
  const empty: CreatorReach = { available: false, pageVisits30: { guests: 0, members: 0 }, postGuests: {}, linkClicks: links.map((l, index) => ({ index, ...l, clicks: 0 })), earningClicks: [] };
  try {
    const [[pv], posts, byLink, byProgram] = await Promise.all([
      d.query("select coalesce(sum(guests),0)::int g, coalesce(sum(members),0)::int m from page_visits where kind = 'profile' and target_id = $1 and day > current_date - 30", [userId]),
      d.query("select v.target_id, sum(v.guests)::int g from page_visits v join posts p on p.id = v.target_id where v.kind = 'post' and p.user_id = $1 and v.day > current_date - 30 group by v.target_id", [userId]),
      d.query("select link_index, count(*)::int n from outbound_clicks where creator_id = $1 and link_index is not null and day > current_date - 30 group by link_index", [userId]),
      d.query("select program, count(*)::int n from outbound_clicks where creator_id = $1 and affiliated and day > current_date - 30 group by program order by 2 desc", [userId]),
    ]);
    const clicks = new Map(byLink.map((r) => [Number(r.link_index), Number(r.n)]));
    return {
      available: true,
      pageVisits30: { guests: pv.g, members: pv.m },
      postGuests: Object.fromEntries(posts.map((r) => [r.target_id, Number(r.g)])),
      linkClicks: links.map((l, index) => ({ index, ...l, clicks: clicks.get(index) ?? 0 })),
      earningClicks: byProgram.map((r) => ({ program: r.program, clicks: Number(r.n) })),
    };
  } catch (e) {
    if (missingTable(e) || /column/i.test(String((e as Error).message))) return empty;
    throw e;
  }
}
