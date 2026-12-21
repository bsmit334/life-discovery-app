import { api, body } from "@/lib/session";
import { createSharedBoard, listSharedBoards } from "@/lib/friends";

export const GET = api((u) => listSharedBoards(u.id));
export const POST = api(async (u, req) => createSharedBoard(u.id, await body(req)));
