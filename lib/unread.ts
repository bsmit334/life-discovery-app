// The number on the app's icon: every message you haven't read, not just how many chats they're in.
// Its own file because lib/push.ts needs it and the message files need lib/push.ts.
import { db } from "./db";
import { notDemoSql } from "./demo";
import { missingTable } from "./errors";

/** Unread messages, leaving out muted groups and anyone blocked. An invite to a group counts as one. */
export async function unreadTotal(me: string): Promise<number> {
  const count = async (sql: string) => {
    try {
      return (await (await db()).query(sql, [me]))[0].n as number;
    } catch (e) {
      if (missingTable(e)) return 0;
      throw e;
    }
  };
  const [direct, groups, invites] = await Promise.all([
    count(
      `select count(*)::int as n from (
         select id, case when user_a = $1 then user_b else user_a end as other,
                greatest(case when user_a = $1 then a_read_at else b_read_at end, case when user_a = $1 then a_cleared_at else b_cleared_at end) as seen
           from conversations where user_a = $1 or user_b = $1) c
         join messages m on m.conversation_id = c.id and m.sender_id = c.other and m.deleted_at is null and (c.seen is null or m.created_at > c.seen)
        where ${notDemoSql("c.other")} and not exists (select 1 from user_blocks b where b.blocker_id = $1 and b.blocked_id = c.other)`,
    ),
    count(
      `select count(*)::int as n from group_chat_members me
         join messages m on m.group_id = me.chat_id and m.event is null and m.deleted_at is null and m.sender_id <> me.user_id
          and m.created_at >= me.visible_from and (me.read_at is null or m.created_at > me.read_at)
        where me.user_id = $1 and me.status = 'active' and not me.muted and ${notDemoSql("m.sender_id")}
          and not exists (select 1 from user_blocks b where (b.blocker_id = $1 and b.blocked_id = m.sender_id) or (b.blocker_id = m.sender_id and b.blocked_id = $1))`,
    ),
    count("select count(*)::int as n from group_chat_members where user_id = $1 and status = 'invited' and not muted and read_at is null"),
  ]);
  return direct + groups + invites;
}
