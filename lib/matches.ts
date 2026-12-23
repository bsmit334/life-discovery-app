// Matches with friends: "You and Sam both want to try Joe Kools", with one tap to make it a plan.
// Only between friends (mutual follows) whose Life Boards are shared with friends or everyone, so a
// private board never gives anything away. Blocked pairs never match.
import { db } from "./db";
import { missingTable } from "./errors";
import { mutualSql, notBlockedSql } from "./going";
import { stillOnSql } from "./sharing";
import { notify } from "./notifications";
import { listed } from "./listed";
import { toProfile } from "./repo";
import type { Activity, Profile } from "./types";

export interface FriendMatch { activity: Activity; friends: Profile[] }
const OPEN = "('curious','want_to_try','planning')";
const columnMissing = (e: unknown) => missingTable(e) || /column .* does not exist/i.test(String((e as Error)?.message));

/** Things on your board that friends with shared boards also want to do, newest first. */
export async function friendMatches(userId: string, limit = 8): Promise<FriendMatch[]> {
  try {
    const d = await db();
    const rows = await d.query(
      `select a.*, mine.updated_at as m_at, u.id as f_id, u.username as f_username, u.name as f_name, u.avatar_url as f_avatar
         from board_items mine
         join board_items theirs on theirs.activity_id = mine.activity_id and theirs.user_id <> mine.user_id and theirs.state in ${OPEN}
         join users u on u.id = theirs.user_id and u.board_visibility in ('friends','public')
         join activities a on a.id = mine.activity_id and a.status = 'published'
        where mine.user_id = $1 and mine.state in ${OPEN} and ${mutualSql("$1", "theirs.user_id")} and ${notBlockedSql("$1", "theirs.user_id")} and ${stillOnSql("theirs")}
        order by greatest(mine.updated_at, theirs.updated_at) desc limit 200`,
      [userId],
    );
    const show = await listed();
    const by = new Map<string, FriendMatch>();
    for (const r of rows) {
      const m = by.get(r.id) ?? { activity: show(r), friends: [] };
      if (!m.friends.some((f) => f.id === r.f_id)) m.friends.push(toProfile({ id: r.f_id, username: r.f_username, name: r.f_name, avatar_url: r.f_avatar }));
      by.set(r.id, m);
    }
    return [...by.values()].slice(0, limit);
  } catch (e) {
    if (columnMissing(e)) return [];
    throw e;
  }
}

/** After a save: tell both people when it matches a friend's board (both boards must be shared with friends). */
export async function notifyNewMatches(userId: string, activityId: string) {
  try {
    const d = await db();
    const [me] = await d.query("select username, board_visibility from users where id = $1", [userId]);
    if (!me || me.board_visibility === "private") return;
    const rows = await d.query(
      `select u.id, u.username, a.title from board_items b join users u on u.id = b.user_id and u.board_visibility in ('friends','public')
         join activities a on a.id = b.activity_id
        where b.activity_id = $2 and b.user_id <> $1 and b.state in ${OPEN} and ${mutualSql("$1", "b.user_id")} and ${notBlockedSql("$1", "b.user_id")} and ${stillOnSql("b")} limit 20`,
      [userId, activityId],
    );
    for (const r of rows) {
      const pair = [userId, r.id].sort().join(":");
      await notify(r.id, { kind: "match", title: `You and ${me.username} both want to try ${r.title}`, body: `Make it a plan together?`, url: "/home#matches", dedupe: `match:${activityId}:${pair}` });
      await notify(userId, { kind: "match", title: `You and ${r.username} both want to try ${r.title}`, body: `Make it a plan together?`, url: "/home#matches", dedupe: `match:${activityId}:${pair}` });
    }
  } catch (e) {
    if (!columnMissing(e)) console.error("match notify failed", e);
  }
}
