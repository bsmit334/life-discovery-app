import type { Metadata } from "next";
import Link from "next/link";
import Icon from "@/components/Icon";
import Nav from "@/components/Nav";
import NightPlanner from "@/components/night/NightPlanner";
import { requirePageUser } from "@/lib/session";
import { currentCity } from "@/lib/city";
import { allPublished } from "@/lib/services";
import { customOn } from "@/lib/planSpots";
import { anchorFor, nightAreas } from "@/lib/nightOut";
import { datesOn } from "@/lib/dateAsk";
import { cityToday, nightOptions } from "@/lib/going";
import { CITIES } from "@/lib/cities";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Plan a night out · Lively" };

type Props = { searchParams: Promise<{ activity?: string; event?: string; invite?: string }> };

/** Start a night out with friends. ?activity= or ?event= builds it around one spot, ?invite=a,b picks friends. */
export default async function Page({ searchParams }: Props) {
  const { activity, event, invite } = await searchParams;
  const q = new URLSearchParams(Object.entries({ activity, event, invite }).filter((x): x is [string, string] => typeof x[1] === "string")).toString();
  const u = await requirePageUser({ next: `/plan/new${q ? `?${q}` : ""}` });
  const city = await currentCity();
  const around = activity || event ? await anchorFor(u.id, { activityId: activity, eventId: event }, city.id) : null;
  const asks = await datesOn();
  const areas = around?.at ? [] : nightAreas(await allPublished(city.id), city.id).map((a) => ({ id: a.id, label: a.label }));
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="narrow">
        <Link href="/friends" className="muted small">Back to friends and plans</Link>
        {!around && <Link href="/occasions" className="plan-from" style={{ marginTop: 12 }}><Icon name="star" size={20} /><span><b>A birthday or a big day?</b><span className="muted small">Get ideas for it first</span></span></Link>}
        {!around && <Link href="/watch" className="plan-from" style={{ marginTop: 12 }}><Icon name="play" size={20} /><span><b>Watching a game or a movie?</b><span className="muted small">Plan a watch party instead</span></span></Link>}
        {asks && <p className="muted small" style={{ margin: "12px 0 0" }}>Just the two of you? <Link href={`/plan/date${around ? `?${around.ref.kind === "event" ? "event" : "activity"}=${encodeURIComponent(around.ref.id)}` : ""}`} className="linkish">Ask someone out</Link></p>}
        <NightPlanner
          today={cityToday()}
          nights={nightOptions()}
          areas={areas}
          custom={await customOn()}
          city={CITIES[around?.city ?? city.id].name}
          invited={(invite ?? "").split(",").map((x) => x.trim().toLowerCase()).filter(Boolean).slice(0, 30)}
          around={around ? { kind: around.ref.kind, id: around.ref.id, title: around.ref.title, sub: around.sub, media: around.media, date: around.oneDay ? around.date : undefined, stop: around.stop, timed: !!around.timeText } : null}
        />
      </div>
    </main>
  );
}
