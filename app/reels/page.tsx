import { cookies } from "next/headers";
import Nav from "@/components/Nav";
import Reels from "@/components/Reels";
import { currentCityId } from "@/lib/city";
import { refreshed as lastRefresh } from "@/lib/freshness";
import { filtersToString, parseFilters, REELS_COOKIE } from "@/lib/reelFilters";
import { reelsPage } from "@/lib/reels";
import { requirePageUser } from "@/lib/session";

export const dynamic = "force-dynamic";
export const unstable_dynamicStaleTime = 300; // kept a while after a visit: lib/keptPages.ts

/** Reels and Friends: full-screen, one thing at a time, and each one can go on your Life Board. */
export default async function Page({ searchParams }: { searchParams: Promise<{ start?: string; tab?: string; skill?: string }> }) {
  const q = await searchParams;
  const tab = q.tab === "friends" ? "friends" : "reels";
  const u = await requirePageUser({ next: tab === "friends" ? "/reels?tab=friends" : q.skill ? `/reels?skill=${encodeURIComponent(q.skill)}` : "/reels" });
  const filters = parseFilters((await cookies()).get(REELS_COOKIE)?.value);
  const { at: refreshed, from } = await lastRefresh();
  const page = await reelsPage(u.id, { tab, filters, city: await currentCityId(), startId: q.start, skill: q.skill, since: refreshed, from });
  return (
    <main className="reels-page">
      <Nav admin={u.role === "admin"} name={u.name} immersive />
      {/* A new choice or a refresh is a new feed: start again from the top. */}
      <Reels key={`${tab} ${page.skill?.id ?? ""} ${filtersToString(filters)} ${refreshed}`} {...page} tab={tab} filters={filters} meId={u.id} />
    </main>
  );
}
