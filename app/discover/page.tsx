import { currentCityId } from "@/lib/city";
import Discover from "@/components/Discover";
import Nav from "@/components/Nav";
import { pageViewer } from "@/lib/session";
import { allPublished, getFeed } from "@/lib/services";
import { withFeatured } from "@/lib/placements";
import { withPicks } from "@/lib/picks";
import { photosFirst, toCard, type Recommendation } from "@/lib/recommend";
import { keyTerms, searchActivities, searchTerms, matchesTerms, withoutCity } from "@/lib/search";
import { hasOwnPage, searchEverything } from "@/lib/searchAll";
import { isSearchGroup, type SearchGroupId } from "@/lib/searchKinds";
import { CITIES } from "@/lib/cities";
import { listEvents } from "@/lib/cityEvents";
import { eventPhoto } from "@/lib/eventPhoto";
import { dateLabel } from "@/components/events/format";
import { ratingSummaries, topRated } from "@/lib/community";
import { CATEGORIES, CATEGORY_LABELS, type Category } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string | string[]; cat?: string; in?: string }> }) {
  const { user: u, id: viewer } = await pageViewer();
  const sp = await searchParams;
  const cat = (CATEGORIES as readonly string[]).includes(sp.cat ?? "") ? (sp.cat as Category) : "all";
  const city = await currentCityId();
  const q = (typeof sp.q === "string" ? sp.q : "").trim().slice(0, 100);
  const terms = withoutCity(keyTerms(searchTerms(q)), CITIES[city].name);
  // A search goes through the whole app: every listing and event in the city, people, skills, your own things.
  const found = q ? await searchEverything(q, { id: viewer, guest: !u, admin: u?.role === "admin" }, city, { perGroup: 120 }) : [];
  // Places get their photo grid when they're picked, or when nothing else matched.
  const kind: SearchGroupId | null = !q ? null : isSearchGroup(sp.in) ? sp.in : cat !== "all" || (found.length === 1 && found[0].id === "places") ? "places" : null;
  const everything = kind === "places" || kind === "events" ? await allPublished(city) : [];
  const usedPhotos = new Set<string>();
  const longest = [...terms].sort((x, y) => y.length - x.length)[0];
  const events = kind === "events" && longest
    ? (await listEvents(viewer, { city, q: longest, limit: 300 }).catch(() => []))
      .filter((e) => matchesTerms(`${e.title} ${e.venue} ${e.summary}`, terms)).slice(0, 40)
      .map((e) => ({ id: e.id, title: e.title, when: dateLabel(e.startsOn, e.endsOn), venue: e.venue, photo: eventPhoto(e, everything, usedPhotos).src }))
    : [];
  const [rawFeed, best] = await Promise.all([
    q ? (kind === "places" ? searchActivities(everything, terms) : []).filter((a) => !hasOwnPage(a.id)).map((activity): Recommendation => ({ activity, score: 0, slot: "familiar", reasons: [] })) : getFeed(viewer, city).then((f) => photosFirst(f)),
    q ? [] : topRated(city, 8),
  ]);
  // Member star ratings show on the cards as a reason ("Rated 4.6 by 12 members").
  const stars = await ratingSummaries(rawFeed.map((r) => r.activity.id));
  const feed = rawFeed.map((r) => { const s = stars[r.activity.id]; return s ? { ...r, reasons: [`Rated ${s.avg.toFixed(1)} by ${s.count} member${s.count === 1 ? "" : "s"}`, ...r.reasons] } : r; });
  const byId = new Map(rawFeed.map((r) => [r.activity.id, r.activity]));
  const top = best.map((b) => {
    const a = byId.get(b.activity.id) ?? b.activity;
    return { id: a.id, title: a.title, photo: a.media.site?.image ?? a.media.url, sub: a.address ?? CATEGORY_LABELS[a.category], avg: b.avg, count: b.count };
  });
  // Lively Picks and paid "Sponsored" cards only on the main "For you" view (never in a search or topic), when switched on.
  const recs = cat === "all" && !q ? await withFeatured(await withPicks(feed, viewer, city), viewer, "explore", city) : feed;
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <Discover city={city} recs={recs.map(toCard)} q={q} cat={cat} events={events} found={found} kind={kind} top={top} />
    </main>
  );
}
