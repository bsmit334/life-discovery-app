import Link from "next/link";
import { notFound } from "next/navigation";
import Nav from "@/components/Nav";
import Icon from "@/components/Icon";
import EventDetail from "@/components/events/EventDetail";
import { eventNotes, getEvent } from "@/lib/cityEvents";
import { pageViewer } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { user: u, id: viewer } = await pageViewer();
  const { id } = await params;
  const e = await getEvent(id, viewer);
  if (!e) notFound();
  return (
    <main className="page">
      <Nav admin={u?.role === "admin"} name={u?.name} guest={!u} />
      <div className="mid">
        <Link href="/events" className="icon-btn" aria-label="Back" style={{ marginBottom: 8 }}><Icon name="back" /></Link>
        <EventDetail initial={e} notes={await eventNotes(e.id, viewer)} isMine={!!u && e.submittedBy === u.id} isAdmin={u?.role === "admin"} />
      </div>
    </main>
  );
}
