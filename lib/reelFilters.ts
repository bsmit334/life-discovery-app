// What someone has chosen to see in Reels. Pure, so the sheet (browser) and the page (server) agree.
// The choice is kept in a cookie on the device: it isn't profile data and nobody else sees it.
import { FILTER_TOPICS, POST_TOPICS, type PostTopic } from "./postTopics";

export const REELS_COOKIE = "lively_reels";
export const REEL_KINDS = { post: "Their posts", going: "Nights out", board: "Life Board picks" } as const;
export type ReelKind = keyof typeof REEL_KINDS;
export const REEL_FLAGS = ["doable", "near", "free", "board", "following"] as const;
export type ReelFlag = (typeof REEL_FLAGS)[number];
export type ReelsTab = "reels" | "friends";

export interface ReelFilters extends Record<ReelFlag, boolean> {
  topics: PostTopic[];
  /** Friends tab only. Empty means all of them. */ kinds: ReelKind[];
}

export const NO_FILTERS: ReelFilters = { topics: [], kinds: [], doable: false, near: false, free: false, board: false, following: false };

/** Reads "topics=food,style&free=1". Anything it doesn't know is dropped. */
export function parseFilters(raw: string | undefined | null): ReelFilters {
  const q = new URLSearchParams(raw ?? "");
  const list = (k: string) => [...new Set((q.get(k) ?? "").split(",").filter(Boolean))];
  const f: ReelFilters = { ...NO_FILTERS, topics: list("topics").filter((t): t is PostTopic => (FILTER_TOPICS as string[]).includes(t)), kinds: list("kinds").filter((k): k is ReelKind => Object.hasOwn(REEL_KINDS, k)) };
  for (const k of REEL_FLAGS) f[k] = q.get(k) === "1";
  if (f.kinds.length === Object.keys(REEL_KINDS).length) f.kinds = [];
  return f;
}

export function filtersToString(f: ReelFilters): string {
  const q = new URLSearchParams();
  if (f.topics.length) q.set("topics", f.topics.join(","));
  if (f.kinds.length) q.set("kinds", f.kinds.join(","));
  for (const k of REEL_FLAGS) if (f[k]) q.set(k, "1");
  return q.toString();
}

/** Only what applies on this tab: "People I follow" means nothing among friends, and Reels is all posts. */
export const forTab = (f: ReelFilters, tab: ReelsTab): ReelFilters => (tab === "friends" ? { ...f, following: false } : { ...f, kinds: [] });

/** Short names for what's on, for the line under the tabs. */
export function filterLabels(f: ReelFilters, tab: ReelsTab, city: string): string[] {
  const x = forTab(f, tab);
  return [
    ...x.topics.map((t) => POST_TOPICS[t]),
    ...x.kinds.map((k) => REEL_KINDS[k]),
    ...(x.board ? ["Like my Life Board"] : []),
    ...(x.doable ? ["Things I can do"] : []),
    ...(x.near ? [`In ${city}`] : []),
    ...(x.free ? ["Free"] : []),
    ...(x.following ? ["People I follow"] : []),
  ];
}
