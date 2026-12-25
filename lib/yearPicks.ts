// Things to put on a 2027 board: what you already saved and haven't tried, then ideas picked for you.
import type { CityId } from "./cities";
import { thumbOf } from "./listed";
import { hasRealPhoto } from "./recommend";
import { getActivity, getFeed, listBoard } from "./services";
import type { Activity } from "./types";
import type { YearPick } from "./yearBoardKinds";

const pick = (a: Activity, saved: boolean): YearPick => ({ title: a.title, activityId: a.id, image: thumbOf(a.media), saved });

export async function yearPicks(userId: string, city: CityId, max = 24): Promise<YearPick[]> {
  const [board, feed] = await Promise.all([listBoard(userId), getFeed(userId, city).catch(() => [])]);
  const wanted = board.filter((b) => b.activityId && b.state !== "tried" && b.state !== "ongoing").slice(0, max / 2);
  const saves = (await Promise.all(wanted.map((b) => getActivity(b.activityId!, userId).catch(() => null)))).filter((a): a is Activity => !!a);
  const have = new Set(board.map((b) => b.activityId));
  // Certificates and side businesses have their own section.
  const ideas = feed.map((r) => r.activity).filter((a) => !have.has(a.id) && hasRealPhoto(a.media) && !/^gd_(cert|biz|skill|hustle)-/.test(a.id));
  return [...saves.map((a) => pick(a, true)), ...ideas.slice(0, max - saves.length).map((a) => pick(a, false))];
}
