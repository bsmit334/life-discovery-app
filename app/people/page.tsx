import Nav from "@/components/Nav";
import FindFriends from "@/components/FindFriends";
import FriendsTabs from "@/components/FriendsTabs";
import InviteCard from "@/components/InviteCard";
import { requirePageUser } from "@/lib/session";
import { myInvites } from "@/lib/growth";
import { searchPeople, suggestPeople } from "@/lib/people";

export const dynamic = "force-dynamic";
export const metadata = { title: "Find friends · Lively" };

/** Find friends: search people by name, follow back, people you may know, and your invite link. */
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string | string[] }> }) {
  const u = await requirePageUser({ next: "/people" });
  const raw = (await searchParams).q;
  const q = (typeof raw === "string" ? raw : "").trim().slice(0, 60);
  const [found, suggestions, invites] = await Promise.all([q ? searchPeople(q, u.id) : [], suggestPeople(u.id), myInvites(u.id).catch(() => null)]);
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="mid stack find-friends">
        <h1 className="center" style={{ margin: "8px 0 2px" }}>Find friends</h1>
        <FriendsTabs on="people" />
        <FindFriends initialQ={q} initialFound={found} suggestions={suggestions}>
          {invites && (
            <div className="panel stack" style={{ gap: 8 }}>
              <h2 style={{ margin: 0 }}>Not on Lively yet?</h2>
              <p className="muted small" style={{ margin: 0 }}>Send them your link. You&apos;ll hear when they join, so you can follow each other.</p>
              <InviteCard code={invites.code} compact />
            </div>
          )}
        </FindFriends>
      </div>
    </main>
  );
}
