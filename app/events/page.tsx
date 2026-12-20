import Nav from "@/components/Nav";
import WhatsOn from "@/components/events/WhatsOn";
import { listEvents, todayInLondon } from "@/lib/cityEvents";
import { requirePageUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function Page() {
  const u = await requirePageUser();
  const events = await listEvents(u.id, { limit: 500 }).catch(() => []);
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="mid"><WhatsOn events={events} today={todayInLondon()} /></div>
    </main>
  );
}
