import { after } from "next/server";
import { api, body } from "@/lib/session";
import { notifyNewMatches } from "@/lib/matches";
import { makeSavePlace, savePlaces, setSavePlaces } from "@/lib/savePlaces";

/** Which boards something is on, and the ones it could go on. */
export const GET = api((u, req) => {
  const q = new URL(req.url).searchParams;
  return savePlaces(u.id, { activityId: q.get("activityId") ?? undefined, postId: q.get("postId") ?? undefined, itemId: q.get("itemId") ?? undefined });
});
/** Put it where you ticked. */
export const PUT = api(async (u, req) => {
  const b = await body<{ activityId?: string; postId?: string; itemId?: string; main?: boolean; section?: string | null; boards?: string[] }>(req);
  const r = await setSavePlaces(u.id, b, b);
  if (r.main && b.activityId) after(() => notifyNewMatches(u.id, String(b.activityId)));
  return r;
});
/** Make a new board to save to. */
export const POST = api(async (u, req) => makeSavePlace(u.id, await body(req)));
