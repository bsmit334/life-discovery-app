import { api, body, GUEST_ID } from "@/lib/session";
import { readMore, saveMore } from "@/lib/postMore";

type Ctx = { params: Promise<{ id: string }> };

export const GET = api<Ctx>(async (u, _req, ctx) => readMore(u?.id ?? GUEST_ID, (await ctx.params).id), { public: true });

/** Add, change or clear "See more" on your own post. */
export const PUT = api<Ctx>(async (u, req, ctx) => saveMore(u.id, (await ctx.params).id, await body(req)));
