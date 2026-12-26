import Link from "next/link";
import Nav from "@/components/Nav";
import PinGrid from "@/components/PinGrid";
import { requirePageUser } from "@/lib/session";
import { currentCity } from "@/lib/city";
import { getFeed } from "@/lib/services";
import { addDays, localDate, niceDate, weekday, weekendEvents } from "@/lib/notifications";

export const dynamic = "force-dynamic";
export const unstable_dynamicStaleTime = 300; // kept a while after a visit: lib/keptPages.ts

/** "Your weekend picks": a few ideas from your feed plus what's on in London this Saturday and Sunday. */
export default async function Page() {
  const u = await requirePageUser({ next: "/weekend" });
  const today = localDate();
  const wd = weekday(today);
  const saturday = wd === 0 ? addDays(today, -1) : addDays(today, 6 - wd);
  const city = await currentCity();
  const [feed, events] = await Promise.all([getFeed(u.id, city.id), weekendEvents(saturday, 8, city.id)]);
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="narrow center" style={{ margin: "8px auto 18px" }}>
        <h1>Your weekend picks</h1>
        <p className="muted" style={{ margin: 0 }}>{niceDate(saturday)} and {niceDate(addDays(saturday, 1))}. Ideas, not homework.</p>
      </div>
      {events.length > 0 && (
        <div className="narrow panel" style={{ marginBottom: 20 }}>
          <h2>On in {city.name} this weekend</h2>
          {events.map((e) => (
            <Link prefetch={false} key={e.id} href={`/events/${e.id}`} className="list-row" style={{ borderBottom: "1px solid var(--line)" }}>
              <span className="plan-date" style={{ width: 90, flexShrink: 0 }}>{niceDate(e.startsOn < saturday ? saturday : e.startsOn)}</span>
              <span style={{ minWidth: 0 }}><b className="ellipsis">{e.title}</b><span className="muted small ellipsis">{e.venue}</span></span>
            </Link>
          ))}
          <Link href="/events" className="linkish small">Everything on this week</Link>
        </div>
      )}
      <PinGrid recs={feed.slice(0, 9)} />
    </main>
  );
}
