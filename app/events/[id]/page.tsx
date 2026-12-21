import Link from "next/link";
import { notFound } from "next/navigation";
import { after } from "next/server";
import { headers } from "next/headers";
import type { Metadata } from "next";
import GoWith from "@/components/events/GoWith";
import ShareButton from "@/components/ShareButton";
import RefCapture from "@/components/RefCapture";
import { recordRefView } from "@/lib/growth";
import { recordPartnerView } from "@/lib/eventPromo";
import { dateLabel } from "@/components/events/format";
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

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ ref?: string }> };

/** Link previews (iMessage, WhatsApp, Instagram DMs) show the event's photo, date and venue. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const e = await getEvent(id, "guest").catch(() => null);
  if (!e) return { title: "Lively" };
  const description = [dateLabel(e.startsOn, e.endsOn), e.venue, e.partner ? `Lively partner: ${e.partner}` : ""].filter(Boolean).join(" · ");
  const image = `/api/og/event/${encodeURIComponent(e.id)}`;
  return {
    title: `${e.title} · Lively`, description,
    openGraph: { title: e.title, description, type: "website", images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title: e.title, description, images: [image] },
  };
}

export default async function Page({ params, searchParams }: Props) {
  const { user: u, id: viewer } = await pageViewer();
  const { id } = await params;
  const { ref } = await searchParams;
  const e = await getEvent(id, viewer);
  if (!e) notFound();
  const ua = (await headers()).get("user-agent");
  after(async () => {
    await recordRefView(ref, `event:${e.id}`, u?.id ?? null, ua);
    await recordPartnerView(e, u?.id ?? null, ua);
  });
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
        <EventDetail going={going} initial={e} photo={photo} related={related} sameVenue={sameVenue.length > 0} notes={notes} isMine={!!u && e.submittedBy === u.id} isAdmin={u?.role === "admin"} referral={!!e.url && activePrograms().includes(programFor(e.url)?.id as never)}
          extra={<>
            <GoWith e={e} guest={!u} />
            <div className="row"><ShareButton kind="event" id={e.id} title={e.title} text={`${e.title}, ${dateLabel(e.startsOn, e.endsOn)}${e.venue ? ` at ${e.venue}` : ""}. Want to go?`} guest={!u} label="Share with friends" /></div>
          </>} />
        <RefCapture source={`event:${e.id}`} />
      </div>
    </main>
  );
}
