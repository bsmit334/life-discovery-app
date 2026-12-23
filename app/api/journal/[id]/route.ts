import { deletePage, listPages, readPage, savePage } from "@/lib/journalStore";
import { api, body } from "@/lib/session";

type Ctx = { params: Promise<{ id: string }> };
/** One page with ?every=day&day=2026-12-23, or the list of every page written. */
export const GET = api<Ctx>(async (u, req, ctx) => {
  const q = new URL(req.url).searchParams, id = (await ctx.params).id;
  return q.get("day") ? readPage(u.id, id, q.get("every"), q.get("day")) : listPages(u.id, id);
});
export const PUT = api<Ctx>(async (u, req, ctx) => savePage(u.id, (await ctx.params).id, await body(req)));
export const DELETE = api<Ctx>(async (u, req, ctx) => {
  const q = new URL(req.url).searchParams;
  return deletePage(u.id, (await ctx.params).id, q.get("every"), q.get("day"));
});
