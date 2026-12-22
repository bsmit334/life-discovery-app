import type { Metadata } from "next";
import Nav from "@/components/Nav";
import StoryRow from "@/components/StoryRow";
import WatchPage, { type WatchTab } from "@/components/watch/WatchPage";
import { currentCity } from "@/lib/city";
import { listEvents } from "@/lib/cityEvents";
import { cityToday } from "@/lib/going";
import { pageViewer } from "@/lib/session";
import { currentMovies, upcomingGames, WATCH_CHECKED } from "@/lib/watch";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Watch: games and new movies · Lively", description: "Big games on TV and new movies coming to theatres. Pick one and invite your friends over, to a bar or to the cinema." };

const TABS: WatchTab[] = ["tv", "movies", "live"];

/** What's worth watching together: games on TV, new movies, and games to go to. Anyone can look. */
export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const { tab } = await searchParams;
  const { user: u, id: viewer } = await pageViewer();
  const city = await currentCity();
  const live = (await listEvents(viewer, { city: city.id, limit: 500 }).catch(() => []))
    .filter((e) => e.tags.includes("sports")).slice(0, 60)
    .map((e) => ({ id: e.id, title: e.title, date: e.startsOn, endsOn: e.endsOn, timeText: e.timeText, venue: e.venue, going: e.going }));
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <StoryRow current="/watch" />
      <div className="mid">
        <WatchPage games={upcomingGames()} movies={currentMovies()} live={live} today={cityToday()} checked={WATCH_CHECKED} cityName={city.name} initialTab={TABS.find((t) => t === tab) ?? "tv"} />
      </div>
    </main>
  );
}
