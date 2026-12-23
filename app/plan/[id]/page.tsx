import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import DateSent from "@/components/date/DateSent";
import { askLink, loadAsk } from "@/lib/dateAsk";
import { cityToday, nightOptions } from "@/lib/going";
import Nav from "@/components/Nav";
import PlanView from "@/components/PlanView";
import { AlertsTip } from "@/components/PhoneAlerts";
import { userOrLogin } from "@/lib/joinLink";
import { getPlan } from "@/lib/friends";
import { getActivity } from "@/lib/services";
import { AppError } from "@/lib/errors";
import { myShareLink, photoOf } from "@/lib/growth";
import { listGuests } from "@/lib/planGuests";
import { planHome } from "@/lib/planHome";
import { onMyBoard } from "@/lib/boardBlocks";
import { motifFor } from "@/lib/poster";
import { STOP_LABELS } from "@/lib/nightKinds";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ code?: string }> };

export default async function Page({ params, searchParams }: Props) {
  const { id } = await params;
  const { code } = await searchParams;
  const u = await userOrLogin(`/plan/${id}${code ? `?code=${encodeURIComponent(code)}` : ""}`);
  const ask = await loadAsk(id, { userId: u.id });
  if (ask) {
    const link = await askLink(id);
    // The person who was asked has one page for it: the invite.
    if (ask.viewer !== "host") {
      if (ask.viewer === "answered" && link) redirect(`/s/${link}`);
      notFound();
    }
    return (
      <main className="page">
        <Nav admin={u.role === "admin"} name={u.name} />
        <div className="narrow">
          <Link href="/friends" className="muted small">Back to friends and plans</Link>
          <DateSent initial={ask} token={link} today={cityToday()} nights={nightOptions()} />
        </div>
      </main>
    );
  }
  let plan = null;
  let off = false;
  try {
    plan = await getPlan(id, u.id, code);
  } catch (e) {
    if (e instanceof AppError && e.status === 503) off = true;
    else throw e;
  }
  const shareLink = plan?.myStatus ? await myShareLink(u.id, "plan", plan.id) : null;
  const guests = plan?.myStatus ? await listGuests(plan.id, u.id) : [];
  const home = plan?.myStatus ? await planHome(plan.id, u.id) : null;
  const onBoard = plan?.myStatus ? await onMyBoard(u.id, `/plan/${plan.id}`) : false;
  const activity = plan?.activityId ? await getActivity(plan.activityId, u.id) : null;
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="narrow">
        <Link href="/friends" className="muted small">Back to friends and plans</Link>
        {plan ? (
          <>
            {plan.myStatus && <AlertsTip text="Get an alert when friends answer or the day changes." />}
            <PlanView initial={plan} invite={{ token: shareLink?.token, look: shareLink?.look, guests, photo: photoOf(activity), motif: motifFor(plan.title, activity?.tags ?? plan.night.stops.map((x) => STOP_LABELS[x.kind])) }} me={u.username} home={home} onBoard={onBoard} code={code} activity={activity ? { id: activity.id, title: activity.title, media: activity.media, costText: activity.costText, address: activity.address } : null} />
          </>
        ) : (
          <div className="panel center" style={{ marginTop: 16 }}>
            <h2>{off ? "Plans with friends aren't switched on yet" : "This plan isn't available"}</h2>
            <p className="muted">{off ? "It needs a quick database update. Try again soon." : "It may have been deleted, or the link is missing part of its code. Ask whoever sent it for a fresh link."}</p>
          </div>
        )}
      </div>
    </main>
  );
}
