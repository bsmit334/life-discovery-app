import { notFound, redirect } from "next/navigation";
import Nav from "@/components/Nav";
import Chat from "@/components/messages/Chat";
import { requirePageUser } from "@/lib/session";
import { AppError } from "@/lib/errors";
import { getThread } from "@/lib/messages";

export const dynamic = "force-dynamic";
export const metadata = { title: "Messages · Lively" };

export default async function Page({ params }: { params: Promise<{ username: string }> }) {
  const u = await requirePageUser();
  const { username } = await params;
  const thread = await getThread(u.id, decodeURIComponent(username)).catch((e) => {
    if (e instanceof AppError && e.status === 404) notFound();
    if (e instanceof AppError && e.status === 400) redirect("/messages");
    throw e;
  });
  return (
    <main className="page dm-page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="narrow">
        <Chat key={thread.other.username} initial={thread} />
      </div>
    </main>
  );
}
