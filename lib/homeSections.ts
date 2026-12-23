// The section cards on Home ("Explore new hobbies", "Try a new place to eat"). Each one opens a section from the round
// buttons at the top, and shows one real thing from it that suits this person. Pure, so it can be tested without a page.
import { isMainstreamEatery } from "./chains";
import { hasRealPhoto, toCard, type CardRec, type Recommendation } from "./recommend";
import { readiness } from "./quickstart";
import { skillForActivity } from "./skills";
import { AREAS } from "./skillLabels";
import { tasteOf } from "./taste";
import type { Activity, Preferences } from "./types";
import { stepBack } from "./visits";

export interface SectionPick { id: string; title: string; /** What the button says. */ go: string; href: string; example: CardRec }

interface Kind {
  id: string; title: string; go: string; href: string | ((a: Activity) => string);
  /** What belongs in the section, so the example is something you'd really find there. */
  has: (a: Activity) => boolean;
  /** Only for people who have shown an interest in it. */
  asked?: boolean;
}

const EATERY = /^(tor_)?eat_/;
/** Cooking and gym moves have their own cards. */
const hobbyArea = (a: Activity) => { const s = skillForActivity(a.id); return s && s.area !== "food" && s.area !== "gym" ? s.area : undefined; };

const KINDS: Kind[] = [
  { id: "hobbies", title: "Explore new hobbies", go: "See more hobbies", href: (a) => `/skills?area=${hobbyArea(a)}`, has: (a) => !/^gd_(class|workout)-/.test(a.id) && !!hobbyArea(a) && hobbyArea(a)! in AREAS },
  { id: "eat", title: "Try a new place to eat", go: "See more places to eat", href: "/food", has: (a) => EATERY.test(a.id) && !isMainstreamEatery(a) },
  { id: "move", title: "Find a new way to move", go: "See classes to try", href: "/gym?tab=classes", has: (a) => a.id.startsWith("gd_class-") },
  { id: "cook", title: "Cook something new", go: "See more recipes", href: "/food?tab=cook", has: (a) => a.id.startsWith("gd_recipe-") },
  { id: "travel", title: "Get out of town", go: "See more trips", href: "/travel", has: (a) => a.placeKind === "trip" || a.id.startsWith("gd_trip-") },
  { id: "style", title: "Find your style", go: "See more style ideas", href: "/style", has: (a) => a.id.startsWith("gd_style-") },
  { id: "hustles", title: "Make money on the side", go: "See more side hustles", href: "/hustles", has: (a) => a.id.startsWith("gd_hustle-"), asked: true },
];
/** These two come first for everyone. The others follow by interest. */
const FIRST = 2;

const hash = (s: string) => { let h = 2166136261; for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619); return h >>> 0; };

export interface SectionInput {
  feed: Recommendation[]; /** Everything in the city: most places to eat aren't in the feed. */ all: Activity[];
  prefs: Preferences; /** On the page already. */ skip: Set<string>;
  /** Said "not for me", or on a board already. */ off: Set<string>;
  shown: Record<string, number>; /** Changes the example from day to day. */ seed: string; month: number; now?: number;
}

/** Which sections someone gets, in order, each with its best example. One with nothing good to show is left out. */
export function sectionPicks(o: SectionInput): SectionPick[] {
  const now = o.now ?? Date.now();
  const skip = (a: Activity) => o.skip.has(a.id) || o.off.has(a.id) || !hasRealPhoto(a.media);
  const inFeed = new Set(o.feed.map((r) => r.activity.id));
  const taken = new Set<string>();
  const found = KINDS.flatMap((k, i) => {
    const ofKind = o.feed.filter((r) => k.has(r.activity) && !skip(r.activity) && !taken.has(r.activity.id));
    // The feed already knows best. Trips count as "not right away" there, so only the season matters for them.
    const inTime = ofKind.filter((r) => k.id === "travel" || k.id === "hustles" || readiness(r.activity, o.month) > 0);
    let best: Recommendation | undefined = [...inTime].sort((x, y) => y.score - x.score)[0];
    if (k.id === "eat") {
      const rest = o.all.filter((a) => !inFeed.has(a.id) && k.has(a) && !skip(a)).map((a): Recommendation => {
        const t = tasteOf(a, o.prefs);
        return { activity: a, slot: "adjacent", reasons: t.reasons, score: t.score };
      });
      const rank = (r: Recommendation) => tasteOf(r.activity, o.prefs).score - stepBack(o.shown[r.activity.id], now) + (hash(o.seed + r.activity.id) % 1000) / 1000;
      best = [...inTime, ...rest].map((r) => ({ r, n: rank(r) })).sort((x, y) => y.n - x.n)[0]?.r;
    }
    if (!best) return [];
    // Counts what they've already been shown too, so the order holds still while they scroll.
    const taste = Math.max(...o.feed.filter((r) => k.has(r.activity)).map((r) => tasteOf(r.activity, o.prefs).score), tasteOf(best.activity, o.prefs).score);
    if (k.asked && taste <= 0) return [];
    taken.add(best.activity.id);
    const href = typeof k.href === "string" ? k.href : k.href(best.activity);
    return [{ at: i < FIRST ? i - 100 : -taste + (hash(o.seed + k.id) % 100) / 100, pick: { id: k.id, title: k.title, go: k.go, href, example: toCard(best) } }];
  });
  return found.sort((x, y) => x.at - y.at).map((f) => f.pick);
}
