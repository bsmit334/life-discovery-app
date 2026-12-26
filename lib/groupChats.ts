// Group chats: several members in one chat, or everyone in a plan. Built on the same messages table as
// one-to-one chats (lib/messages.ts), so unsending and reporting are shared.
// - Someone who follows you goes straight in when you add them. Anyone else gets a request showing the
//   group's name and who's in it, and sees no messages until they accept.
// - If two people in a group have blocked each other, neither sees the other's messages, name or replies.
//   Only the one who blocked is told the other is there. Adding someone in that spot always asks them first.
// - You see messages from when you were added, not before.
// - The person who started the group can remove people. If they leave, the longest-standing member can.
// - A plan's chat follows the plan: everyone in, maybe or invited is in it, and "can't make it" leaves it.
// - The worst abuse (lib/moderation.ts "block") is refused. Nothing is kept or shown to curators when that happens:
//   they still only ever see a message someone reported.
import { hiddenDemo, notDemoSql } from "./demo";
import { sitePhotoMap } from "./sitephoto";
import { db, newId, now, type Row, type Tx } from "./db";
import { AppError, missingTable } from "./errors";
import {
  allowsRequests, buildShare, clean, follows, guard, iso, NEW_REQUESTS_PER_DAY, notTooFast, findCard, previewOf, previewRow, toMessage, toPinned, unreadMessages, userByName, type Message, type Pinned,
} from "./messages";
import { extrasOn, finish, pinnedIn, plansIn, prepare, readyFiles, withExtras } from "./chatExtras";
import { sweepChatFiles } from "./chatFiles";
import type { Extra, Outgoing, PlanState } from "./chatKinds";
import { BLOCK_MESSAGE, checkText } from "./moderation";
import { afterResponse, sendPush } from "./push";
import { toProfile } from "./repo";
import type { Profile } from "./types";

export const MAX_MEMBERS = 50; // a plan's chat can go over, because it follows the plan
const NEW_GROUPS_PER_DAY = 20;
const TITLE_MAX = 60;

type Person = Pick<Profile, "id" | "username" | "name" | "avatarUrl">;
export interface GroupMember extends Person { isOwner: boolean; pending: boolean; blocked: boolean }
export interface GroupMessage extends Message { sender: Person; /** "Ann added Bo": something that happened, not a message. */ event?: string }
export interface GroupThread {
  id: string;
  name: string; // the group's name, or its people when it has none
  title: string; // "" when nobody has named it
  plan?: { id: string; title: string };
  members: GroupMember[]; // you included
  isRequest: boolean; // you've been asked to join
  addedBy?: Person;
  isOwner: boolean;
  muted: boolean;
  seenBy: string[]; // who has read your latest message
  messages: GroupMessage[];
  /** Photos, voice, polls and the rest are switched on (supabase/044). */
  extras: boolean;
  pinned: Pinned[];
  plans: Record<string, PlanState>;
}
export interface GroupRow {
  id: string;
  name: string;
  faces: Person[];
  count: number;
  isRequest: boolean;
  muted: boolean;
  preview: string;
  lastAt: string;
  unread: boolean;
}
type Event = { type: "created" | "added" | "removed"; userIds: string[] } | { type: "joined" } | { type: "left" } | { type: "renamed"; title: string };
export interface Failed { username: string; error: string }

const person = (r: Row): Person => {
  const p = toProfile(r);
  return { id: p.id, username: p.username, name: p.name || p.username, avatarUrl: p.avatarUrl };
};
const parse = <T,>(v: unknown): T | undefined => (v ? (typeof v === "string" ? JSON.parse(v) : v) as T : undefined);
const list = (names: string[]) => (names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);
const first = (p: Person) => p.name.split(/\s+/)[0];
const groupName = (title: string, others: Person[]) => {
  if (title) return title;
  if (!others.length) return "Group chat";
  return others.length > 3 ? `${others.slice(0, 2).map(first).join(", ")} and ${others.length - 2} more` : list(others.map(first));
};
/** SQL: neither of these two people has blocked the other. */
const notBlocked = (a: string, b: string) =>
  `${notDemoSql(b)} and not exists (select 1 from user_blocks bk where (bk.blocker_id = ${a} and bk.blocked_id = ${b}) or (bk.blocker_id = ${b} and bk.blocked_id = ${a}))`;

function cleanTitle(v: unknown): string {
  const t = typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, TITLE_MAX) : "";
  const c = checkText(t);
  // People see a group's name before they've agreed to join, so it's held to the same bar as a profile.
  if (c.action === "block" || (c.action === "hold" && ["slur", "insult", "sensitive", "spam"].includes(c.reason))) {
    throw new AppError(400, "Please pick a different group name. Some of those words aren't allowed.");
  }
  return t;
}

const addMessage = (tx: Tx, chatId: string, me: string, m: { body?: string; share?: unknown; event?: Event }, at: string, id = newId("msg")) =>
  tx.query("insert into messages (id, group_id, sender_id, body, share, event, created_at) values ($1,$2,$3,$4,$5,$6,$7)", [
    id, chatId, me, m.body ?? "", m.share ? JSON.stringify(m.share) : null, m.event ? JSON.stringify(m.event) : null, at,
  ]);

/** Bring plan chats in line with who's in the plan: one chat, or every plan chat that involves this person. */
async function syncPlanChats(tx: Tx, scope: { chatId: string } | { userId: string }) {
  const byChat = "chatId" in scope;
  const key = byChat ? scope.chatId : scope.userId;
  const t = now();
  await tx.query(
    `insert into group_chat_members (chat_id, user_id, status, visible_from, joined_at)
       select g.id, p.user_id, 'active', $2, $2 from group_chats g join plan_members p on p.plan_id = g.plan_id
        where p.status <> 'out' and ${byChat ? "g.id = $1" : "p.user_id = $1"}
          and not exists (select 1 from group_chat_members m where m.chat_id = g.id and m.user_id = p.user_id and m.status <> 'removed')
     on conflict (chat_id, user_id) do update set status = 'active', visible_from = excluded.visible_from, joined_at = excluded.joined_at, read_at = null
       where group_chat_members.status = 'removed'`,
    [key, t],
  );
  await tx.query(
    `update group_chat_members m set status = 'removed' from group_chats g
      where g.id = m.chat_id and g.plan_id is not null and m.status = 'active' and ${byChat ? "g.id = $1" : "m.user_id = $1"}
        and not exists (select 1 from plan_members p where p.plan_id = g.plan_id and p.user_id = m.user_id and p.status <> 'out')`,
    [key],
  );
}

/** The group and your place in it. Anyone who isn't in it, or asked to be, is told it doesn't exist. */
async function membership(tx: Tx, me: string, chatId: string, opts: { active?: boolean } = {}) {
  const [g] = await tx.query("select g.*, p.title as plan_title from group_chats g left join group_plans p on p.id = g.plan_id where g.id = $1", [chatId]);
  if (g?.plan_id) await syncPlanChats(tx, { chatId });
  const [m] = g ? await tx.query("select * from group_chat_members where chat_id = $1 and user_id = $2 and status in ('active','invited')", [chatId, me]) : [];
  if (!m) throw new AppError(404, "Chat not found.");
  if (opts.active !== false && m.status !== "active") throw new AppError(403, "Join the group first.");
  return { g, m };
}

/** Everyone in or asked to join, whoever runs the group first, then in the order they joined. */
async function membersOf(tx: Tx, chatId: string, me: string) {
  return tx.query(
    `select u.*, m.status as m_status, m.read_at as m_read, m.added_by as m_added_by,
            exists(select 1 from user_blocks b where b.blocker_id = $2 and b.blocked_id = u.id) as by_me,
            exists(select 1 from user_blocks b where b.blocker_id = u.id and b.blocked_id = $2) as by_them
       from group_chat_members m join users u on u.id = m.user_id join group_chats g on g.id = m.chat_id
      where m.chat_id = $1 and m.status in ('active','invited')
      order by m.status, (m.user_id is not distinct from g.created_by) desc, m.joined_at, m.user_id`,
    [chatId, me],
  );
}
const ownerId = (members: Row[]) => members.find((m) => m.m_status === "active")?.id as string | undefined;

/** Put people in a group. Returns who went straight in, who was asked, and who couldn't be added and why. */
async function addPeople(tx: Tx, me: string, chatId: string, usernames: string[], t: string) {
  const added: string[] = [];
  const invited: string[] = [];
  const failed: Failed[] = [];
  const [{ n }] = await tx.query("select count(*)::int as n from group_chat_members where chat_id = $1 and status in ('active','invited')", [chatId]);
  let room = MAX_MEMBERS - n;
  const [{ asked }] = await tx.query(
    `select (select count(*)::int from group_chat_members where added_by = $1 and status = 'invited' and joined_at > now() - interval '1 day')
          + (select count(*)::int from conversations where started_by = $1 and status = 'request' and created_at > now() - interval '1 day') as asked`,
    [me],
  );
  let requests = NEW_REQUESTS_PER_DAY - asked;
  for (const username of usernames) {
    const refuse = (error: string) => failed.push({ username, error });
    let u: Row;
    try {
      u = await userByName(tx, username);
    } catch {
      refuse(`@${username} wasn't found.`);
      continue;
    }
    if (u.id === me) continue;
    const [m] = await tx.query("select status from group_chat_members where chat_id = $1 and user_id = $2", [chatId, u.id]);
    if (m?.status === "active" || m?.status === "invited") continue;
    const cant = `@${u.username} can't be added to this group.`;
    const blocks = await tx.query("select blocker_id from user_blocks where (blocker_id = $1 and blocked_id = $2) or (blocker_id = $2 and blocked_id = $1)", [me, u.id]);
    if (blocks.some((b) => b.blocker_id === me)) { refuse(`You blocked @${u.username}. Unblock them to add them.`); continue; }
    if (blocks.length || hiddenDemo(u.id) || u.suspended_at || m?.status === "declined") { refuse(cant); continue; }
    if (room <= 0) { refuse(`A group can have up to ${MAX_MEMBERS} people.`); continue; }
    const [clash] = await tx.query(
      `select 1 from group_chat_members x where x.chat_id = $1 and x.status in ('active','invited') and x.user_id <> $2 and not (${notBlocked("x.user_id", "$2")}) limit 1`,
      [chatId, u.id],
    );
    const direct = !clash && m?.status !== "left" && (await follows(tx, u.id, me));
    if (!direct) {
      if (!(await allowsRequests(tx, u.id))) { refuse(cant); continue; }
      if (requests-- <= 0) { refuse("You've sent a lot of requests today. Try again tomorrow."); continue; }
    }
    await tx.query(
      `insert into group_chat_members (chat_id, user_id, status, added_by, visible_from, joined_at) values ($1,$2,$3,$4,$5,$5)
       on conflict (chat_id, user_id) do update set status = excluded.status, added_by = excluded.added_by, visible_from = excluded.visible_from,
         joined_at = excluded.joined_at, read_at = null, muted = false`,
      [chatId, u.id, direct ? "active" : "invited", me, t],
    );
    room--;
    (direct ? added : invited).push(u.id);
  }
  return { added, invited, failed };
}

const usernamesIn = (v: unknown) =>
  [...new Set((Array.isArray(v) ? v : []).filter((n): n is string => typeof n === "string").map((n) => n.toLowerCase().replace(/^@/, "")))].slice(0, MAX_MEMBERS);

export async function createGroup(me: string, input: { usernames?: unknown; title?: unknown }): Promise<{ chatId: string; failed: Failed[] }> {
  const names = usernamesIn(input.usernames);
  if (!names.length) throw new AppError(400, "Pick who to add.");
  const title = cleanTitle(input.title);
  return guard(async () => (await db()).transaction(async (tx) => {
    const [{ n }] = await tx.query("select count(*)::int as n from group_chats where created_by = $1 and created_at > now() - interval '1 day'", [me]);
    if (n >= NEW_GROUPS_PER_DAY) throw new AppError(429, "You've started a lot of groups today. Try again tomorrow.");
    const chatId = newId("grp");
    const t = now();
    await tx.query("insert into group_chats (id, title, created_by, last_message_at, created_at) values ($1,$2,$3,$4,$4)", [chatId, title, me, t]);
    await tx.query("insert into group_chat_members (chat_id, user_id, status, read_at, visible_from, joined_at) values ($1,$2,'active',$3,$3,$3)", [chatId, me, t]);
    const r = await addPeople(tx, me, chatId, names, t);
    if (!r.added.length && !r.invited.length) throw new AppError(400, r.failed[0]?.error ?? "Pick who to add.");
    await addMessage(tx, chatId, me, { event: { type: "created", userIds: r.added } }, t);
    return { chatId, failed: r.failed };
  }));
}

/**
 * The chat for a plan, made the first time someone opens it. For anyone in the plan who hasn't said they
 * can't make it. Opening it also brings back someone who had left the chat.
 */
export async function openPlanChat(userId: string, planId: string): Promise<{ chatId: string; url: string }> {
  return guard(async () => (await db()).transaction(async (tx) => {
    const [p] = await tx.query(
      "select g.id, g.title, g.owner_id from group_plans g join plan_members m on m.plan_id = g.id and m.user_id = $2 and m.status <> 'out' where g.id = $1",
      [planId, userId],
    );
    if (!p) throw new AppError(404, "Plan not found.");
    const t = now();
    const made = await tx.query(
      "insert into group_chats (id, title, created_by, plan_id, last_message_at, created_at) values ($1,$2,$3,$4,$5,$5) on conflict (plan_id) do nothing returning id",
      [newId("grp"), p.title, p.owner_id, planId, t],
    );
    const [g] = made.length ? made : await tx.query("select id from group_chats where plan_id = $1", [planId]);
    await syncPlanChats(tx, { chatId: g.id });
    if (made.length) await addMessage(tx, g.id, userId, { event: { type: "created", userIds: [] } }, now()); // after they were added, so everyone sees it
    const back = await tx.query(
      "update group_chat_members set status = 'active', visible_from = $3, joined_at = $3 where chat_id = $1 and user_id = $2 and status <> 'active' returning user_id",
      [g.id, userId, t],
    );
    if (back.length) await addMessage(tx, g.id, userId, { event: { type: "joined" } }, t);
    return { chatId: g.id, url: `/messages/g/${g.id}` };
  }));
}

export async function sendToGroup(me: string, chatId: string, input: Outgoing): Promise<GroupMessage> {
  const body = clean(input.text);
  const c = checkText(body);
  if (c.action === "block") throw new AppError(400, BLOCK_MESSAGE[c.reason]);
  const id = newId("msg");
  const files = await guard(() => readyFiles(me, input));
  if (input.share) await sitePhotoMap(); // read before the transaction, for the card's photo
  const sent = await guard(async () => (await db()).transaction(async (tx) => {
    await membership(tx, me, chatId);
    const share = await buildShare(tx, me, input.share);
    if (!body && !share && !files.length && !input.poll && !input.sticker) throw new AppError(400, "Write a message first.");
    await notTooFast(tx, me);
    const more = await prepare(tx, me, { groupId: chatId }, input, files, findCard(me));
    const t = now();
    await addMessage(tx, chatId, me, { body, share }, t, id);
    await finish(tx, me, id, more);
    await tx.query("update group_chats set last_message_at = $2 where id = $1", [chatId, t]);
    await tx.query("update group_chat_members set read_at = $3 where chat_id = $1 and user_id = $2", [chatId, me, t]);
    const [row] = await tx.query("select * from messages where id = $1", [id]);
    const [u] = await tx.query("select * from users where id = $1", [me]);
    return (await withExtras(tx, me, [row], [{ ...toMessage(row, me), sender: person(u) }], previewRow))[0];
  }));
  await afterResponse(() => alertPhones(id));
  return sent;
}

/**
 * Tell people's phones about a new message: who and which group, never what it says. Skipped for anyone who
 * muted the group, has it open, or has blocked or been blocked by the sender. Anyone already told in the last
 * 10 minutes who hasn't looked yet gets that alert and the number on their icon brought up to date, without a sound.
 */
async function alertPhones(messageId: string) {
  const d = await db();
  const unread = `e.group_id = x.group_id and e.event is null and e.deleted_at is null and e.sender_id <> m.user_id
              and e.created_at >= m.visible_from and (m.read_at is null or e.created_at > m.read_at) and ${notBlocked("m.user_id", "e.sender_id")}`;
  const rows = await d.query(
    `select m.user_id, x.group_id, g.title, u.name, u.username,
            (select count(*)::int from messages e where ${unread}) as unread,
            exists (select 1 from messages e where ${unread} and e.id <> x.id and e.created_at <= x.created_at and e.created_at > x.created_at - interval '10 minutes') as told
       from messages x join group_chats g on g.id = x.group_id join users u on u.id = x.sender_id
       join group_chat_members m on m.chat_id = x.group_id and m.status = 'active' and not m.muted and m.user_id <> x.sender_id
      where x.id = $1 and (m.read_at is null or m.read_at < x.created_at - interval '15 seconds') and ${notBlocked("m.user_id", "x.sender_id")}`,
    [messageId],
  );
  await Promise.all(rows.map((r) => sendPush(r.user_id, "messages", {
    title: `${r.unread > 1 ? `${r.unread} new messages` : `${r.name || r.username} sent a message`} in ${r.title || "your group chat"}`, silent: r.told, url: `/messages/g/${r.group_id}`, tag: `chat:${r.group_id}`,
  })));
}

/** SQL: the messages (m) someone can see in a group, given their membership row (me). */
const VISIBLE = `m.created_at >= me.visible_from and ${notBlocked("me.user_id", "m.sender_id")}`;

/** What happened, in words. Leaves out anyone you've blocked or who blocked you, and is undefined if nobody's left. */
function eventText(e: Event, sender: Person, me: string, names: Map<string, string>): string | undefined {
  const who = sender.id === me ? "You" : sender.name;
  if (e.type === "left") return `${who} left`;
  if (e.type === "joined") return `${who} joined`;
  if (e.type === "renamed") return e.title ? `${who} named the group ${e.title}` : `${who} removed the group's name`;
  const people = e.userIds.filter((id) => names.has(id)).map((id) => (id === me ? "you" : names.get(id)!));
  if (e.type === "created") return people.length ? `${who} started the chat with ${list(people)}` : `${who} started the chat`;
  return people.length ? `${who} ${e.type} ${list(people)}` : undefined;
}

async function eventNames(tx: Tx, me: string, events: (Event | undefined)[]) {
  const ids = [...new Set(events.flatMap((e) => (e && "userIds" in e ? e.userIds : [])))];
  if (!ids.length) return new Map<string, string>();
  const rows = await tx.query(`select id, name, username from users u where id = any($1::text[]) and ${notBlocked("$2", "u.id")}`, [ids, me]);
  return new Map(rows.map((r) => [r.id as string, (r.name || r.username) as string]));
}

/** One group chat. ?after gives only newer messages. Opening it marks it read. */
export async function getGroup(me: string, chatId: string, opts: { after?: string } = {}): Promise<GroupThread> {
  return guard(async () => {
    const d = await db();
    const { g, m: mine } = await membership(d, me, chatId, { active: false });
    const isRequest = mine.status === "invited";
    const rows = await membersOf(d, chatId, me);
    const owner = ownerId(rows);
    // Someone who blocked you isn't shown. Someone you blocked is, so you know they're there.
    const members: GroupMember[] = rows.filter((r) => !r.by_them || r.by_me)
      .map((r) => ({ ...person(r), isOwner: r.id === owner, pending: r.m_status === "invited", blocked: !!r.by_me }));
    let messages: GroupMessage[] = [];
    let seenBy: string[] = [];
    let pinned: Pinned[] = [];
    let plans: Record<string, PlanState> = {};
    const extras = await extrasOn();
    if (!isRequest) {
      // Look back a little: with several people writing at once, an older message can land after a newer one.
      const after = opts.after && !isNaN(Date.parse(opts.after)) ? new Date(Date.parse(opts.after) - 10_000).toISOString() : null;
      const msgs = await d.query(
        `select * from (select m.*, u.username as u_username, u.name as u_name, u.avatar_url as u_avatar from messages m
            join group_chat_members me on me.chat_id = m.group_id and me.user_id = $2 join users u on u.id = m.sender_id
           where m.group_id = $1 and ${VISIBLE} and ($3::timestamptz is null or m.created_at > $3${extras ? " or m.changed_at > $3" : ""})
           order by m.created_at desc, m.id desc limit 300) x order by created_at, id`,
        [chatId, me, after],
      );
      const names = await eventNames(d, me, msgs.map((r) => parse<Event>(r.event)));
      messages = msgs.flatMap((r) => {
        const sender = person({ id: r.sender_id, username: r.u_username, name: r.u_name, avatar_url: r.u_avatar });
        const e = parse<Event>(r.event);
        const event = e && eventText(e, sender, me, names);
        return e && !event ? [] : [{ ...toMessage(r, me), sender, event }];
      });
      messages = await withExtras(d, me, msgs, messages, previewRow);
      pinned = (await pinnedIn(d, { groupId: chatId }, mine.visible_from, me)).map(toPinned(me));
      plans = await plansIn(d, me, { groupId: chatId }, mine.visible_from);
      await d.query("update group_chat_members set read_at = $3 where chat_id = $1 and user_id = $2", [chatId, me, now()]);
      const [last] = await d.query("select created_at from messages where group_id = $1 and sender_id = $2 and event is null order by created_at desc limit 1", [chatId, me]);
      if (last) seenBy = rows.filter((r) => r.id !== me && r.m_status === "active" && !r.by_me && !r.by_them && r.m_read && new Date(r.m_read) >= new Date(last.created_at)).map((r) => first(person(r)));
    }
    const adder = isRequest ? members.find((x) => x.id === mine.added_by) : undefined;
    return {
      id: g.id, title: g.title, name: groupName(g.title, members.filter((x) => x.id !== me && !x.pending)),
      plan: g.plan_id ? { id: g.plan_id, title: g.plan_title } : undefined,
      members, isRequest, addedBy: adder && { id: adder.id, username: adder.username, name: adder.name, avatarUrl: adder.avatarUrl },
      isOwner: owner === me, muted: !!mine.muted, seenBy, messages, extras, pinned, plans,
    };
  });
}

/** Your group chats and requests to join one, newest first. Empty while the database update hasn't been run. */
export async function listGroups(me: string): Promise<GroupRow[]> {
  try {
    const d = await db();
    await syncPlanChats(d, { userId: me });
    const rows = await d.query(
      `select g.id, g.title, g.last_message_at, me.status, me.muted, me.read_at, me.joined_at,
              l.sender_id as l_sender, l.body as l_body, l.share as l_share, to_jsonb(l)->'extra' as l_extra, l.event as l_event, l.deleted_at as l_deleted, l.created_at as l_at, l.username as l_username, l.name as l_name,
              (select max(m.created_at) from messages m where m.group_id = g.id and m.event is null and m.sender_id <> me.user_id and ${VISIBLE}) as last_theirs
         from group_chat_members me join group_chats g on g.id = me.chat_id
         left join lateral (select m.*, u.username, u.name from messages m join users u on u.id = m.sender_id
            where m.group_id = g.id and ${VISIBLE} order by m.created_at desc, m.id desc limit 1) l on true
        where me.user_id = $1 and me.status in ('active','invited')
        order by g.last_message_at desc limit 200`,
      [me],
    );
    if (!rows.length) return [];
    const people = await d.query(
      `select m.chat_id, u.* from group_chat_members m join users u on u.id = m.user_id
        where m.chat_id = any($1::text[]) and m.status = 'active' and m.user_id <> $2 and ${notBlocked("$2", "m.user_id")} order by m.joined_at, m.user_id`,
      [rows.map((r) => r.id), me],
    );
    const names = await eventNames(d, me, rows.map((r) => parse<Event>(r.l_event)));
    return rows.map((r) => {
      const others = people.filter((p) => p.chat_id === r.id).map(person);
      const isRequest = r.status === "invited";
      let preview = isRequest ? "Asked you to join" : "";
      if (!isRequest && r.l_at) {
        const sender = person({ id: r.l_sender, username: r.l_username, name: r.l_name });
        const e = parse<Event>(r.l_event);
        preview = e ? eventText(e, sender, me, names) ?? "" : `${sender.id === me ? "You" : first(sender)}: ${previewOf({ deleted: !!r.l_deleted, body: r.l_body, share: parse(r.l_share), extra: parse<Extra>(r.l_extra) })}`;
      }
      return {
        id: r.id, name: groupName(r.title, others), faces: others.slice(0, 2), count: others.length + (isRequest ? 0 : 1), isRequest, muted: !!r.muted, preview,
        lastAt: iso(isRequest ? r.joined_at : r.l_at ?? r.last_message_at)!,
        // New to you, or someone wrote since you last looked. People joining or leaving doesn't count.
        unread: !r.read_at || (!!r.last_theirs && new Date(r.last_theirs) > new Date(r.read_at)),
      };
    });
  } catch (e) {
    if (missingTable(e)) return [];
    throw e;
  }
}

/** The number on the messages button: one-to-one chats, groups that aren't muted, and requests. */
export async function unreadEverywhere(me: string): Promise<number> {
  return (await unreadMessages(me)) + (await listGroups(me)).filter((g) => g.unread && !g.muted).length;
}

// ---------- managing a group ----------

/** Say yes or no to joining. After a no, that group can't ask you again. */
export async function answerGroup(me: string, chatId: string, join: boolean) {
  await guard(async () => (await db()).transaction(async (tx) => {
    const { m } = await membership(tx, me, chatId, { active: false });
    if (m.status !== "invited") return;
    await tx.query("update group_chat_members set status = $3 where chat_id = $1 and user_id = $2", [chatId, me, join ? "active" : "declined"]);
    if (join) await addMessage(tx, chatId, me, { event: { type: "joined" } }, now());
  }));
}

const notInPlan = (g: Row) => {
  if (g.plan_id) throw new AppError(400, "This chat follows the plan. Invite people from the plan itself.");
};

export async function addToGroup(me: string, chatId: string, usernames: unknown): Promise<{ added: number; invited: number; failed: Failed[] }> {
  return guard(async () => (await db()).transaction(async (tx) => {
    const { g } = await membership(tx, me, chatId);
    notInPlan(g);
    const t = now();
    const r = await addPeople(tx, me, chatId, usernamesIn(usernames), t);
    if (!r.added.length && !r.invited.length && r.failed.length) throw new AppError(400, r.failed[0].error);
    if (r.added.length) await addMessage(tx, chatId, me, { event: { type: "added", userIds: r.added } }, t);
    return { added: r.added.length, invited: r.invited.length, failed: r.failed };
  }));
}

/** Whoever runs the group can take someone out, or take back a request to join. */
export async function removeFromGroup(me: string, chatId: string, username: string) {
  await guard(async () => (await db()).transaction(async (tx) => {
    const { g } = await membership(tx, me, chatId);
    notInPlan(g);
    const members = await membersOf(tx, chatId, me);
    if (ownerId(members) !== me) throw new AppError(403, "Only the person who runs the group can remove people.");
    const them = members.find((m) => m.username === String(username || "").toLowerCase());
    if (!them || them.id === me) throw new AppError(404, "They're not in this group.");
    await tx.query("update group_chat_members set status = 'removed' where chat_id = $1 and user_id = $2", [chatId, them.id]);
    if (them.m_status === "active") await addMessage(tx, chatId, me, { event: { type: "removed", userIds: [them.id] } }, now());
  }));
}

export async function renameGroup(me: string, chatId: string, title: unknown) {
  const t = cleanTitle(title);
  await guard(async () => (await db()).transaction(async (tx) => {
    const { g } = await membership(tx, me, chatId);
    if (g.title === t) return;
    await tx.query("update group_chats set title = $2 where id = $1", [chatId, t]);
    await addMessage(tx, chatId, me, { event: { type: "renamed", title: t } }, now());
  }));
}

export async function muteGroup(me: string, chatId: string, muted: boolean) {
  await guard(async () => {
    const d = await db();
    await membership(d, me, chatId);
    await d.query("update group_chat_members set muted = $3 where chat_id = $1 and user_id = $2", [chatId, me, muted]);
  });
}

/** Leave a group. When the last person goes, the chat is deleted, unless curators still have a report to look at. */
export async function leaveGroup(me: string, chatId: string) {
  await guard(async () => (await db()).transaction(async (tx) => {
    await membership(tx, me, chatId);
    await tx.query("update group_chat_members set status = 'left' where chat_id = $1 and user_id = $2", [chatId, me]);
    await addMessage(tx, chatId, me, { event: { type: "left" } }, now());
    await tx.query(
      `delete from group_chats g where g.id = $1 and not exists (select 1 from group_chat_members m where m.chat_id = g.id and m.status = 'active')
         and not exists (select 1 from message_reports r join messages x on x.id = r.message_id where x.group_id = g.id and r.status = 'open')`,
      [chatId],
    );
  }));
  await sweepChatFiles();
}

/** Send an idea, post or plan to groups you're in, with an optional note. */
export async function shareToGroups(me: string, groupIds: unknown, share: unknown, note?: unknown) {
  const ids = [...new Set((Array.isArray(groupIds) ? groupIds : []).filter((n): n is string => typeof n === "string"))].slice(0, 15);
  let sent = 0;
  const failed: string[] = [];
  for (const id of ids) {
    try {
      await sendToGroup(me, id, { share, text: note });
      sent++;
    } catch (e) {
      if (!(e instanceof AppError) || e.status === 503) throw e;
      failed.push(e.message);
    }
  }
  return { sent, failed };
}

/** A chat you're in and the others who have joined it, for inviting them all to something. Leaves out anyone blocked either way. */
export async function groupPeople(me: string, chatId: string): Promise<{ name: string; people: { id: string; friend: boolean }[] }> {
  return guard(async () => {
    const d = await db();
    const { g } = await membership(d, me, chatId);
    const rows = await d.query(
      `select u.*, exists(select 1 from follows a join follows b on b.follower_id = a.followee_id and b.followee_id = a.follower_id where a.follower_id = $2 and a.followee_id = u.id) as friend
         from group_chat_members m join users u on u.id = m.user_id
        where m.chat_id = $1 and m.status = 'active' and m.user_id <> $2 and u.suspended_at is null and ${notBlocked("$2", "u.id")} order by m.joined_at, m.user_id`,
      [chatId, me],
    );
    return { name: groupName(g.title, rows.map(person)), people: rows.map((r) => ({ id: r.id, friend: !!r.friend })) };
  });
}

/** For "Download my data": the groups you're in and what you wrote in them. */
export async function exportGroups(me: string) {
  try {
    const d = await db();
    return {
      groupChats: await d.query("select g.title, m.status, m.muted, m.joined_at from group_chat_members m join group_chats g on g.id = m.chat_id where m.user_id = $1 order by m.joined_at", [me]),
      groupMessagesSent: await d.query(
        "select g.title as group_title, m.body, m.share, m.deleted_at, m.created_at from messages m join group_chats g on g.id = m.group_id where m.sender_id = $1 and m.event is null order by m.created_at", [me],
      ),
    };
  } catch (e) {
    if (missingTable(e)) return { groupChats: [], groupMessagesSent: [] };
    throw e;
  }
}
