import { api, body } from "@/lib/session";
import { createYearBoard } from "@/lib/yearBoards";

/** Start a 2027 board. */
export const POST = api(async (u, req) => createYearBoard(u.id, await body(req)));
