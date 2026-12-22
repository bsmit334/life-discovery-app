import { api, body } from "@/lib/session";
import { listGuests, removeGuest } from "@/lib/planGuests";

type Ctx = { params: Promise<{ id: string }> };

/** Friends who answered the invite without an account. Members of the plan only. */
export const GET = api<Ctx>(async (u, _req, ctx) => listGuests((await ctx.params).id, u.id));

/** Take someone off. Only for the person who made the plan. { guestId } */
export const DELETE = api<Ctx>(async (u, req, ctx) => removeGuest(u.id, (await ctx.params).id, String((await body<{ guestId: string }>(req)).guestId ?? "")));
