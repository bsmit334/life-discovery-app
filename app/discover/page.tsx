import { currentCityId } from "@/lib/city";
import Discover from "@/components/Discover";
import Nav from "@/components/Nav";
import { pageViewer } from "@/lib/session";
import { allPublished, getFeed } from "@/lib/services";
import { withFeatured } from "@/lib/placements";
import { withPicks } from "@/lib/picks";
import { photosFirst, toCard, type Recommendation } from "@/lib/recommend";
import { searchActivities, searchTerms, matchesTerms } from "@/lib/search";
import { listEvents } from "@/lib/cityEvents";
import { eventPhoto } from "@/lib/eventPhoto";
import { dateLabel } from "@/components/events/format";
import { searchAccounts } from "@/lib/social";
import { ratingSummaries, topRated } from "@/lib/community";
import { CATEGORIES, CATEGORY_LABELS, type Category } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; cat?: string }> }) {
  const { user: u, id: viewer } = await pageViewer();
  const sp = await searchParams;
  const cat = (CATEGORIES as readonly string[]).includes(sp.cat ?? "") ? (sp.cat as Category) : "all";
  const city = await currentCityId();
  const q = (sp.q ?? "").trim().slice(0, 100);
  // A search looks through every listing and event in the city, not only today's feed.
  const terms = searchTerms(q);
  const everything = terms.length ? await allPublished(city) : [];
  const longest = [...terms].sort((x, y) => y.length - x.length)[0];
  const usedPhotos = new Set<string>();
  const events = terms.length
    ? (await listEvents(viewer, { city, q: longest, limit: 200 }).catch(() => []))
      .filter((e) => matchesTerms(`${e.title} ${e.venue} ${e.summary}`, terms)).slice(0, 10)
      .map((e) => ({ id: e.id, title: e.title, when: dateLabel(e.startsOn, e.endsOn), venue: e.venue, photo: eventPhoto(e, everything, usedPhotos).src }))
    : [];
  const [rawFeed, best] = await Promise.all([
    q ? searchActivities(everything, q).map((activity): Recommendation => ({ activity, score: 0, slot: "familiar", reasons: [] })) : getFeed(viewer, city).then((f) => photosFirst(f)),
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
      <Discover city={city} recs={recs.map(toCard)} q={q} cat={cat} events={events} accounts={q ? await searchAccounts(q, viewer, 12) : []} top={top} />
    </main>
  );
}
