import { api, body } from "@/lib/session";
import { boardLinkOn, getBoardVisibility, setBoardVisibility } from "@/lib/sharing";

export const GET = api(async (u) => ({ ...(await getBoardVisibility(u.id)), link: await boardLinkOn(u.id) }));
export const POST = api(async (u, req) => {
  const b = await body(req);
  return setBoardVisibility(u.id, b.visibility, typeof b.look === "boolean" ? { look: b.look, plans: b.plans === true, pics: b.pics === true } : undefined);
});
