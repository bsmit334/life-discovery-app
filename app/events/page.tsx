import Nav from "@/components/Nav";
import WhatsOn from "@/components/events/WhatsOn";
import { listEvents, todayInLondon } from "@/lib/cityEvents";
import { pageViewer } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ when?: string }> }) {
  const w = (await searchParams).when;
  const { user: u, id: viewer } = await pageViewer();
  const events = await listEvents(viewer, { limit: 500 }).catch(() => []);
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <div className="mid"><WhatsOn events={events} today={todayInLondon()} initialWhen={w === "weekend" || w === "week" || w === "month" ? w : "all"} /></div>
    </main>
  );
}
