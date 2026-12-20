import { currentCityId } from "@/lib/city";
import Nav from "@/components/Nav";
import EventForm from "@/components/events/EventForm";
import { todayInLondon } from "@/lib/cityEvents";
import { allPublished } from "@/lib/services";
import { requirePageUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function Page() {
  const u = await requirePageUser();
  const places = (await allPublished(await currentCityId()))
    .filter((a) => a.address && !a.isDemo && a.placeKind !== "idea")
    .map((a) => ({ id: a.id, title: a.title }))
    .sort((a, b) => a.title.localeCompare(b.title));
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="mid"><EventForm today={todayInLondon()} places={places} /></div>
    </main>
  );
}
