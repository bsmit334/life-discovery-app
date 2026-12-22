import { api, body } from "@/lib/session";
import { addEntry, clearDiary, diaryDay, readDiary } from "@/lib/foodDiary";

export const GET = api((u, req) => readDiary(u.id, diaryDay(new URL(req.url).searchParams.get("day"))));
export const POST = api(async (u, req) => addEntry(u.id, await body(req)));
/** Deletes the whole diary. */
export const DELETE = api(async (u) => {
  await clearDiary(u.id);
  return { ok: true };
});
