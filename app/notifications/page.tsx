import Link from "next/link";
import Nav from "@/components/Nav";
import Notifications from "@/components/Notifications";
import { AlertsTip } from "@/components/PhoneAlerts";
import { requirePageUser } from "@/lib/session";
import { followsAmong } from "@/lib/social";
import { listNotifications, remindersFor } from "@/lib/notifications";

export const dynamic = "force-dynamic";

export default async function Page() {
  const u = await requirePageUser({ next: "/notifications" });
  await remindersFor(u.id).catch(() => 0);
  const { available, items } = await listNotifications(u.id);
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="narrow">
        <div className="row between" style={{ margin: "8px 0 14px" }}>
          <h1 style={{ margin: 0 }}>Notifications</h1>
          <Link href="/settings#reminders" className="btn sm">Reminder settings</Link>
        </div>
        {!available ? (
          <p className="notice">Notifications switch on after a quick database update. Nothing is lost in the meantime.</p>
        ) : (
          <>
            <AlertsTip text="Want to hear about messages, friend requests and plans without opening the app?" />
            <Notifications initial={items} following={await followsAmong(u.id, items.filter((n) => n.kind === "new_follower" && n.url?.startsWith("/u/")).map((n) => n.url!.slice(3)))} />
          </>
        )}
      </div>
    </main>
  );
}
