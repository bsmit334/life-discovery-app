import { deletePage, goalLog, listPages, readPage, savePage } from "@/lib/journalStore";
import { api, body } from "@/lib/session";

type Ctx = { params: Promise<{ id: string }> };
/** ?goals=1: what the goals add up to. One page with ?every=day&day=2026-12-23, or the list of every page written. */
export const GET = api<Ctx>(async (u, req, ctx) => {
  const q = new URL(req.url).searchParams, id = (await ctx.params).id;
  if (q.get("goals")) return goalLog(u.id, id);
  return q.get("day") ? readPage(u.id, id, q.get("every"), q.get("day")) : listPages(u.id, id);
});
export const PUT = api<Ctx>(async (u, req, ctx) => savePage(u.id, (await ctx.params).id, await body(req)));
export const DELETE = api<Ctx>(async (u, req, ctx) => {
  const q = new URL(req.url).searchParams;
  return deletePage(u.id, (await ctx.params).id, q.get("every"), q.get("day"));
});
