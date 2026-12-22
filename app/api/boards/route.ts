import { api, body } from "@/lib/session";
import { createBoard, listBoards } from "@/lib/boards";

export const GET = api((u) => listBoards(u.id));
export const POST = api(async (u, req) => createBoard(u.id, await body(req)));
