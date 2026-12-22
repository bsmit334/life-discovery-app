import { after } from "next/server";
import { api, body } from "@/lib/session";
import { setRsvp } from "@/lib/cityEvents";
import { GOING_GRACE_MS, tellFriendsGoing } from "@/lib/going";

export const maxDuration = 60;

type Ctx = { params: Promise<{ id: string }> };
export const POST = api<Ctx>(async (u, req, ctx) => {
  const { id } = await ctx.params;
  const state = (await body<{ state: "going" | "interested" | null }>(req)).state ?? null;
  const out = await setRsvp(u.id, id, state);
  if (state === "going") after(async () => {
    await new Promise((r) => setTimeout(r, GOING_GRACE_MS));
    await tellFriendsGoing(u.id, { eventId: id });
  });
  return out;
});
