import { api, body } from "@/lib/session";
import { deletePayout, recordPayout, referralStats } from "@/lib/affiliateServer";

export const GET = api(async (u, req) => referralStats(u.id, Number(new URL(req.url).searchParams.get("days")) || 30));
export const POST = api(async (u, req) => {
  const b = await body<{ program?: string; month?: string; amount?: number | string; note?: string; deleteId?: string }>(req);
  return b.deleteId ? deletePayout(u.id, b.deleteId) : recordPayout(u.id, b);
});
