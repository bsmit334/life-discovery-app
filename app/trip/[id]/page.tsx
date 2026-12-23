import type { Metadata } from "next";
import Link from "next/link";
import Nav from "@/components/Nav";
import ReferralLinks from "@/components/ReferralLinks";
import JoinTrip from "@/components/trip/JoinTrip";
import TripPlanner from "@/components/trip/TripPlanner";
import { currentCityId } from "@/lib/city";
import { AppError } from "@/lib/errors";
import { userOrLogin } from "@/lib/joinLink";
import { thumbOf } from "@/lib/listed";
import { getActivity } from "@/lib/services";
import { getTrip, ideasFor, peekTrip } from "@/lib/tripStore";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Trip · Lively", robots: { index: false } };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ code?: string }> };

export default async function Page({ params, searchParams }: Props) {
  const { id } = await params;
  const { code } = await searchParams;
  const u = await userOrLogin(`/trip/${id}${typeof code === "string" ? `?code=${encodeURIComponent(code)}` : ""}`);
  const quiet = (e: unknown) => { if (e instanceof AppError && (e.status === 404 || e.status === 503)) return null; throw e; };
  const trip = await getTrip(u.id, id).catch(quiet);
  const peek = trip ? null : await peekTrip(u.id, id, code).catch(quiet);
  const [activity, ideas] = trip ? await Promise.all([trip.activityId ? getActivity(trip.activityId, u.id).catch(() => null) : null, ideasFor(trip, await currentCityId())]) : [null, []];
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="narrow tp-page">
        <Link href="/travel" className="muted small">Back to Travel</Link>
        {trip ? (
          <>
            <TripPlanner initial={trip} ideas={ideas} me={u.id} photo={activity ? thumbOf(activity.media) : undefined} />
            {trip.place && <ReferralLinks src="trip" title="Book it" queries={{ stays: trip.place, tours: trip.place }} />}
          </>
        ) : peek ? <JoinTrip id={id} code={code!} trip={peek} /> : (
          <div className="panel center" style={{ marginTop: 16 }}>
            <h2>This trip isn't available</h2>
            <p className="muted">It may have been deleted, or the link has changed. Ask whoever sent it for a new one.</p>
          </div>
        )}
      </div>
    </main>
  );
}
