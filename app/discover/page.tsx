import { currentCityId } from "@/lib/city";
import Discover from "@/components/Discover";
import Nav from "@/components/Nav";
import { pageViewer } from "@/lib/session";
import { getFeed } from "@/lib/services";
import { withFeatured } from "@/lib/placements";
import { withPicks } from "@/lib/picks";
import { toCard } from "@/lib/recommend";
import { searchAccounts } from "@/lib/social";
import { ratingSummaries, topRated } from "@/lib/community";
import { CATEGORIES, CATEGORY_LABELS, type Category } from "@/lib/types";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; cat?: string }> }) {
  const { user: u, id: viewer } = await pageViewer();
  const sp = await searchParams;
  const cat = (CATEGORIES as readonly string[]).includes(sp.cat ?? "") ? (sp.cat as Category) : "all";
  const city = await currentCityId();
  const [rawFeed, best] = await Promise.all([getFeed(viewer, city), topRated(city, 8)]);
  // Member star ratings show on the cards as a reason ("Rated 4.6 by 12 members").
  const stars = await ratingSummaries(rawFeed.map((r) => r.activity.id));
  const feed = rawFeed.map((r) => { const s = stars[r.activity.id]; return s ? { ...r, reasons: [`Rated ${s.avg.toFixed(1)} by ${s.count} member${s.count === 1 ? "" : "s"}`, ...r.reasons] } : r; });
  const byId = new Map(rawFeed.map((r) => [r.activity.id, r.activity]));
  const top = best.map((b) => {
    const a = byId.get(b.activity.id) ?? b.activity;
    return { id: a.id, title: a.title, photo: a.media.site?.image ?? a.media.url, sub: a.address ?? CATEGORY_LABELS[a.category], avg: b.avg, count: b.count };
  });
  // Lively Picks and paid "Sponsored" cards only on the main "For you" view (never in a search or topic), when switched on.
  const recs = cat === "all" && !sp.q ? await withFeatured(await withPicks(feed, viewer, city), viewer, "explore", city) : feed;
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <Discover city={city} recs={recs.map(toCard)} q={sp.q ?? ""} cat={cat} accounts={sp.q ? await searchAccounts(sp.q, viewer, 12) : []} top={top} />
    </main>
  );
}
