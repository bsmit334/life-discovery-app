import { api, body } from "@/lib/session";
import { addPiece, listPieces } from "@/lib/boardBlocks";

export const GET = api((u, req) => listPieces(u.id, new URL(req.url).searchParams.get("board")));
export const POST = api(async (u, req) => addPiece(u.id, await body(req)));
