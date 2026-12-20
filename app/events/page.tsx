import { currentCity } from "@/lib/city";
import Nav from "@/components/Nav";
import WhatsOn from "@/components/events/WhatsOn";
import { listEvents, todayInLondon } from "@/lib/cityEvents";
import { requirePageUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function Page() {
  const u = await requirePageUser();
  const city = await currentCity();
  const events = await listEvents(u.id, { city: city.id, limit: 500 }).catch(() => []);
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="mid"><WhatsOn cityName={city.name} events={events} today={todayInLondon()} /></div>
    </main>
  );
}
