import { AppError } from "@/lib/errors";
import { calendarFile, KIND_INFO } from "@/lib/pageKinds";
import { itemPath, pageSection } from "@/lib/pages";
import { api, GUEST_ID } from "@/lib/session";
import { siteUrl } from "@/lib/siteUrl";

type Ctx = { params: Promise<{ id: string }> };

/** A public schedule as a calendar. Phone calendars fetch it again by themselves, with no login, so it stays right. */
export const GET = api<Ctx>(async (_u, _req, ctx) => {
  const s = await pageSection((await ctx.params).id, GUEST_ID);
  if (!s || !KIND_INFO[s.section.kind].dated) throw new AppError(404, "That schedule isn't available.");
  const file = calendarFile(`${s.owner.name}: ${s.section.title}`, s.owner.name, s.items, (i) => siteUrl() + itemPath(s.owner, i.id));
  return new Response(file, { headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": 'inline; filename="schedule.ics"', "cache-control": "public, max-age=900" } });
}, { public: true });
