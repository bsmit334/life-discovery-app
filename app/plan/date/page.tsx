import type { Metadata } from "next";
import Link from "next/link";
import Nav from "@/components/Nav";
import DatePlanner from "@/components/date/DatePlanner";
import { currentCity } from "@/lib/city";
import { datesOn } from "@/lib/dateAsk";
import type { DateSpot } from "@/lib/dateKinds";
import { cityToday, nightOptions } from "@/lib/going";
import { anchorFor } from "@/lib/nightOut";
import { requirePageUser } from "@/lib/session";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Ask someone out · Lively" };

type Props = { searchParams: Promise<{ activity?: string; event?: string }> };

/** Pick a few ideas and days for a date, and get one link to send. ?activity= or ?event= starts with that idea. */
export default async function Page({ searchParams }: Props) {
  const { activity, event } = await searchParams;
  const q = new URLSearchParams(Object.entries({ activity, event }).filter((x): x is [string, string] => typeof x[1] === "string")).toString();
  const u = await requirePageUser({ next: `/plan/date${q ? `?${q}` : ""}` });
  const on = await datesOn();
  const first = on && (activity || event) ? await anchorFor(u.id, { activityId: activity, eventId: event }, (await currentCity()).id) : null;
  const start: DateSpot[] = first && first.ref.kind !== undefined ? [{ kind: first.ref.kind, id: first.ref.id, title: first.ref.title, sub: first.sub, media: first.media, ...(first.oneDay && first.date ? { day: first.date } : {}) }] : [];
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="narrow">
        <Link href="/plan/new" className="muted small">Back to making plans</Link>
        {on ? <DatePlanner today={cityToday()} nights={nightOptions()} start={start} /> : (
          <div className="panel center" style={{ marginTop: 16 }}>
            <h2>This isn&apos;t switched on yet</h2>
            <p className="muted">It needs a quick database update. Try again soon.</p>
          </div>
        )}
      </div>
    </main>
  );
}
