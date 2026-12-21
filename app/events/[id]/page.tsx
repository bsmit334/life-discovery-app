import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import Nav from "@/components/Nav";
import Icon from "@/components/Icon";
import EventDetail from "@/components/events/EventDetail";
import { programFor } from "@/lib/affiliate";
import { activePrograms } from "@/lib/affiliateServer";
import { eventNotes, getEvent, listEvents } from "@/lib/cityEvents";
import { TORONTO_PREFIX } from "@/lib/cities";
import { eventPhoto } from "@/lib/eventPhoto";
import { warmEventImages } from "@/lib/eventImages";
import { allPublished } from "@/lib/services";
import { pageViewer } from "@/lib/session";
import { eventGoing } from "@/lib/going";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { user: u, id: viewer } = await pageViewer();
  const { id } = await params;
  const e = await getEvent(id, viewer);
  if (!e) notFound();
  const city = e.id.startsWith(TORONTO_PREFIX) ? "toronto" : "london";
  const [notes, places, upcoming, going] = await Promise.all([
    eventNotes(e.id, viewer),
    allPublished(),
    listEvents(viewer, { city, category: e.category, limit: 60 }).catch(() => []),
    eventGoing(e.id, viewer),
  ]);
  const used = new Set<string>();
  const photo = eventPhoto(e, places, used);
  // More like this: same venue first, then the same kind of thing, soonest first.
  const venueKey = e.venue.toLowerCase().split(/[(,]/)[0].trim();
  const others = upcoming.filter((x) => x.id !== e.id && x.kind !== "promotion");
  const sameVenue = venueKey.length >= 4 ? others.filter((x) => x.venue.toLowerCase().startsWith(venueKey)) : [];
  const related = [...sameVenue, ...others.filter((x) => !sameVenue.includes(x))].slice(0, 4).map((x) => ({ e: x, photo: eventPhoto(x, places, used) }));
  after(() => warmEventImages());
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <div className="mid">
        <Link href="/events" className="icon-btn" aria-label="Back" style={{ marginBottom: 8 }}><Icon name="back" /></Link>
        <EventDetail going={going} initial={e} photo={photo} related={related} sameVenue={sameVenue.length > 0} notes={notes} isMine={!!u && e.submittedBy === u.id} isAdmin={u?.role === "admin"} referral={!!e.url && activePrograms().includes(programFor(e.url)?.id as never)} />
      </div>
    </main>
  );
}
