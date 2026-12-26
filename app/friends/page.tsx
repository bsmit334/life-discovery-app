import Link from "next/link";
import Nav from "@/components/Nav";
import FriendsTabs from "@/components/FriendsTabs";
import Avatar from "@/components/Avatar";
import { NewBoard, NewPlan } from "@/components/FriendsActions";
import { requirePageUser } from "@/lib/session";
import { listFriends, listMyPlans, listSharedBoards } from "@/lib/friends";
import { cityToday } from "@/lib/dates";
import type { Media } from "@/lib/types";

export const dynamic = "force-dynamic";

const STATUS = { in: "You're in", maybe: "Maybe", out: "Can't make it", invited: "You're invited" } as const;
const ASKED = { waiting: "Waiting for an answer", yes: "It's a date", later: "Another day", no: "Not this time", off: "Called off" } as const;
const fmt = (d?: string) => (d ? new Date(d + "T12:00:00").toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric" }) : "Day to be decided");

/** Friends hub: plans with friends (who's in), shared boards, and your friends. */
export default async function Page() {
  const u = await requirePageUser({ next: "/friends" });
  const [plans, boards, friends] = await Promise.all([listMyPlans(u.id), listSharedBoards(u.id), listFriends(u.id)]);
  const today = cityToday();
  const upcoming = plans.plans.filter((p) => !p.planDate || p.planDate >= today);
  const past = plans.plans.filter((p) => p.planDate && p.planDate < today);
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="mid stack">
        <div className="center" style={{ margin: "8px 0 6px" }}>
          <h1>Friends</h1>
          <p className="muted" style={{ margin: 0 }}>New things are easier with someone. Make a plan, see who's in, or fill a board together.</p>
        </div>
        <FriendsTabs on="friends" />
        {!plans.available && <p className="notice">Plans with friends and shared boards switch on after a quick database update.</p>}

        <div className="row between">
          <h2 className="section-title" style={{ margin: 0 }}>Plans</h2>
          {plans.available && <span className="row"><Link href="/plan/new" className="btn primary sm">Plan a night out</Link><NewPlan /></span>}
        </div>
        {upcoming.length === 0 ? (
          <p className="muted">No plans yet. Open any idea and tap <b>Invite friends</b>, or plan a whole night here.</p>
        ) : (
          <div className="card-list">
            {upcoming.map((p) => (
              <Link key={p.id} href={`/plan/${p.id}`} className="plan-card">
                <span className="plan-date">{fmt(p.planDate)}{p.timeText ? ` · ${p.timeText}` : ""}</span>
                <b>{p.title}</b>
                <span className="row" style={{ gap: 6 }}>
                  <span className={`status-tag ${p.myStatus}`}>{p.isOwner ? "Your plan" : STATUS[p.myStatus]}</span>
                  <span className="muted small">{p.date ? ASKED[p.date] : <>{p.going} going{p.invited ? ` · ${p.invited} waiting` : ""}</>}</span>
                </span>
              </Link>
            ))}
          </div>
        )}
        {plans.available && <Link href="/calendar" className="linkish small">See your plans in your own calendar</Link>}
        {past.length > 0 && (
          <details>
            <summary className="muted small" style={{ cursor: "pointer" }}>Recent plans ({past.length})</summary>
            <div className="card-list" style={{ marginTop: 10 }}>
              {past.map((p) => <Link key={p.id} href={`/plan/${p.id}`} className="plan-card"><span className="plan-date">{fmt(p.planDate)}</span><b>{p.title}</b></Link>)}
            </div>
          </details>
        )}

        <div className="row between">
          <h2 className="section-title" style={{ margin: 0 }}>Shared boards</h2>
          {boards.available && <NewBoard />}
        </div>
        {boards.boards.length === 0 ? (
          <p className="muted">A shared board is a Life Board you fill with friends, like "Summer with the crew", then vote on what to do.</p>
        ) : (
          <div className="card-list">
            {boards.boards.map((b) => (
              <Link key={b.id} href={`/shared/${b.id}`} className="stack" style={{ display: "block" }}>
                <div className="board-covers">
                  {[0, 1, 2].map((i) => {
                    const m = b.covers[i] as Media | undefined;
                    return <div key={i}>{m?.url && <img src={m.url} alt="" loading="lazy" />}</div>;
                  })}
                </div>
                <b style={{ display: "block", marginTop: 8 }}>{b.title}</b>
                <span className="muted small">{b.members} {b.members === 1 ? "person" : "people"} · {b.items} {b.items === 1 ? "idea" : "ideas"}</span>
              </Link>
            ))}
          </div>
        )}

        <div className="row between">
          <h2 className="section-title" style={{ margin: 0 }}>Your friends</h2>
          <Link href="/people" className="btn sm">Find friends</Link>
        </div>
        <p className="muted small" style={{ margin: 0 }}>Friends are people you follow who follow you back. Only friends can invite you to things, so you won't get invites from strangers.</p>
        {friends.length === 0 ? (
          <p className="muted">None yet. <Link href="/people" className="linkish">Find people you know</Link>, follow them, and once they follow back they show up here. You can also send anyone a plan's invite link.</p>
        ) : (
          <div className="accounts-shelf" style={{ display: "flex", gap: 16, overflowX: "auto", paddingBottom: 6 }}>
            {friends.map((f) => (
              <Link key={f.username} href={`/u/${f.username}`} className="center" style={{ width: 76, flexShrink: 0 }}>
                <Avatar p={f} size={64} />
                <span className="small ellipsis" style={{ marginTop: 4 }}>{f.name}</span>
              </Link>
            ))}
          </div>
        )}
      </div>
    </main>
  );
}
