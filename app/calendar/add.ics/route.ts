import { calendarText, entryFrom } from "@/lib/calendarKinds";
import { sameOrigin } from "@/lib/session";
import { siteUrl } from "@/lib/siteUrl";

/** One entry as a calendar file, which phones open with their own "Add to calendar" screen. Only from our own buttons, so nobody can send out invites that look like ours. */
export function GET(req: Request) {
  const e = sameOrigin(req) ? entryFrom(new URL(req.url).searchParams) : null;
  if (!e) return new Response("Open this from the plan or event on Lively.", { status: 404 });
  return new Response(calendarText([e], siteUrl()), {
    headers: { "content-type": "text/calendar; charset=utf-8", "content-disposition": 'inline; filename="lively-event.ics"', "cache-control": "no-store", "x-robots-tag": "noindex" },
  });
}
