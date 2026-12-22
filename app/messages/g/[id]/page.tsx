import { notFound } from "next/navigation";
import Nav from "@/components/Nav";
import GroupChat from "@/components/messages/GroupChat";
import { requirePageUser } from "@/lib/session";
import { AppError } from "@/lib/errors";
import { getGroup } from "@/lib/groupChats";

export const dynamic = "force-dynamic";
export const metadata = { title: "Group chat · Lively" };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const u = await requirePageUser({ next: `/messages/g/${id}` });
  const chat = await getGroup(u.id, id).catch((e) => {
    if (e instanceof AppError && e.status !== 500) notFound();
    throw e;
  });
  return (
    <main className="page dm-page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="narrow">
        <GroupChat key={chat.id} initial={chat} me={u.id} />
      </div>
    </main>
  );
}
