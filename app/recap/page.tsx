import Link from "next/link";
import Nav from "@/components/Nav";
import Img from "@/components/Img";
import RecapShare from "@/components/RecapShare";
import { requirePageUser } from "@/lib/session";
import { cityToday } from "@/lib/going";
import { recapYear } from "@/lib/yearKinds";
import { cleanMonth, monthLabel, recapFor, shiftMonth } from "@/lib/recap";

export const dynamic = "force-dynamic";

/** Your month on Lively: firsts, new places, saves and nights out, ready to share. */
export default async function Page({ searchParams }: { searchParams: Promise<{ month?: string }> }) {
  const u = await requirePageUser({ next: "/recap" });
  const thisMonth = cityToday().slice(0, 7);
  const month = cleanMonth((await searchParams).month, thisMonth);
  const r = await recapFor(u.id, month > thisMonth ? thisMonth : month);
  const months = Array.from({ length: 6 }, (_, i) => shiftMonth(thisMonth, -i));
  const stats = [
    { n: r.firsts, label: r.firsts === 1 ? "first" : "firsts" },
    { n: r.newPlaces, label: r.newPlaces === 1 ? "new place" : "new places" },
    { n: r.saved, label: "saved" },
    { n: r.nightsOut, label: r.nightsOut === 1 ? "night out" : "nights out" },
    { n: r.friendPlans, label: r.friendPlans === 1 ? "plan with friends" : "plans with friends" },
    { n: r.posts, label: r.posts === 1 ? "post" : "posts" },
  ];
  const year = recapYear(cityToday());
  const inProgress = r.month === thisMonth;
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="mid stack">
        <nav className="seg" aria-label="Month">
          {months.map((m) => <Link key={m} href={m === thisMonth ? "/recap" : `/recap?month=${m}`} className={m === r.month ? "on" : ""} replace>{monthLabel(m).split(" ")[0]}</Link>)}
        </nav>
        <div className="recap-card">
          <span className="recap-kicker">{inProgress ? "Your month so far" : "Your month"}</span>
          <h1>{r.label}</h1>
          {r.empty ? <p className="recap-start">{inProgress ? "A clean slate. Your first new thing this month goes right here." : "Nothing logged that month."}</p> : <div className="recap-stats">
            {stats.map((s) => <div key={s.label}><b>{s.n}</b><span>{s.label}</span></div>)}
          </div>}
          {r.topArea && <p className="recap-top">Most into: <b>{r.topArea}</b></p>}
        </div>
        {year && <Link href={`/recap/${year}`} className="btn primary">See your whole {year}</Link>}
        {r.empty ? (
          <div className="center stack" style={{ padding: "12px" }}>
            <Link href="/home" className="btn primary">Find something to try</Link>
          </div>
        ) : (
          <RecapShare label={r.label} stats={stats.filter((s) => s.n > 0).slice(0, 4)} topArea={r.topArea} />
        )}
        {r.highlights.length > 0 && (
          <section className="stack" style={{ gap: 10 }}>
            <h2 className="section-title" style={{ margin: 0 }}>Firsts this month</h2>
            <div className="shared-collage">
              {r.highlights.map((a) => (
                <Link key={a.id} href={`/activity/${a.id}`} className="shared-tile">
                  <Img media={a.media} alt={a.media.url || a.media.site ? "" : a.title} />
                  <span className="shared-cap"><b className="ellipsis">{a.title}</b></span>
                </Link>
              ))}
            </div>
          </section>
        )}
        <p className="muted small center" style={{ margin: 0 }}>Only you see this page. The share image has your numbers only, no photos or names.</p>
      </div>
    </main>
  );
}
