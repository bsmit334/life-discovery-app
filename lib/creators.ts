// Creators: anyone who makes content about trying things in London (local creators and everyday
// people). The studio shows how their posts are doing and which places they've featured.
// Totals only: a creator never sees who viewed or saved a post.
import { db } from "./db";
import { missingTable } from "./errors";
import { localDate } from "./notifications";
import { getOwnProfile } from "./social";
import type { Profile } from "./types";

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
  url: string;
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
  const [{ n: followers }] = await d.query("select count(*)::int as n from follows where followee_id = $1", [userId]);
  const base = await d.query(
    `select p.*, a.title as activity_title,
            (select count(*)::int from post_likes l where l.post_id = p.id) as likes,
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
    id: r.id, kind: r.media_kind, url: r.media_url, caption: r.caption, activityId: r.activity_title ? r.activity_id : undefined, activityTitle: r.activity_title ?? undefined,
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
