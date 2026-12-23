import type { Metadata } from "next";
import Link from "next/link";
import Nav from "@/components/Nav";
import TripStart from "@/components/trip/TripStart";
import { currentCityId } from "@/lib/city";
import { requirePageUser } from "@/lib/session";
import { thumbOf } from "@/lib/listed";
import { startFrom, tripsOn } from "@/lib/tripStore";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Plan a trip · Lively" };

type Props = { searchParams: Promise<{ from?: string }> };

/** Start a trip: ?from= begins with one of ours, without it they start their own. */
export default async function Page({ searchParams }: Props) {
  const { from } = await searchParams;
  const id = typeof from === "string" ? from : undefined;
  const u = await requirePageUser({ next: `/trip/new${id ? `?from=${encodeURIComponent(id)}` : ""}` });
  const [on, start] = await Promise.all([tripsOn(), id ? startFrom(id, u.id, await currentCityId()) : null]);
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="narrow">
        <Link href="/travel" className="muted small">Back to Travel</Link>
        {on ? (
          <TripStart from={start ? { id: start.activity.id, title: start.title, place: start.place, days: start.days, planned: start.planned, photo: thumbOf(start.activity.media), costText: start.activity.costText } : null} />
        ) : (
          <div className="panel center" style={{ marginTop: 16 }}>
            <h2>The trip planner isn't switched on yet</h2>
            <p className="muted">It needs a quick database update. Until then you can put a date on any trip from Travel.</p>
          </div>
        )}
      </div>
    </main>
  );
}
