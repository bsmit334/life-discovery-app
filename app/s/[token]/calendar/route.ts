import { cookies } from "next/headers";
import { dateCalendar } from "@/lib/dateAsk";
import { GUEST_COOKIE } from "@/lib/planGuests";
import { currentUser } from "@/lib/session";
import { getSharedPage } from "@/lib/growth";
import { planIcs } from "@/lib/poster";
import { siteUrl } from "@/lib/siteUrl";

/** The plan as a calendar file, for anyone with the invite. */
export async function GET(_req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const p = await getSharedPage(token);
  if (p?.kind === "plan" && p.isDate) {
    const u = await currentUser();
    const c = await dateCalendar(p.planId, { userId: u?.id, key: (await cookies()).get(GUEST_COOKIE)?.value });
    return c ? file(planIcs({ ...c, id: p.planId, url: `${siteUrl()}/s/${token}` })) : new Response("Not found", { status: 404 });
  }
  if (p?.kind !== "plan" || !p.planDate) return new Response("Not found", { status: 404 });
  const at = (name?: string, address?: string) => (address ? [name, address].filter(Boolean).join(", ") : name);
  const first = p.stops[0];
  const place = first ? at(first.spot, first.address) : p.activity?.address ? at(p.activity.title, p.activity.address) : undefined;
  const evening = p.stops.map((s) => [s.timeText, s.spot ? at(s.spot, s.address) : s.label].filter(Boolean).join(", "));
  const ics = planIcs({ id: p.planId, title: p.title, planDate: p.planDate, timeText: p.timeText || first?.timeText || "", note: [...evening, p.note].filter(Boolean).join("\n"), place, url: `${siteUrl()}/s/${token}` });
  return file(ics);
}

function file(ics: string) {
  return new Response(ics, { headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": 'attachment; filename="lively-plan.ics"', "cache-control": "no-store" } });
}
