import { api, body } from "@/lib/session";
import { goingFor, setGoing } from "@/lib/going";

// GET ?activityId=... : who's going (counts, and names you're allowed to see). POST: say you're going.
export const GET = api(async (u, req) => goingFor(new URL(req.url).searchParams.get("activityId") ?? "", u.id));
export const POST = api(async (u, req) => {
  const b = await body(req);
  await setGoing(u.id, b);
  return goingFor(String(b.activityId), u.id);
});
