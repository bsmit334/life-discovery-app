import { api, body } from "@/lib/session";
import { addCustomBoardItem, listBoard, saveToBoard } from "@/lib/services";
import type { BoardState } from "@/lib/types";

export const GET = api((u) => listBoard(u.id));

export const POST = api(async (u, req) => {
  const b = await body<{ activityId?: string; state?: BoardState; title?: string; theme?: string; notes?: string }>(req);
  if (b.activityId) return saveToBoard(u.id, String(b.activityId), b.state);
  return addCustomBoardItem(u.id, { title: String(b.title || ""), theme: b.theme, notes: b.notes, state: b.state });
});
