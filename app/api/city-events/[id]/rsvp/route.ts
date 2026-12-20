import { api, body } from "@/lib/session";
import { setRsvp } from "@/lib/cityEvents";

type Ctx = { params: Promise<{ id: string }> };
export const POST = api<Ctx>(async (u, req, ctx) => setRsvp(u.id, (await ctx.params).id, (await body<{ state: "going" | "interested" | null }>(req)).state ?? null));
