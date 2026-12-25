import { currentCityId } from "@/lib/city";
import Discover, { EventShelf, type FoundEvent } from "@/components/Discover";
import ExploreHome from "@/components/search/ExploreHome";
import FindPlaces from "@/components/search/FindPlaces";
import SearchBox from "@/components/search/SearchBox";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import Nav from "@/components/Nav";
import { pageViewer } from "@/lib/session";
import { allPublished, getFeed } from "@/lib/services";
import { withFeatured } from "@/lib/placements";
import { withPicks } from "@/lib/picks";
import { photosFirst, toCard, type Recommendation } from "@/lib/recommend";
import { searchActivities } from "@/lib/search";
import { askedFor } from "@/lib/searchWhen";
import { hasOwnPage, searchEverything } from "@/lib/searchAll";
import { isSearchGroup, type SearchGroupId } from "@/lib/searchKinds";
import { CITIES, todayIn, type CityId } from "@/lib/cities";
import { listEvents, todayInLondon } from "@/lib/cityEvents";
import { exploreStart } from "@/lib/exploreStart";
import { suggestPeople } from "@/lib/people";
import { spotById, whereSearch } from "@/lib/searchSpots";
import { findFromParams, ME } from "@/lib/spotKinds";
import { addDays } from "@/lib/dates";
import { eventPhoto } from "@/lib/eventPhoto";
import { dateLabel } from "@/components/events/format";
import { ratingSummaries, topRated } from "@/lib/community";
import { CATEGORIES, CATEGORY_LABELS, type Category } from "@/lib/types";

export const dynamic = "force-dynamic";
export const unstable_dynamicStaleTime = 300; // kept a while after a visit: lib/keptPages.ts

type Params = Record<string, string | string[] | undefined>;

/** Our own events that say they're free, soonest first. */
async function freeEvents(viewer: string, city: CityId): Promise<FoundEvent[]> {
  const today = todayInLondon();
  const free = (await listEvents(viewer, { city, to: addDays(today, 30), limit: 300 }).catch(() => [])).filter((e) => e.kind !== "promotion" && /^free\b/i.test(e.priceText ?? "") && !/\bor\b|\$/i.test(e.priceText ?? "")).slice(0, 8);
  if (!free.length) return [];
  const places = await allPublished(city), used = new Set<string>();
  return free.map((e) => ({ id: e.id, title: e.title, when: dateLabel(e.startsOn, e.endsOn), venue: e.venue, photo: eventPhoto(e, places, used).src }));
}

export default async function Page({ searchParams }: { searchParams: Promise<Params> }) {
  const { user: u, id: viewer } = await pageViewer();
  const sp = await searchParams;
  const text = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string) : "");
  const cat = (CATEGORIES as readonly string[]).includes(text("cat")) ? (text("cat") as Category) : "all";
  const city = await currentCityId();
  const q = text("q").trim().slice(0, 100);
  const nav = <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />;
  const box = <Suspense fallback={<div className="search explore-search" />}><SearchBox className="search explore-search" /></Suspense>;

  // "Coffee near Wortley", a kind of place, free places: a list measured from somewhere.
  if (text("find")) {
    const { picks, near } = findFromParams(new URLSearchParams(Object.entries(sp).filter((e): e is [string, string] => typeof e[1] === "string")));
    const [spot, free] = await Promise.all([spotById(near, city), picks.free && !near && !picks.q && picks.section === "all" ? freeEvents(viewer, city) : []]);
    const at = near === ME ? ME : spot?.id ?? "";
    return (
      <main className="page">
        {nav}{box}
        <FindPlaces key={`${city}:${at}:${picks.q}:${picks.section}:${picks.on}`} city={CITIES[city]} spot={spot} near={at} initial={picks} extra={free.length > 0 && <EventShelf title="Free events coming up" events={free} />} />
      </main>
    );
  }
  if (q && !sp.in && cat === "all") {
    const near = await whereSearch(q, city);
    if (near) redirect(near.href);
  }
  // Nothing typed: where to start.
  if (!q && cat === "all" && !text("all")) {
    const [start, people, best] = await Promise.all([exploreStart(city, CITIES[city].center), u ? suggestPeople(u.id) : null, topRated(city, 8)]);
    return (
      <main className="page">
        {nav}<h1 className="sr-only">Search and explore</h1>{box}
        <ExploreHome city={CITIES[city]} start={start} guest={!u} people={people ? [...people.followsYou, ...people.mayKnow].slice(0, 12) : []}
          top={best.map((b) => ({ id: b.activity.id, title: b.activity.title, photo: b.activity.media.site?.image ?? b.activity.media.url, sub: b.activity.address ?? CATEGORY_LABELS[b.activity.category], avg: b.avg, count: b.count }))} />
      </main>
    );
  }
  const { terms } = askedFor(q, todayIn(city), CITIES[city].name);
  // A search goes through the whole app: every listing and event in the city, people, skills, your own things.
  const found = q ? await searchEverything(q, { id: viewer, guest: !u, admin: u?.role === "admin" }, city, { perGroup: 120 }) : [];
  // Places get their photo grid when they're picked, or when nothing else matched.
  const kind: SearchGroupId | null = !q ? null : isSearchGroup(sp.in) ? sp.in : cat !== "all" || (found.length === 1 && found[0].id === "places") ? "places" : null;
  const everything = kind === "places" || kind === "events" ? await allPublished(city) : [];
  const usedPhotos = new Set<string>();
  const eventIds = kind === "events" ? (found.find((g) => g.id === "events")?.hits ?? []).filter((h) => h.key.startsWith("event:")).map((h) => h.key.slice("event:".length)) : [];
  const listed = eventIds.length ? new Map((await listEvents(viewer, { city, limit: 500 }).catch(() => [])).map((e) => [e.id, e])) : null;
  const events = eventIds.flatMap((id) => listed?.get(id) ?? []).slice(0, 40)
    .map((e) => ({ id: e.id, title: e.title, when: dateLabel(e.startsOn, e.endsOn), venue: e.venue, photo: eventPhoto(e, everything, usedPhotos).src }));
  const rawFeed = await (q ? (kind === "places" ? searchActivities(everything, terms) : []).filter((a) => !hasOwnPage(a.id)).map((activity): Recommendation => ({ activity, score: 0, slot: "familiar", reasons: [] })) : getFeed(viewer, city).then((f) => photosFirst(f)));
  // Member star ratings show on the cards as a reason ("Rated 4.6 by 12 members").
  const stars = await ratingSummaries(rawFeed.map((r) => r.activity.id));
  const feed = rawFeed.map((r) => { const s = stars[r.activity.id]; return s ? { ...r, reasons: [`Rated ${s.avg.toFixed(1)} by ${s.count} member${s.count === 1 ? "" : "s"}`, ...r.reasons] } : r; });
  // Lively Picks and paid "Sponsored" cards only on the main "For you" view (never in a search or topic), when switched on.
  const recs = cat === "all" && !q ? await withFeatured(await withPicks(feed, viewer, city), viewer, "explore", city) : feed;
  return (
    <main className="page">
      {nav}
      <Discover city={city} recs={recs.map(toCard)} q={q} cat={cat} events={events} found={found} kind={kind} />
    </main>
  );
}
