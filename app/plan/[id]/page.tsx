import Link from "next/link";
import Nav from "@/components/Nav";
import PlanView from "@/components/PlanView";
import { userOrLogin } from "@/lib/joinLink";
import { getPlan } from "@/lib/friends";
import { getActivity } from "@/lib/services";
import { AppError } from "@/lib/errors";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ code?: string }> };

export default async function Page({ params, searchParams }: Props) {
  const { id } = await params;
  const { code } = await searchParams;
  const u = await userOrLogin(`/plan/${id}${code ? `?code=${encodeURIComponent(code)}` : ""}`);
  let plan = null;
  let off = false;
  try {
    plan = await getPlan(id, u.id, code);
  } catch (e) {
    if (e instanceof AppError && e.status === 503) off = true;
    else throw e;
  }
  const activity = plan?.activityId ? await getActivity(plan.activityId, u.id) : null;
  return (
    <main className="page">
      <Nav admin={u.role === "admin"} name={u.name} />
      <div className="narrow">
        <Link href="/friends" className="muted small">Back to friends and plans</Link>
        {plan ? (
          <PlanView initial={plan} me={u.username} code={code} activity={activity ? { id: activity.id, title: activity.title, media: activity.media, costText: activity.costText, address: activity.address } : null} />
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
