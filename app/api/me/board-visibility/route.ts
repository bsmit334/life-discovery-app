import { api, body } from "@/lib/session";
import { boardLinkOn, getBoardVisibility, setBoardVisibility } from "@/lib/sharing";

export const GET = api(async (u) => ({ ...(await getBoardVisibility(u.id)), link: await boardLinkOn(u.id) }));
export const POST = api(async (u, req) => setBoardVisibility(u.id, (await body(req)).visibility));
