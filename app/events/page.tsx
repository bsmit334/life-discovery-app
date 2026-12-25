import { currentCity } from "@/lib/city";
import Nav from "@/components/Nav";
import WhatsOn from "@/components/events/WhatsOn";
import { isSoldOut, listEvents, todayInLondon } from "@/lib/cityEvents";
import { pageViewer } from "@/lib/session";
import { eventPhoto } from "@/lib/eventPhoto";
import { warmEventImages } from "@/lib/eventImages";
import { allPublished, getPreferences } from "@/lib/services";
import { addDays } from "@/lib/dates";
import { friendPicks } from "@/lib/sharing";
import { FITS, rankEvents } from "@/lib/taste";
import ForYouEvents from "@/components/events/ForYouEvents";
import { after } from "next/server";
import StoryRow from "@/components/StoryRow";
import PartnerShelf from "@/components/events/PartnerShelf";
import { partnerEvents } from "@/lib/eventPromo";

export const dynamic = "force-dynamic";
export const unstable_dynamicStaleTime = 300; // kept a while after a visit: lib/keptPages.ts

export default async function Page({ searchParams }: { searchParams: Promise<{ when?: string }> }) {
  const w = (await searchParams).when;
  const { user: u, id: viewer } = await pageViewer();
  const city = await currentCity();
  const [events, partners, prefs, friends] = await Promise.all([listEvents(viewer, { city: city.id, limit: 500 }).catch(() => []), partnerEvents(viewer, city.id), u ? getPreferences(u.id) : null, friendPicks(viewer)]);
  const today = todayInLondon();
  // A photo for each row: the event's own, its venue's, or a stock photo matched to its type.
  // Only places that can lend a photo: ones with their own website photo, or linked from an event.
  const linked = new Set(events.map((e) => e.activityId).filter(Boolean));
  const places = events.length ? (await allPublished()).filter((a) => a.media.site?.image || linked.has(a.id)) : [];
  const used = new Set<string>();
  const photos = Object.fromEntries(events.map((e) => [e.id, eventPhoto(e, places, used).src]));
  // A few that clearly fit them, from the next six weeks. The full list below stays in date order, so nothing is hidden.
  const soon = addDays(today, 42);
  const forYou = prefs && !w ? rankEvents(events.filter((e) => e.kind !== "promotion" && !e.partnerPaid && !e.myRsvp && !isSoldOut(e) && e.startsOn <= soon), prefs, { today, friends: friends.events }).filter((x) => x.fit >= FITS).slice(0, 6) : [];
  after(() => warmEventImages());
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <StoryRow current="/events" />
      <div className="mid"><PartnerShelf items={partners.map((e) => ({ e, photo: photos[e.id] ?? eventPhoto(e, places, used).src }))} />{forYou.length > 1 && <ForYouEvents items={forYou.map(({ event: e, why }) => ({ e, why, photo: photos[e.id] }))} />}<WhatsOn photos={photos} cityName={city.name} events={events} today={today} initialWhen={w === "weekend" || w === "week" || w === "month" ? w : "all"} /></div>
    </main>
  );
}
