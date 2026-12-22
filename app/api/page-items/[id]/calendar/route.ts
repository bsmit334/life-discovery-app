import { AppError } from "@/lib/errors";
import { calendarFile } from "@/lib/pageKinds";
import { itemPath, pageItem } from "@/lib/pages";
import { api, GUEST_ID } from "@/lib/session";
import { siteUrl } from "@/lib/siteUrl";

type Ctx = { params: Promise<{ id: string }> };

/** One game or event as a calendar file. */
export const GET = api<Ctx>(async (_u, _req, ctx) => {
  const r = await pageItem((await ctx.params).id, GUEST_ID);
  if (!r?.item.date) throw new AppError(404, "That isn't available.");
  const file = calendarFile(r.item.title, r.owner.name, [r.item], (i) => siteUrl() + itemPath(r.owner, i.id));
  return new Response(file, { headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": 'attachment; filename="lively-event.ics"' } });
}, { public: true });
