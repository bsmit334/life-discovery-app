import Nav from "@/components/Nav";
import EventForm from "@/components/events/EventForm";
import { notFound } from "next/navigation";
import { getEvent, todayInLondon } from "@/lib/cityEvents";
import { storageMode } from "@/lib/storage";
import { requirePageUser } from "@/lib/session";

export const dynamic = "force-dynamic";

export default async function Page({ searchParams }: { searchParams: Promise<{ edit?: string }> }) {
  const u = await requirePageUser({ next: "/events/new" });
  const { edit } = await searchParams;
  const editing = edit ? await getEvent(edit, u.id) : undefined;
  if (edit && editing?.submittedBy !== u.id) notFound();
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="mid"><EventForm key={edit ?? "new"} today={todayInLondon()} uploads={storageMode() !== "off"} editing={editing ?? undefined} /></div>
    </main>
  );
}
