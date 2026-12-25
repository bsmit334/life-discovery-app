import { api, body } from "@/lib/session";
import { joinYearBoard } from "@/lib/yearBoards";

/** Join from an invite link. */
export const POST = api(async (u, req) => joinYearBoard(u.id, (await body(req)).token));
