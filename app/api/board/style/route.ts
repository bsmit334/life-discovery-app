import { api, body } from "@/lib/session";
import { getBoardStyle, saveBoardStyle } from "@/lib/boardStyle";

export const GET = api((u) => getBoardStyle(u.id));
export const PUT = api(async (u, req) => saveBoardStyle(u.id, await body(req)));
