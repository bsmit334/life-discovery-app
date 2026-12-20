import Link from "next/link";
import { notFound } from "next/navigation";
import Nav from "@/components/Nav";
import Icon from "@/components/Icon";
import EventDetail from "@/components/events/EventDetail";
import { eventNotes, getEvent } from "@/lib/cityEvents";
import { requirePageUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const u = await requirePageUser();
  const { id } = await params;
  const e = await getEvent(id, u.id);
  if (!e) notFound();
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="mid">
        <Link href="/events" className="icon-btn" aria-label="Back" style={{ marginBottom: 8 }}><Icon name="back" /></Link>
        <EventDetail initial={e} notes={await eventNotes(e.id, u.id)} isMine={e.submittedBy === u.id} isAdmin={u.role === "admin"} />
      </div>
    </main>
  );
}
