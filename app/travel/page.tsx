import { currentCityId } from "@/lib/city";
import { after } from "next/server";
import { warmSitePhotos } from "@/lib/sitephoto";
import Nav from "@/components/Nav";
import TravelGuide, { type BigTripCard, type TripCard } from "@/components/TravelGuide";
import { requirePageUser } from "@/lib/session";
import { allPublished, listBoard } from "@/lib/services";
import { tripMeta } from "@/lib/trips";
import { BIG_TRIPS } from "@/lib/guides/travel";
import StoryRow from "@/components/StoryRow";

export const dynamic = "force-dynamic";

export default async function Page() {
  const u = await requirePageUser({ next: "/travel" });
  after(() => warmSitePhotos());
  const [all, board] = await Promise.all([allPublished(await currentCityId()), listBoard(u.id)]);
  const byId = new Map(all.map((a) => [a.id, a]));
  const trips: TripCard[] = all.flatMap((a) => {
    const m = a.placeKind === "trip" ? tripMeta(a.id) : undefined;
    return m ? [{ id: a.id, title: a.title.replace(/^Day trip: /, ""), summary: a.summary, photo: a.media.url ?? "", sitePhoto: a.media.site?.image, credit: a.media.site?.label, website: a.website, costText: a.costText, ...m }] : [];
  });
  const bigTrips: BigTripCard[] = BIG_TRIPS.filter((t) => byId.has(t.id)).map((t) => ({
    id: t.id, title: t.title, place: t.place, summary: t.summary, photo: byId.get(t.id)!.media.url ?? "", days: t.days, budget: t.budget, bestTime: t.bestTime, flight: t.flight,
  }));
  const plans = board.filter((b) => b.planDate).map((b) => ({ ...b, photo: b.activityId ? byId.get(b.activityId)?.media.url : undefined }));
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <StoryRow current="/travel" />
      <TravelGuide city={await currentCityId()} trips={trips} bigTrips={bigTrips} plans={plans} />
    </main>
  );
}
