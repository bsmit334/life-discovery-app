// Who may see whose name on a night out, and how small a crowd can be before its number gives someone away.
// SQL pieces with no database of their own, so events, plans and the feed all follow the same rules.
import { notDemoSql } from "./demo";

export const GUEST = "guest";

/**
 * People whose names you can't see are only counted once there are this many of them on the same night.
 * "1 going" at a quiet bar says too much about one person, even without a name.
 */
export const MIN_HIDDEN = 3;

/** True when viewer and owner have blocked each other in either direction, or either is a hidden sample account. */
export const blockedSql = (viewer: string, owner: string) =>
  `(not ${notDemoSql(owner)} or not ${notDemoSql(viewer)} or exists (select 1 from user_blocks bk where (bk.blocker_id = ${viewer} and bk.blocked_id = ${owner}) or (bk.blocker_id = ${owner} and bk.blocked_id = ${viewer})))`;
export const notBlockedSql = (viewer: string, owner: string) => `not ${blockedSql(viewer, owner)}`;
/** True when viewer and owner follow each other. */
export const mutualSql = (viewer: string, owner: string) =>
  `exists (select 1 from follows fa join follows fb on fb.follower_id = fa.followee_id and fb.followee_id = fa.follower_id where fa.follower_id = ${viewer} and fa.followee_id = ${owner})`;
/** Whether the viewer may see the owner's name on a plan with this visibility. */
export const nameVisibleSql = (viewer: string, owner: string, vis: string) =>
  `(${owner} = ${viewer} or (${vis} <> 'private' and ${viewer} <> '${GUEST}' and not ${blockedSql(viewer, owner)} and (${vis} = 'public' or ${mutualSql(viewer, owner)})))`;

/** How many people to show for one night: everyone this viewer can name, plus the others once there are enough of them. */
export function shownCount(rows: { visible: boolean; visibility: string }[]): number {
  const counted = rows.filter((r) => r.visibility !== "private");
  const hidden = counted.filter((r) => !r.visible).length;
  return counted.length - (hidden < MIN_HIDDEN ? hidden : 0);
}

/** The same number for an event, in SQL. A Lively-hosted event with a set number of spots shows its real count. */
export const eventGoingSql = (viewer: string, event = "e") => {
  const seen = nameVisibleSql(viewer, "r.user_id", "r.visibility");
  return `(select (count(*) filter (where ${event}.hosted or ${seen}) + case when count(*) filter (where not ${seen}) >= ${MIN_HIDDEN} and not ${event}.hosted then count(*) filter (where not ${seen}) else 0 end)::int
     from city_event_rsvps r where r.event_id = ${event}.id and r.state = 'going' and r.visibility <> 'private')`;
};
