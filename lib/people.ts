// Finding people: search by name or username, and people you probably know already. Friends are people
// who follow each other. We only suggest someone when there's a real link (they follow you, one of you
// invited the other, you share a group chat or a plan, or you have friends in common). Nobody is searchable by email, phone, school or
// location, and anyone can take themselves out of search and suggestions in Settings.
import { notDemoSql } from "./demo";
import { db } from "./db";
import { notBlockedSql } from "./going";
import { toProfile } from "./repo";
import type { AccountType, Profile } from "./types";

/** Where the two of you stand: friends follow each other. */
export type Relation = "friends" | "following" | "follows_you" | "none";
export interface FoundPerson { id: string; username: string; name: string; avatarUrl?: string; accountType: AccountType; relation: Relation; mutuals: number; /** Why they're suggested, when it isn't friends in common. */ invite?: "invited_you" | "you_invited"; /** You're both in a group chat or a plan already. */ together?: "chat" | "plan" }
export interface PeopleSuggestions { followsYou: FoundPerson[]; mayKnow: FoundPerson[] }

const FOLLOWS = (a: string, b: string) => `exists (select 1 from follows fx where fx.follower_id = ${a} and fx.followee_id = ${b})`;
/** People who turned search off are still found by those they follow. Expects users as `u` and the viewer as $1. (to_jsonb: also works before supabase/028.) */
export const FINDABLE = `(coalesce(to_jsonb(u)->'profile_style'->>'unlisted', '') <> 'true' or u.id = $1 or ${FOLLOWS("u.id", "$1")})`;
const OPEN = `u.username is not null and u.role = 'user' and to_jsonb(u)->>'suspended_at' is null and ${notBlockedSql("$1", "u.id")}`;
/** How many of my friends are also their friends. */
const MUTUALS = `(select count(*)::int from follows m1 join follows m2 on m2.follower_id = m1.followee_id and m2.followee_id = u.id
   where m1.follower_id = $1 and ${FOLLOWS("m1.followee_id", "$1")} and ${FOLLOWS("u.id", "m1.followee_id")})`;
const COLUMNS = `u.*, ${FOLLOWS("$1", "u.id")} as i_follow, ${FOLLOWS("u.id", "$1")} as follows_me, ${MUTUALS} as mutuals`;

const relationOf = (r: Record<string, unknown>): Relation => (r.i_follow && r.follows_me ? "friends" : r.i_follow ? "following" : r.follows_me ? "follows_you" : "none");
const toFound = (r: Record<string, any>): FoundPerson => {
  const p = toProfile(r);
  return { id: p.id, username: p.username, name: p.name, avatarUrl: p.avatarUrl, accountType: p.accountType, relation: relationOf(r), mutuals: r.mutuals ?? 0, ...(r.invite && { invite: r.invite }), ...(r.together && { together: r.together }) };
};

/** The words of a search, each made safe for LIKE. "@sam lee" finds "Samantha Lee". */
const wordsOf = (q: string) => q.trim().replace(/^@/, "").toLowerCase().split(/\s+/).filter(Boolean).slice(0, 5).map((w) => w.replace(/[\\%_]/g, (c) => "\\" + c));

async function search(q: string, viewerId: string, limit: number, extra: string) {
  const words = wordsOf(q.slice(0, 60));
  if (!words.length) return [];
  // A bio is only searched for creators and businesses: people should be found by name, not by what they wrote about themselves.
  const match = words.map((_, i) => `(u.username ilike $${i + 5} or u.name ilike $${i + 5} or (u.account_type <> 'person' and u.bio ilike $${i + 5}))`).join(" and ");
  return (await db()).query(
    `select x.*, (select count(*)::int from follows where followee_id = x.id and ${notDemoSql("follower_id")}) as followers from (
       select ${COLUMNS} from users u where ${OPEN} and ${FINDABLE} and ${extra} and ${match}
     ) x
     order by (x.username = $3) desc, (x.i_follow and x.follows_me) desc, x.follows_me desc, x.i_follow desc, x.mutuals desc,
              (x.username ilike $4 or x.name ilike $4) desc, followers desc, x.username
     limit $2`,
    [viewerId, limit, q.trim().replace(/^@/, "").toLowerCase(), `${words[0]}%`, ...words.map((w) => `%${w}%`)],
  );
}

/** Any account, for Explore and messages. Signed-out visitors only find public pages (creators, businesses, demo accounts). */
export async function searchAccounts(q: string, viewerId: string, limit = 20): Promise<(Profile & { followers: number; isFollowing: boolean })[]> {
  const rows = await search(q, viewerId, limit, "($1 <> 'guest' or u.is_demo or u.account_type in ('creator','business'))");
  return rows.map((r) => ({ ...toProfile(r), followers: r.followers, isFollowing: !!r.i_follow }));
}

/** Real people (not businesses or our demo accounts), for Find friends. */
export async function searchPeople(q: string, viewerId: string, limit = 30): Promise<FoundPerson[]> {
  return (await search(q, viewerId, limit, "u.id <> $1 and u.account_type <> 'business' and not u.is_demo")).map(toFound);
}

// Date invites stay quiet: a date, or its chat, never becomes a reason to suggest someone.
const notDate = (planId: string) => `not exists (select 1 from date_asks da where da.plan_id = ${planId})`;
/** Everyone who has joined a group chat I'm in, and everyone going to a plan I'm going to. */
const CHAT_MATES = `select b.user_id from group_chat_members a join group_chat_members b on b.chat_id = a.chat_id and b.status = 'active' join group_chats g on g.id = a.chat_id
  where a.user_id = $1 and a.status = 'active' and (g.plan_id is null or ${notDate("g.plan_id")})`;
const PLAN_MATES = `select b.user_id from plan_members a join plan_members b on b.plan_id = a.plan_id and b.status = 'in' where a.user_id = $1 and a.status = 'in' and ${notDate("a.plan_id")}`;

/** People to follow back, and people you probably know. */
export async function suggestPeople(viewerId: string): Promise<PeopleSuggestions> {
  const invitedMe = "(select to_jsonb(me)->>'invited_by' from users me where me.id = $1)";
  const rows = await (await db()).query(
    // Starts from the people near you, so it doesn't look at every member (this runs each time Home opens).
    `with chat_mates as (${CHAT_MATES}), plan_mates as (${PLAN_MATES}), near as (
       select follower_id as id from follows where followee_id = $1
       union select b.followee_id from follows a join follows b on b.follower_id = a.followee_id where a.follower_id = $1
       union select user_id from chat_mates union select user_id from plan_mates
       union select id from users i where i.invited_by = $1 union select ${invitedMe}
     )
     select * from (
       select ${COLUMNS},
              case when u.id = ${invitedMe} then 'invited_you' when to_jsonb(u)->>'invited_by' = $1 then 'you_invited' end as invite,
              case when u.id in (select user_id from chat_mates) then 'chat' when u.id in (select user_id from plan_mates) then 'plan' end as together
         from users u
        where u.id in (select id from near) and ${OPEN} and ${FINDABLE} and u.id <> $1 and u.account_type <> 'business' and not u.is_demo
          and coalesce(to_jsonb(u)->>'review_status', 'ok') <> 'limited' and not ${FOLLOWS("$1", "u.id")}
     ) x where x.follows_me or x.invite is not null or x.together is not null or x.mutuals > 0
     order by x.follows_me desc, (x.invite is not null) desc, (x.together is not null) desc, x.mutuals desc, x.created_at desc limit 60`,
    [viewerId],
  );
  const all = rows.map(toFound);
  return { followsYou: all.filter((p) => p.relation === "follows_you"), mayKnow: all.filter((p) => p.relation !== "follows_you").slice(0, 20) };
}

export async function isFindable(userId: string): Promise<boolean> {
  const [r] = await (await db()).query("select to_jsonb(u)->'profile_style'->>'unlisted' as off from users u where id = $1", [userId]);
  return r?.off !== "true";
}

/** Show or hide yourself in search and suggestions. Friends, and people you follow, still find you. */
export async function setFindable(userId: string, on: boolean) {
  await (await db()).query(
    `update users set profile_style = ${on ? "profile_style - 'unlisted'" : `profile_style || '{"unlisted": true}'::jsonb`} where id = $1`, [userId]);
  return { findable: on };
}
