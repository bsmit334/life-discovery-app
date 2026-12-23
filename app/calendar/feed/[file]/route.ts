import { calendarOf, openFeed } from "@/lib/calendar";
import { calendarText } from "@/lib/calendarKinds";
import { siteUrl } from "@/lib/siteUrl";

/** Someone's plans, for their calendar app. The address is the key, so there's no login. It sits outside /api because Google won't read what robots.txt closes. */
export async function GET(req: Request, ctx: { params: Promise<{ file: string }> }) {
  const { file } = await ctx.params;
  const mine = await openFeed(file.replace(/\.ics$/, ""), req.headers.get("user-agent") ?? "");
  if (!mine) return new Response("This calendar link doesn't work any more.", { status: 404, headers: { "cache-control": "no-store" } });
  return new Response(calendarText(await calendarOf(mine.userId, mine.include), siteUrl(), "Lively"), {
    headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": 'inline; filename="lively.ics"', "cache-control": "private, no-store", "x-robots-tag": "noindex", "referrer-policy": "no-referrer" },
  });
}
