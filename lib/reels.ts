// The Reels page: "Reels" (posts from real people and places) and "Friends" (what your friends post,
// where they're going, and what they put on Life Boards they share). Every card says what you could do
// about it: what it costs, where it is, and a way onto your own Life Board or into a plan.
import { citySql, CITIES, eventCitySql, type CityId } from "./cities";
import { db } from "./db";
import { myReactions } from "./interact";
import { withFeaturedPosts } from "./placements";
import type { PostTopic } from "./postTopics";
import { forTab, type ReelFilters, type ReelsTab } from "./reelFilters";
import { activitiesByIds } from "./services";
import { followingFeed, type FeedWhere } from "./sharing";
import { teasersFor } from "./postMore";
import { rankPosts, watchedPosts } from "./rankPosts";
import { followingIds, followsAmong, getPost, reelsFeed } from "./social";
import { videosForSkill, skillsOfPosts, type SkillTag } from "./skillVideos";
import { skillById } from "./skills";
import type { Activity, Category, Media, PostView, Profile } from "./types";

/** The thing a card is about, in the words someone needs to decide. */
export interface ReelIdea { id: string; title: string; href: string; cost: string; time: string; where: string; /** Can be put on a board and planned here. Events have their own page for that. */ plan: boolean }

export type ReelItem =
  | { kind: "post"; key: string; post: PostView; idea?: ReelIdea; /** Skills it shows, each with its own page. */ skills: SkillTag[]; saved: boolean; /** You already follow whoever posted it. */ following: boolean; watched?: boolean }
  | { kind: "going" | "board"; key: string; user: Profile; /** Other friends with the same pick. */ also: string[]; line: string; when?: string; media?: Media; image?: string; idea: ReelIdea; saved: boolean; react?: { id: string; mine?: string } }
  /** Something to plan, from Lively itself, in every tenth place (lib/reelSuggestions.ts). `ask`: where to invite someone to it. */
  | { kind: "lively"; key: string; label: string; image: string; when?: string; credit?: string; ask?: string; idea: ReelIdea; saved: boolean };

// ---------- filters ----------

// Which listings belong to a topic: whole categories, or tags where the categories are too broad.
const TOPIC_MATCH: Record<PostTopic, { cats?: Category[]; tags?: string[] }> = {
  food: { cats: ["food"] },
  fitness: { cats: ["movement"] },
  outdoors: { tags: ["outdoor", "outdoors", "park", "hiking", "nature"] },
  making: { cats: ["creative", "collecting"] },
  music: { tags: ["music", "live-music", "music-lessons", "theatre", "comedy", "gallery", "museum", "arts"] },
  style: { tags: ["style", "fashion", "thrift"] },
  travel: { cats: ["travel"] },
  nights: { cats: ["nightlife"] },
  learning: { cats: ["learning"] },
  work: { cats: ["career"] },
  community: { cats: ["community"] },
  first: {},
  other: {},
};

const and = (parts: string[]) => (parts.length ? parts.map((p) => `(${p})`).join(" and ") : "true");

/** SQL for the chosen filters. `at(value)` adds a parameter and returns its number; $1 is the viewer. */
function conditions(f: ReelFilters, city: CityId, at: (v: unknown) => string, on: "post" | "activity" | "event"): string {
  const t = on === "event" ? "e" : "a";
  const out: string[] = [];
  if (f.topics.length) {
    const cats = f.topics.flatMap((k) => TOPIC_MATCH[k].cats ?? []);
    const tags = f.topics.flatMap((k) => TOPIC_MATCH[k].tags ?? []);
    const any = [`${t}.category = any(${at(cats)}::text[])`, `exists (select 1 from jsonb_array_elements_text(${t}.tags) tg where tg = any(${at(tags)}::text[]))`];
    if (on === "post") any.push(`p.topic = any(${at(f.topics)}::text[])`);
    out.push(any.join(" or "));
  }
  if (f.doable && on === "post") out.push("a.id is not null");
  if (f.near) out.push(on === "event" ? eventCitySql(city, "e.id") : `a.lat is not null and ${citySql(city, "a.id")}`);
  if (f.free) out.push(on === "event" ? "e.price_text ~* '^\\s*free'" : "a.cost_tier = 0");
  if (f.board) {
    const like = `${t}.category in (select ma.category from board_items mb join activities ma on ma.id = mb.activity_id where mb.user_id = $1)`;
    out.push(on === "event" ? like : `a.id in (select mb.activity_id from board_items mb where mb.user_id = $1) or ${like}`);
  }
  if (f.following && on === "post") out.push("exists (select 1 from follows ff where ff.follower_id = $1 and ff.followee_id = p.user_id)");
  return and(out);
}
const whereFor = (f: ReelFilters, city: CityId, on: "post" | "activity" | "event"): FeedWhere => (from) => {
  const params: unknown[] = [];
  return { sql: conditions(f, city, (v) => `$${from + params.push(v) - 1}`, on), params };
};

// ---------- cards ----------

const ideaOf = (a: Activity): ReelIdea => ({
  id: a.id, title: a.title, href: `/activity/${a.id}`, cost: a.costText, time: a.timeText, plan: true,
  where: a.lat == null ? "" : (a.address?.split(",")[0] || a.location || ""),
});

const STATE_LINE = { curious: "saved this", want_to_try: "wants to try this", planning: "is planning this", tried: "tried this", ongoing: "is into this" } as const;

/** What's already on your own Life Board, among these. */
async function onMyBoard(userId: string, activityIds: string[], postIds: string[]) {
  const rows = await (await db()).query("select activity_id, post_id from board_items where user_id = $1 and (activity_id = any($2::text[]) or post_id = any($3::text[]))", [userId, activityIds, postIds]);
  return { ideas: new Set(rows.map((r) => r.activity_id)), posts: new Set(rows.map((r) => r.post_id)) };
}

export async function postCards(viewerId: string, posts: PostView[]): Promise<ReelItem[]> {
  const ids = [...new Set(posts.flatMap((p) => (p.activityId && p.activityTitle ? [p.activityId] : [])))];
  const [acts, mine, skills, follows, more] = await Promise.all([
    activitiesByIds(ids), onMyBoard(viewerId, ids, posts.map((p) => p.id)), skillsOfPosts(posts.map((p) => p.id)),
    followsAmong(viewerId, [...new Set(posts.map((p) => p.author.username))]).then((names) => new Set(names)),
    teasersFor(posts.map((p) => p.id)),
  ]);
  return posts.map((p) => {
    const post = more[p.id] ? { ...p, more: more[p.id] } : p;
    const a = post.activityId ? acts.get(post.activityId) : undefined;
    return { kind: "post", key: post.id, post, idea: a && ideaOf(a), skills: (skills[post.id] ?? []).map(({ id, name }) => ({ id, name })), saved: mine.posts.has(post.id) || (!!a && mine.ideas.has(a.id)), following: follows.has(post.author.username) };
  });
}

async function friendCards(viewerId: string, f: ReelFilters, city: CityId): Promise<{ items: ReelItem[]; friends: number }> {
  const { items: feed, following: friends } = await followingFeed(viewerId, 60, {
    friendsOnly: true, post: whereFor(f, city, "post"), activity: whereFor(f, city, "activity"), event: whereFor(f, city, "event"),
  });
  const shown = feed.filter((i) => !f.kinds.length || f.kinds.includes(i.kind));
  const actIds = [...new Set(shown.flatMap((i) => (i.kind !== "post" && i.activity ? [i.activity.id] : [])))];
  const posts = shown.flatMap((i) => (i.kind === "post" ? [i.post] : []));
  const [cards, acts, mine, goingR, boardR] = await Promise.all([
    postCards(viewerId, posts), activitiesByIds(actIds), onMyBoard(viewerId, actIds, []),
    myReactions(viewerId, "going", shown.flatMap((i) => (i.kind === "going" && i.planId ? [i.planId] : []))),
    myReactions(viewerId, "board", shown.flatMap((i) => (i.kind === "board" ? [i.itemId] : []))),
  ]);
  const postCard = new Map(cards.map((c) => [c.key, c]));
  const out = new Map<string, ReelItem>();
  for (const i of shown) {
    if (i.kind === "post") { out.set(i.post.id, postCard.get(i.post.id)!); continue; }
    // Two friends, one place: one card with both names. Finding that out is the point.
    const key = i.kind === "going" ? `going ${i.href} ${i.night}` : `board ${i.href}`;
    const before = out.get(key);
    if (before && (before.kind === "going" || before.kind === "board")) {
      if (before.user.id !== i.user.id && !before.also.includes(i.user.username)) before.also.push(i.user.username);
      continue;
    }
    const a = i.activity ? acts.get(i.activity.id) ?? i.activity : undefined;
    const idea: ReelIdea = a ? ideaOf(a) : { id: i.href, title: i.title, href: i.href, cost: "", time: "", where: "", plan: false, ...(i.kind === "going" ? i.event : {}) };
    out.set(key, {
      kind: i.kind, key, user: i.user, also: [], idea, media: a?.media, saved: !!a && mine.ideas.has(a.id),
      ...(i.kind === "going"
        ? { line: "is going", when: i.nightText, image: i.image, react: i.planId ? { id: i.planId, mine: goingR[i.planId] } : undefined }
        : { line: STATE_LINE[i.state], react: { id: i.itemId, mine: boardR[i.itemId] } }),
    });
  }
  return { items: [...out.values()], friends };
}

export interface ReelsPage { items: ReelItem[]; friends: number; city: string; boardCount: number; /** Only this skill's videos. */ skill?: SkillTag; /** How many of these they haven't watched. Only for the whole feed. */ unseen?: number; }

export async function reelsPage(viewerId: string, opts: { tab: ReelsTab; filters: ReelFilters; city: CityId; startId?: string; skill?: string; /** When they last pulled down to refresh, and what was at the top then. */ since?: number; from?: string }): Promise<ReelsPage> {
  const f = forTab(opts.filters, opts.tab);
  const [{ n: boardCount }] = await (await db()).query("select count(*)::int as n from board_items where user_id = $1 and activity_id is not null", [viewerId]);
  const base = { city: CITIES[opts.city].name, boardCount: boardCount as number };
  // Opened from a skill's page: its videos, lessons first, starting with the one tapped. Filters wait.
  const skill = opts.skill ? skillById(opts.skill) : undefined;
  if (skill) {
    const posts = (await videosForSkill(skill, viewerId)).videos.map((v) => v.post);
    const i = Math.max(0, posts.findIndex((p) => p.id === opts.startId));
    return { ...base, friends: 0, skill: { id: skill.id, name: skill.name }, items: await postCards(viewerId, [...posts.slice(i), ...posts.slice(0, i)]) };
  }
  if (opts.tab === "friends") return { ...base, ...(await friendCards(viewerId, f, opts.city)) };
  const filtered = f.topics.length > 0 || f.doable || f.near || f.free || f.board || f.following;
  const found = await reelsFeed(viewerId, { startId: opts.startId, where: whereFor(f, opts.city, "post") });
  // The one they tapped stays first; the rest follow their taste.
  const lead = opts.startId && found[0]?.id === opts.startId ? 1 : 0;
  const [following, watched] = await Promise.all([followingIds(viewerId), watchedPosts(viewerId, found)]);
  const posts = [...found.slice(0, lead), ...await rankPosts(viewerId, found.slice(lead), following)];
  // Paid posts would ignore what someone just asked for, so they only run in the unfiltered feed.
  const all = filtered ? posts : await withFeaturedPosts(posts, viewerId, opts.city, (id) => getPost(id, viewerId));
  const cards = await postCards(viewerId, all);
  if (filtered) return { ...base, friends: 0, items: cards };
  // Members' posts and nothing else, apart from one thing to plan in every tenth place. New to them first, then posts
  // they've watched and their own older ones.
  const old = (c: ReelItem, i: number) => i >= lead && c.kind === "post" && !c.post.featured && (watched.has(c.key) || (c.post.author.id === viewerId && Date.now() - Date.parse(c.post.createdAt) > 864e5));
  const posted = cards.filter((c) => c.kind === "post");
  const unwatched = posted.filter((c, i) => !old(c, i));
  const order = [...posted.slice(0, lead), ...freshOrder(unwatched.slice(lead), posted.filter(old), lead ? {} : opts)];
  const items = await (await import("./reelSuggestions")).withSuggestions(viewerId, opts.city, order, { watched, since: opts.since }).catch((e) => { console.error("reels: things to plan", e); return order; });
  return { ...base, friends: 0, items, unseen: unwatched.length };
}

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

/**
 * New to them, then the ones they've seen. After a refresh the seen ones come in a new order, and whatever was at the top
 * (`from`) moves down, so a feed with only a few posts still changes.
 */
export function freshOrder<T extends { key: string }>(unwatched: T[], seen: T[], o: { since?: number; from?: string }): T[] {
  if (!o.since) return [...unwatched, ...seen];
  const again = [...seen].sort((a, b) => hash(o.since + a.key) - hash(o.since + b.key));
  const all = [...unwatched, ...again];
  if (all.length < 2 || all[0].key !== o.from) return all;
  const [top, ...rest] = unwatched.length > 1 ? unwatched : all;
  return unwatched.length > 1 ? [...rest, top, ...again] : [...rest, top];
}
