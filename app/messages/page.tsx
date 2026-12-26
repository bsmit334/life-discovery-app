import Nav from "@/components/Nav";
import { AlertsTip } from "@/components/PhoneAlerts";
import Inbox from "@/components/messages/Inbox";
import { requirePageUser } from "@/lib/session";
import { listGroups } from "@/lib/groupChats";
import { inbox } from "@/lib/messages";

export const dynamic = "force-dynamic";
export const metadata = { title: "Messages · Lively" };

export default async function Page({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const u = await requirePageUser({ next: "/messages" });
  const { tab } = await searchParams;
  const data = { ...(await inbox(u.id)), groups: await listGroups(u.id) };
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="narrow">
        {!data.available
          ? <p className="notice" style={{ marginTop: 16 }}>Messages switch on after a quick database update. Nothing is lost in the meantime.</p>
          : <><AlertsTip text="Get an alert when someone messages you, and see how many are unread on Lively's icon." /><Inbox initial={data} tab={tab === "requests" ? "requests" : "chats"} /></>}
      </div>
    </main>
  );
}
