import Link from "next/link";
import Nav from "@/components/Nav";
import Img from "@/components/Img";
import PinGrid from "@/components/PinGrid";
import { requirePageUser } from "@/lib/session";
import { getActivity, getFeed, listBoard, listReflections } from "@/lib/services";
import { BOARD_STATE_LABELS } from "@/lib/types";
import type { Recommendation } from "@/lib/recommend";

export const dynamic = "force-dynamic";

export default async function Home() {
  const u = await requirePageUser();
  const feed = await getFeed(u.id);
  const board = await listBoard(u.id);
  const surprise = feed.find((r) => r.slot === "surprise");
  const notHero = feed.filter((r) => r !== surprise);
  const tonight = notHero.filter((r) => /evening|night|hour|min/i.test(r.activity.timeText) && !/full day|weekend|saturday|several|week\b/i.test(r.activity.timeText)).slice(0, 8);
  const weekend = notHero.filter((r) => !tonight.includes(r) && /full day|half day|weekend|saturday|sunday|afternoon|morning/i.test(r.activity.timeText)).slice(0, 8);
  const used = new Set([surprise, ...tonight, ...weekend].map((r) => r?.activity.id));
  const rest = feed.filter((r) => !used.has(r.activity.id));
  const plans = await Promise.all(board.filter((b) => b.state === "planning" || b.state === "want_to_try").slice(0, 8).map(async (b) => ({ ...b, activity: b.activityId ? await getActivity(b.activityId, u.id) : null })));
  const tried = (await listReflections(u.id)).length;
  const hour = new Date().getHours();
  const hello = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div style={{ margin: "8px 4px 20px" }}>
        <h1 style={{ fontSize: 32 }}>{hello}, {u.name}</h1>
        <p className="muted" style={{ margin: 0 }}>{tried ? `${tried} first${tried > 1 ? "s" : ""} logged so far. ` : ""}What will you try for the first time this week?</p>
      </div>

      {surprise && (
        <Link href={`/activity/${surprise.activity.id}`} className="hero-pick">
          <Img media={surprise.activity.media} large alt={surprise.activity.title} />
          <div className="shade">
            <span className="small" style={{ fontWeight: 700, opacity: 0.9 }}>Try something new</span>
            <h1 style={{ fontSize: 30, margin: "4px 0" }}>{surprise.activity.title}</h1>
            <span style={{ opacity: 0.9 }}>{surprise.activity.costText} · {surprise.activity.timeText}</span>
          </div>
        </Link>
      )}

      {plans.length > 0 && (
        <>
          <div className="row between"><h2 className="section-title">Your plans</h2><Link href="/board" className="btn sm">See board</Link></div>
          <div className="shelf">
            {plans.map((b) => {
              const a = b.activity;
              return (
                <Link key={b.id} href="/board" className="shelf-card">
                  {a ? <Img media={a.media} alt={b.title} /> : <div className="fallback" style={{ background: "#f1ebe4", aspectRatio: "3 / 4", borderRadius: 16 }}>💡</div>}
                  <div className="pin-title">{b.title}</div>
                  <div className="pin-why">{BOARD_STATE_LABELS[b.state]}{b.planDate ? ` · ${b.planDate}` : ""}</div>
                </Link>
              );
            })}
          </div>
        </>
      )}

      <Shelf title="Ideas for tonight" recs={tonight} />
      <Shelf title="For this weekend" recs={weekend} />

      <h2 className="section-title">More ideas for you</h2>
      <PinGrid recs={rest} />
    </main>
  );
}

function Shelf({ title, recs }: { title: string; recs: Recommendation[] }) {
  if (!recs.length) return null;
  return (
    <>
      <h2 className="section-title">{title}</h2>
      <div className="shelf">
        {recs.map((r) => (
          <Link key={r.activity.id} href={`/activity/${r.activity.id}`} className="shelf-card">
            <Img media={r.activity.media} alt={r.activity.title} />
            <div className="pin-title">{r.activity.title}</div>
            <div className="pin-why">{r.activity.costText}</div>
          </Link>
        ))}
      </div>
    </>
  );
}
