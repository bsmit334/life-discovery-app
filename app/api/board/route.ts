import { api, body } from "@/lib/session";
import { addCustomBoardItem, listBoard, restoreBoardItem, saveToBoard } from "@/lib/services";
import type { BoardState } from "@/lib/types";
import { after } from "next/server";
import { notifyNewMatches } from "@/lib/matches";

export const GET = api((u) => listBoard(u.id));

export const POST = api(async (u, req) => {
  const b = await body<{ activityId?: string; state?: BoardState; title?: string; theme?: string; notes?: string; place?: unknown; planDate?: string; links?: string[]; restore?: unknown }>(req);
  if (b.restore) return restoreBoardItem(u.id, b.restore);
  if (b.activityId) {
    const item = await saveToBoard(u.id, String(b.activityId), b.state);
    after(() => notifyNewMatches(u.id, String(b.activityId)));
    return item;
  }
  return addCustomBoardItem(u.id, { title: String(b.title || ""), theme: b.theme, notes: b.notes, state: b.state, place: b.place, planDate: b.planDate, links: b.links });
});
