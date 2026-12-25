import { decide } from "@/lib/helper/store";
import { api, body } from "@/lib/session";

/** Save, undo or say no. Works even if the helper is switched off later, so a change can always be undone. */
export const POST = api<{ params: Promise<{ id: string }> }>(async (u, req, ctx) => decide(u.id, (await ctx.params).id, (await body<{ do?: unknown }>(req)).do));
