// Finds real places on Lively's own map for an idea, guide or side hustle. lib/nearbyKinds.ts
// says which kinds of places suit each one; this matches them against the city's listings.
import kindsRaw from "./data/place-kinds.json";
import { km } from "./geo";
import { IDEA_KINDS, ITEM_KINDS } from "./nearbyKinds";
import type { Activity } from "./types";

/** Extra kinds for listings whose own type is too broad ("Bar & pub" that is an Irish pub). From Overture Maps, Dec 2026. */
const EXTRA = kindsRaw as Record<string, string[]>;

export type Role = "do" | "gear" | "ask";
type Matcher = { slug: string } | { name: RegExp };
interface Spec { groups: Record<Role, Matcher[]>; each: boolean }

const slugs = new Map<string, string>();
export function slugOf(s: string): string {
  let v = slugs.get(s);
  if (v === undefined) {
    v = s.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/&/g, "and").replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    slugs.set(s, v);
  }
  return v;
}

const ideaKey = (id: string) => id.replace(/^(tor_)?idea_/, "");
const isIdea = (id: string) => /^(tor_)?idea_/.test(id);

function textFor(id: string): string | undefined {
  const text = isIdea(id) ? IDEA_KINDS[ideaKey(id)] : ITEM_KINDS[id];
  return text?.startsWith("=") ? IDEA_KINDS[text.slice(1)] : text;
}

const parsed = new Map<string, Spec>();
function parse(text: string): Spec {
  const known = parsed.get(text);
  if (known) return known;
  const spec: Spec = { groups: { do: [], gear: [], ask: [] }, each: false };
  let role: Role = "do";
  for (const t of text.split(/\s+/).filter(Boolean)) {
    if (t === "each:") spec.each = true;
    else if (t === "gear:" || t === "ask:") role = t.slice(0, -1) as Role;
    else spec.groups[role].push(t.startsWith("~") ? { name: new RegExp(`\\b(?:${t.slice(1).replace(/_/g, " ")})`, "i") } : { slug: t });
  }
  parsed.set(text, spec);
  return spec;
}

/** True when lib/nearbyKinds.ts has decided what suits this item (even if the answer is "nowhere"). */
export const hasKinds = (id: string) => textFor(id) !== undefined;

/** The map data gives some restaurants stray kinds ("Clay Restaurant" is no pottery studio): keep the ones that fit. */
const EATERY_KIND = /bar|pub|tea|café|live music|arcade|billiards|comedy/i;
/** Map-data mistakes: a pickup depot, a bank, a sales course, regular high schools and colleges. */
const NOT_THESE = /penguin pickup|choice financial|highbury pool|sandler training|rosedale heights|choir school|aesthetic college/i;
/** University and law libraries need a student or member card. */
const PUBLIC_LIBRARY = /\b(public|reference|county|north york central|fort york|humber bay|port union|new toronto|mount dennis|oakwood village)\b.*library/i;
/** Listings include day trips: a "market" idea in London shouldn't point at one in Toronto. */
const LOCAL_KM = 100;
/** Enough for a full map without "See all 1,117 parks". */
const MOST = 120;

/** The extra kinds that make sense for this place. */
export const extraKinds = (a: Pick<Activity, "id" | "placeKind">) => (EXTRA[a.id] ?? []).filter((k) => a.placeKind !== "eatery" || EATERY_KIND.test(k));

function placeSlugs(a: Activity): Set<string> {
  const s = new Set([a.costText, ...a.tags, ...extraKinds(a)].map(slugOf));
  if (s.has("library") && !PUBLIC_LIBRARY.test(a.title)) s.delete("library");
  return s;
}
const fromMapData = (id: string) => /^(tor_)?(osm|spot|eat|gym|cls|sty)_/.test(id);

/** Better listings first: hand-picked, independent, with a website, then closest to downtown. */
function score(a: Activity, center: { lat: number; lng: number }): number {
  return (fromMapData(a.id) ? 0 : 4) + (a.tags.includes("chain") ? -5 : 0) + (a.website ? 2 : 0) - Math.min(km(center, { lat: a.lat!, lng: a.lng! }), 60) / 6;
}

/** Name matches skip restaurants ("Board & Brew Diner" is no board game club) unless they're bars or pubs. */
const nameable = (a: Activity) => a.placeKind !== "eatery" || /bar|pub/i.test(a.costText);

/** Places the idea itself names ("Wink's Eatery (karaoke nights)"): checked by hand, so they come first. */
function namedPlaces(where: string | undefined, info: { a: Activity }[]): Activity[] {
  if (!where) return [];
  const text = `-${slugOf(where)}-`;
  return info.map(({ a }) => a).filter((a) => { const t = slugOf(a.title); return t.length > 7 && t.includes("-") && text.includes(`-${t}-`); });
}

/** The same place listed twice ("Heroes" and "Heroes Comics" at one address). */
function twin(a: Activity, list: Activity[]): boolean {
  const t = slugOf(a.title);
  return list.some((b) => { const o = slugOf(b.title); return (o.includes(t) || t.includes(o)) && km({ lat: a.lat!, lng: a.lng! }, { lat: b.lat!, lng: b.lng! }) < 0.2; });
}

/** Every matching place per group, best first. Places far from the city only count when the idea names them. */
export function matchPlaces(id: string, all: Activity[], center: { lat: number; lng: number }): (Record<Role, Activity[]> & { fit: Map<string, number> }) | null {
  const text = textFor(id);
  if (text === undefined) return null;
  const spec = parse(text);
  // fit: 0 for the best kind of place, then 1, 2... so "Near me" doesn't put any library above the chess club.
  const fit = new Map<string, number>();
  const out = { do: [] as Activity[], gear: [] as Activity[], ask: [] as Activity[], fit };
  if (!text) return out;
  const real = all.filter((x) => x.id !== id && x.lat != null && x.lng != null && !NOT_THESE.test(x.title) && (x.permission === "listing" || x.id.startsWith("gd_outdoor-")));
  const info = real.map((a) => ({ a, s: placeSlugs(a), n: score(a, center), near: km(center, { lat: a.lat!, lng: a.lng! }) < LOCAL_KM }));
  const used = new Set<string>();
  const where = isIdea(id) ? all.find((x) => x.id === id)?.location : undefined;
  for (const a of spec.groups.do.length || !spec.groups.gear.length ? namedPlaces(where, info) : []) { if (twin(a, out.do)) continue; used.add(a.id); fit.set(a.id, 0); out.do.push(a); }
  for (const role of ["do", "gear", "ask"] as Role[]) {
    const tiers = spec.groups[role].map((m) => info
      .filter(({ a, s, near }) => ("slug" in m ? near && s.has(m.slug) : nameable(a) && m.name.test(a.title)))
      .sort((p, q) => q.n - p.n).map(({ a }) => a)).filter((t) => t.length);
    tiers.forEach((t, i) => t.forEach((a) => { if (!fit.has(a.id)) fit.set(a.id, spec.each ? 0 : i); }));
    const list = spec.each ? tiers.flatMap((_, i) => tiers.map((t) => t[i]).filter(Boolean)) : tiers.flat();
    for (const a of list) if (!used.has(a.id) && out[role].length < MOST && !twin(a, out[role])) { used.add(a.id); out[role].push(a); }
  }
  return out;
}

/** One branch of each chain or repeated name before a second one shows up. */
export function spread(list: Activity[]): Activity[] {
  const seen = new Set<string>(), first: Activity[] = [], rest: Activity[] = [];
  for (const a of list) {
    const k = slugOf(a.title).slice(0, 14);
    (seen.has(k) ? rest : first).push(a);
    seen.add(k);
  }
  return [...first, ...rest];
}
