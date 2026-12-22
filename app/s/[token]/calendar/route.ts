import { getSharedPage } from "@/lib/growth";
import { planIcs } from "@/lib/poster";
import { siteUrl } from "@/lib/siteUrl";

/** The plan as a calendar file, for anyone with the invite. */
export async function GET(_req: Request, ctx: { params: Promise<{ token: string }> }) {
  const { token } = await ctx.params;
  const p = await getSharedPage(token);
  if (p?.kind !== "plan" || !p.planDate) return new Response("Not found", { status: 404 });
  const place = [p.activity?.title, p.activity?.address].filter(Boolean).join(", ");
  const ics = planIcs({ id: p.planId, title: p.title, planDate: p.planDate, timeText: p.timeText, note: p.note, place: p.activity?.address ? place : undefined, url: `${siteUrl()}/s/${token}` });
  return new Response(ics, { headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": 'attachment; filename="lively-plan.ics"', "cache-control": "no-store" } });
}
