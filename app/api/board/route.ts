import { api, body } from "@/lib/session";
import { addCustomBoardItem, listBoard, saveToBoard } from "@/lib/services";
import type { BoardState } from "@/lib/types";
import { after } from "next/server";
import { notifyNewMatches } from "@/lib/matches";

export const GET = api((u) => listBoard(u.id));

export const POST = api(async (u, req) => {
  const b = await body<{ activityId?: string; state?: BoardState; title?: string; theme?: string; notes?: string; link?: string }>(req);
  if (b.activityId) {
    const item = await saveToBoard(u.id, String(b.activityId), b.state);
    after(() => notifyNewMatches(u.id, String(b.activityId)));
    return item;
  }
  return addCustomBoardItem(u.id, { title: String(b.title || ""), theme: b.theme, notes: b.notes, state: b.state, link: typeof b.link === "string" ? b.link : undefined });
});
