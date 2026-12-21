import { currentCity } from "@/lib/city";
import Nav from "@/components/Nav";
import WhatsOn from "@/components/events/WhatsOn";
import { listEvents, todayInLondon } from "@/lib/cityEvents";
import { pageViewer } from "@/lib/session";
import { eventPhoto } from "@/lib/eventPhoto";
import { warmEventImages } from "@/lib/eventImages";
import { allPublished } from "@/lib/services";
import { after } from "next/server";
import StoryRow from "@/components/StoryRow";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ when?: string }> }) {
  const w = (await searchParams).when;
  const { user: u, id: viewer } = await pageViewer();
  const city = await currentCity();
  const events = await listEvents(viewer, { city: city.id, limit: 500 }).catch(() => []);
  // A photo for each row: the event's own, its venue's, or a stock photo matched to its type.
  // Only places that can lend a photo: ones with their own website photo, or linked from an event.
  const linked = new Set(events.map((e) => e.activityId).filter(Boolean));
  const places = events.length ? (await allPublished()).filter((a) => a.media.site?.image || linked.has(a.id)) : [];
  const used = new Set<string>();
  const photos = Object.fromEntries(events.map((e) => [e.id, eventPhoto(e, places, used).src]));
  after(() => warmEventImages());
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <StoryRow current="/events" />
      <div className="mid"><WhatsOn photos={photos} cityName={city.name} events={events} today={todayInLondon()} initialWhen={w === "weekend" || w === "week" || w === "month" ? w : "all"} /></div>
    </main>
  );
}
