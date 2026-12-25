import type { Metadata } from "next";
import MusicPage, { type MusicTab } from "@/components/music/MusicPage";
import Nav from "@/components/Nav";
import StoryRow from "@/components/StoryRow";
import { currentCity } from "@/lib/city";
import { listEvents } from "@/lib/cityEvents";
import { cityToday } from "@/lib/dates";
import { genreOf } from "@/lib/musicKinds";
import { listBoard } from "@/lib/services";
import { pageViewer } from "@/lib/session";

export const dynamic = "force-dynamic";
export const unstable_dynamicStaleTime = 300; // kept a while after a visit: lib/keptPages.ts
export const metadata: Metadata = { title: "Music: new releases and artists to try · Lively", description: "New releases in every genre, and artists you might not know yet. Save the ones you like to your Life Board." };

const TABS: MusicTab[] = ["you", "new", "artists", "live"];

/** New music and artists to try. Anyone can look. */
export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string; genre?: string }> }) {
  const { tab, genre } = await searchParams;
  const { user: u, id: viewer } = await pageViewer();
  const city = await currentCity();
  const [events, board] = await Promise.all([listEvents(viewer, { city: city.id, limit: 500 }).catch(() => []), u ? listBoard(u.id) : []]);
  const gigs = events.filter((e) => e.tags.includes("music")).slice(0, 60)
    .map((e) => ({ id: e.id, title: e.title, date: e.startsOn, endsOn: e.endsOn, timeText: e.timeText, venue: e.venue }));
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <StoryRow current="/music" />
      <div className="mid">
        <MusicPage gigs={gigs} today={cityToday()} cityName={city.name} guest={!u} saved={board.filter((b) => b.theme === "music").map((b) => b.title)}
          initialTab={TABS.find((t) => t === tab) ?? "you"} initialGenre={genreOf(genre)?.id ?? null} />
      </div>
    </main>
  );
}
