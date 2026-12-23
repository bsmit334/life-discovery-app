// Your usual spots: places you've planned to be on two or more nights. Worked out only from your own
// "I'm going" taps and plans you said yes to with friends, never from your phone's location, and only you see them.
//
// "I'm going" plans are deleted after the night, so what's kept is a tally per place: how many nights, and the
// latest one. Taking a spot off the list deletes its tally and stops counting it.
import { db, type Tx } from "./db";

export const USUAL_NIGHTS = 2;
export interface UsualSpot { activityId: string; times: number }

const tallyOn = async (d: Tx) => !!(await d.query("select to_regclass('usual_spots') as t"))[0]?.t;
/** The same night also planned with friends counts once, from the plan with friends (which isn't deleted). */
const ALSO_WITH_FRIENDS = `exists (select 1 from group_plans gp join plan_members pm on pm.plan_id = gp.id
  where pm.user_id = np.user_id and pm.status = 'in' and gp.activity_id = np.activity_id and gp.plan_date = np.night)`;

/** Delete "I'm going" plans from before this night, adding each to its owner's own tally first. */
export async function endNights(d: Tx, before: string) {
  if (!(await tallyOn(d))) { await d.query("delete from night_plans where night < $1", [before]); return; }
  await d.query(
    `with np as (delete from night_plans where night < $1 returning user_id, activity_id, night)
     insert into usual_spots (user_id, activity_id, times, last_night)
       select np.user_id, np.activity_id, count(*)::int, max(np.night) from np where not ${ALSO_WITH_FRIENDS} group by 1, 2
     on conflict (user_id, activity_id) do update set times = usual_spots.times + excluded.times, last_night = greatest(usual_spots.last_night, excluded.last_night)
       where not usual_spots.hidden`,
    [before],
  );
}

/** The places this person keeps going back to, most nights first. */
export async function usualSpots(userId: string, today: string): Promise<UsualSpot[]> {
  const d = await db();
  const kept = await tallyOn(d);
  const rows = await d.query(
    `select n.activity_id, sum(n.times)::int as times, max(n.last) as last from (
       select np.activity_id, 1 as times, np.night as last from night_plans np where np.user_id = $1 and np.night < $2 and not ${ALSO_WITH_FRIENDS}
       union all
       select x.activity_id, 1, x.plan_date from (select distinct gp.activity_id, gp.plan_date from group_plans gp join plan_members pm on pm.plan_id = gp.id
         where pm.user_id = $1 and pm.status = 'in' and gp.activity_id is not null and gp.plan_date < $2) x
       ${kept ? "union all select activity_id, times, last_night from usual_spots where user_id = $1 and not hidden" : ""}
     ) n join activities a on a.id = n.activity_id and a.status = 'published' and (a.address is not null or a.lat is not null)
     ${kept ? "where not exists (select 1 from usual_spots h where h.user_id = $1 and h.activity_id = n.activity_id and h.hidden)" : ""}
     group by n.activity_id having sum(n.times) >= ${USUAL_NIGHTS} order by times desc, last desc nulls last, n.activity_id limit 12`,
    [userId, today],
  );
  return rows.map((r) => ({ activityId: r.activity_id, times: r.times }));
}

/** Take a spot off your list for good: its tally is wiped and it isn't counted again. */
export async function forgetSpot(userId: string, activityId: string): Promise<boolean> {
  const d = await db();
  if (!(await tallyOn(d))) return false;
  const [a] = await d.query("select 1 from activities where id = $1", [activityId]);
  if (!a) return true;
  await d.query(
    `insert into usual_spots (user_id, activity_id, times, last_night, hidden) values ($1, $2, 0, null, true)
     on conflict (user_id, activity_id) do update set times = 0, last_night = null, hidden = true`,
    [userId, activityId],
  );
  return true;
}

/** For "download my data". */
export async function exportUsual(userId: string) {
  const d = await db();
  return (await tallyOn(d)) ? d.query("select activity_id, times, last_night, hidden from usual_spots where user_id = $1 order by times desc", [userId]) : [];
}
