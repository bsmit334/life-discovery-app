import { api, body } from "@/lib/session";
import { getBoardVisibility, setBoardVisibility } from "@/lib/sharing";

export const GET = api((u) => getBoardVisibility(u.id));
export const POST = api(async (u, req) => setBoardVisibility(u.id, (await body(req)).visibility));
