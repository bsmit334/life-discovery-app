import { after } from "next/server";
import { api, body, GUEST_ID } from "@/lib/session";
import { GOING_GRACE_MS, goingFor, setGoing, tellFriendsGoing } from "@/lib/going";

export const maxDuration = 60;

// GET ?activityId=... : who's going (counts, and names you're allowed to see). POST: say you're going.
export const GET = api(async (u, req) => goingFor(new URL(req.url).searchParams.get("activityId") ?? "", u?.id ?? GUEST_ID), { public: true });
export const POST = api(async (u, req) => {
  const b = await body(req);
  const plan = await setGoing(u.id, b);
  after(async () => {
    await new Promise((r) => setTimeout(r, GOING_GRACE_MS));
    await tellFriendsGoing(u.id, plan);
  });
  return goingFor(String(b.activityId), u.id);
});
