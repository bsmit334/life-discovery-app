import { api, body } from "@/lib/session";
import { eventGoing, setEventVisibility } from "@/lib/going";

// Who's going to an event that you're allowed to see; POST sets who can see your own "going".
type Ctx = { params: Promise<{ id: string }> };
export const GET = api<Ctx>(async (u, _req, ctx) => eventGoing((await ctx.params).id, u.id));
export const POST = api<Ctx>(async (u, req, ctx) => {
  const id = (await ctx.params).id;
  await setEventVisibility(u.id, id, (await body(req)).visibility);
  return eventGoing(id, u.id);
});
