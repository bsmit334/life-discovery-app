import Link from "next/link";
import Nav from "@/components/Nav";
import InviteCard from "@/components/InviteCard";
import { requirePageUser } from "@/lib/session";
import { getCommunity, myInvites } from "@/lib/growth";
import { communityBySlug } from "@/lib/communities";

export const dynamic = "force-dynamic";

/** Your invite link, and who joined from it. */
export default async function Page() {
  const u = await requirePageUser({ next: "/invite" });
  const [mine, c] = await Promise.all([myInvites(u.id).catch(() => null), getCommunity(u.id)]);
  const community = communityBySlug(c.community);
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="narrow stack">
        <h1 style={{ fontSize: 24, margin: 0 }}>Invite friends</h1>
        <p className="muted" style={{ margin: 0 }}>Lively is better with your people on it: you can see who&apos;s going, make plans together and share boards. Send your link to a friend, a group chat or your club.</p>
        {mine ? <InviteCard code={mine.code} /> : <p className="notice">Invite links need a quick database update. Try again soon.</p>}
        {mine && (
          <div className="panel stack">
            <h2 style={{ margin: 0 }}>Joined from your links</h2>
            <p className="muted small" style={{ margin: 0 }}>{mine.opens} {mine.opens === 1 ? "person" : "people"} opened your links · {mine.joined.length} joined</p>
            {mine.joined.length === 0 ? <p className="muted small" style={{ margin: 0 }}>Nobody yet. Anyone who joins from your invite, board, plan or a link you shared shows up here.</p> : (
              <ul className="plain-list">
                {mine.joined.map((j) => <li key={j.username || j.at}>{j.username ? <Link href={`/u/${j.username}`} className="linkish">{j.name}</Link> : j.name} <span className="muted small">· {new Date(j.at).toLocaleDateString("en-CA", { month: "short", day: "numeric", timeZone: "America/Toronto" })}</span></li>)}
              </ul>
            )}
          </div>
        )}
        {community && (
          <div className="panel stack">
            <h2 style={{ margin: 0 }}>Bring your {community.kind === "campus" ? "campus" : "crew"}</h2>
            <p className="muted small" style={{ margin: 0 }}>Share the {community.short} page in your club or residence group chat. It shows what {community.people} are saving.</p>
            <Link href={`/c/${community.slug}`} className="btn">Open the {community.short} page</Link>
          </div>
        )}
      </div>
    </main>
  );
}
