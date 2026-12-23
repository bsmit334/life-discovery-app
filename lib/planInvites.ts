// Inviting people to a plan: friends one by one, a whole group chat at once, or someone who isn't a friend yet.
// - A friend (you follow each other) goes on the plan and gets an alert.
// - A group chat gets the plan posted in it, and everyone in the chat goes on the plan. They already share a
//   chat with you, so they don't all have to be your friends. Someone who hasn't joined the chat yet isn't added.
// - Anyone else gets the plan as a message, under the usual rules for messaging someone new (lib/messages.ts).
// Two people who blocked each other never end up on the same plan this way.
import { db } from "./db";
import { AppError, missingTable } from "./errors";
import { addInvitees, getPlan, listFriends, type GroupPlan } from "./friends";
import { mutualSql, notBlockedSql } from "./going";
import { groupPeople, listGroups, shareToGroups, type GroupRow } from "./groupChats";
import { shareToPeople } from "./messages";
import { toProfile } from "./repo";
import type { Profile } from "./types";

type Person = Pick<Profile, "id" | "username" | "name" | "avatarUrl">;
export interface Who { people: string[]; groups: string[] }
export interface PeopleToInvite {
  groups: Pick<GroupRow, "id" | "name" | "faces" | "count">[];
  /** The same people as a plan you made or joined lately. */
  crews: { from: string; people: Person[] }[];
  friends: Person[];
  /** People you follow who don't follow you back. They get a message instead. */
  following: Person[];
}
export interface InviteResult { plan: GroupPlan; invited: string[]; messaged: string[]; groups: string[]; failed: string[] }

const person = (p: Profile): Person => ({ id: p.id, username: p.username, name: p.name || p.username, avatarUrl: p.avatarUrl });
const strings = (v: unknown, max: number) => [...new Set((Array.isArray(v) ? v : []).filter((x): x is string => typeof x === "string" && !!x))].slice(0, max);

/** Everyone the invite list offers before you search. planId leaves that plan's own chat out. */
export async function peopleToInvite(me: string, planId?: string): Promise<PeopleToInvite> {
  const d = await db();
  const [chats, friends, following] = await Promise.all([
    listGroups(me),
    listFriends(me),
    d.query(
      `select u.* from follows f join users u on u.id = f.followee_id
        where f.follower_id = $1 and u.username is not null and not ${mutualSql("$1", "u.id")} and ${notBlockedSql("$1", "u.id")} order by f.created_at desc limit 40`,
      [me],
    ),
  ]);
  const own = planId ? (await d.query("select id from group_chats where plan_id = $1", [planId]).catch((e) => { if (missingTable(e)) return []; throw e; }))[0]?.id : undefined;
  return {
    groups: chats.filter((g) => !g.isRequest && g.count > 1 && g.id !== own).slice(0, 20).map(({ id, name, faces, count }) => ({ id, name, faces, count })),
    crews: await crews(me, friends, planId),
    friends: friends.map(person),
    following: following.map((r) => person(toProfile(r))),
  };
}

/** Sets of two or more friends you've planned with in the last three months, newest first. */
async function crews(me: string, friends: Profile[], planId?: string): Promise<PeopleToInvite["crews"]> {
  const byId = new Map(friends.map((f) => [f.id, f]));
  try {
    const rows = await (await db()).query(
      `select g.id, g.title, array_agg(o.user_id order by o.user_id) as others from group_plans g
         join plan_members mine on mine.plan_id = g.id and mine.user_id = $1
         join plan_members o on o.plan_id = g.id and o.user_id <> $1 and o.status <> 'out'
        where g.created_at > now() - interval '90 days' and g.id is distinct from $2
          and not exists (select 1 from group_chats c where c.plan_id = g.id)
        group by g.id having count(*) between 2 and 12 order by g.created_at desc limit 20`,
      [me, planId ?? null],
    );
    const seen = new Set<string>();
    const out: PeopleToInvite["crews"] = [];
    for (const r of rows) {
      const ids: string[] = r.others;
      const key = ids.join();
      if (seen.has(key) || !ids.every((id) => byId.has(id))) continue;
      seen.add(key);
      out.push({ from: r.title, people: ids.map((id) => person(byId.get(id)!)) });
    }
    return out.slice(0, 3);
  } catch (e) {
    if (missingTable(e)) return [];
    throw e;
  }
}

/** Invite any mix of people and group chats. What worked is kept even when some of it couldn't be done. */
export async function invitePeople(me: string, planId: string, who: { people?: unknown; groups?: unknown }): Promise<InviteResult> {
  const names = strings(who.people, 30).map((n) => n.toLowerCase().replace(/^@/, ""));
  const groupIds = strings(who.groups, 10);
  if (!names.length && !groupIds.length) throw new AppError(400, "Pick who to invite.");
  if (!(await getPlan(planId, me))) throw new AppError(404, "Plan not found.");
  const failed: string[] = [];
  const groups: string[] = [];
  const invited: string[] = [];

  const rows = names.length ? await (await db()).query(`select u.id, u.username, u.name, ${mutualSql("$1", "u.id")} as friend from users u where u.username = any($2::text[]) and u.id <> $1`, [me, names]) : [];
  const friends = rows.filter((r) => r.friend);
  invited.push(...(await addInvitees(me, planId, friends.map((r) => r.id), { invitedBy: me })));

  // The chat is told in the chat, so its people get one buzz instead of two.
  const reached: string[] = [];
  for (const id of groupIds) {
    try {
      const g = await groupPeople(me, id);
      const mine = g.people.filter((p) => p.friend).map((p) => p.id);
      invited.push(...(await addInvitees(me, planId, mine, { invitedBy: me, push: false })));
      // Not a friend: on the plan, but a home address on it waits for the host's yes (lib/planHome.ts).
      invited.push(...(await addInvitees(me, planId, g.people.filter((p) => !p.friend).map((p) => p.id), { invitedBy: null, push: false })));
      groups.push(g.name);
      reached.push(id);
    } catch (e) {
      if (!(e instanceof AppError) || e.status === 503) throw e;
      failed.push(e.message);
    }
  }
  if (reached.length) failed.push(...(await shareToGroups(me, reached, { kind: "plan", id: planId })).failed);

  const others = rows.filter((r) => !r.friend);
  const sent = others.length ? await shareToPeople(me, others.map((r) => r.username), { kind: "plan", id: planId }) : { sent: [], failed: [] };
  failed.push(...sent.failed.map((f) => `@${f.username}: ${f.error}`), ...names.filter((n) => !rows.some((r) => r.username === n)).map((n) => `@${n} wasn't found.`));
  return {
    plan: (await getPlan(planId, me))!, invited, groups, failed,
    messaged: others.filter((r) => sent.sent.includes(r.username)).map((r) => r.name || r.username),
  };
}
