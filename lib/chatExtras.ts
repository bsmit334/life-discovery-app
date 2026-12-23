// Everything a message can carry or gain besides its words: files, polls, stickers, replies, reactions, pins and
// edits. One-to-one and group chats share all of it. lib/messages.ts and lib/groupChats.ts do the sending and
// decide who's in a chat; this file never widens that.
// - Blocks hold here too: you never see a blocked person's reaction, vote or quoted words, and they never see yours.
// - Someone added to a group later can't read earlier messages through a reply.
// - None of this counts as a new message: a reaction or a vote doesn't alert anyone or mark a chat unread.
// Online these arrive with supabase/044_chat_extras.sql. Until then extrasOn() is false and chats work as before.
import { db, now, type Row, type Tx } from "./db";
import { attachFiles, checkFiles, dropFiles, openFile, sweepChatFiles, toFile } from "./chatFiles";
import {
  dayName, EDIT_MINUTES, isReaction, MAX_PINS, POLL_OPTIONS, reactionLabel, STICKERS, type Extra, type Extras, type Outgoing, type PlanState, type PollChoice, type PollInfo, type PollKind, type Quote, type Reaction, type StickerId,
} from "./chatKinds";
import { cityToday } from "./dates";
import { AppError, notSwitchedOn } from "./errors";
import { BLOCK_MESSAGE, checkText } from "./moderation";
import { notBlockedSql } from "./going";
import { toProfile } from "./repo";
import type { Profile } from "./types";

type Person = Pick<Profile, "id" | "username" | "name" | "avatarUrl">;
type Card = { title: string; url: string; image?: string } | null;
/** Looks up a listed place or event the sender can see (buildShare in lib/messages.ts). */
export type FindCard = (tx: Tx, ref: { kind: string; id: string }) => Promise<Card>;

const parse = <T,>(v: unknown): T | undefined => (v ? ((typeof v === "string" ? JSON.parse(v) : v) as T) : undefined);
const line = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");

const known = new WeakMap<object, Promise<boolean> | true>();
/** Has the database update been run? Asked once, then remembered as soon as the answer is yes. Inside a transaction, pass it. */
export async function extrasOn(tx?: Tx): Promise<boolean> {
  const d = await db();
  const had = known.get(d);
  if (had) return had;
  const ask = (tx ?? d).query("select count(*)::int as n from information_schema.columns where (table_name = 'messages' and column_name = 'changed_at') or (table_name = 'poll_votes' and column_name = 'option_id')").then(([{ n }]) => n >= 2);
  known.set(d, ask);
  const yes = await ask.catch(() => false);
  if (yes) known.set(d, true);
  else known.delete(d);
  return yes;
}
async function needExtras() {
  if (!(await extrasOn())) throw notSwitchedOn();
}

/** Group chats refuse the worst words. One-to-one messages aren't read by the word check. */
function checkWords(inGroup: boolean, ...texts: string[]) {
  if (!inGroup) return;
  const c = checkText(texts.join("\n"));
  if (c.action === "block") throw new AppError(400, BLOCK_MESSAGE[c.reason]);
}

// ---------- sending ----------

async function choice(tx: Tx, kind: PollKind, v: unknown, id: string, find: FindCard): Promise<PollChoice> {
  const o = (v && typeof v === "object" ? v : { text: v }) as { text?: unknown; date?: unknown; ref?: { kind?: unknown; id?: unknown } };
  if (kind === "day") {
    const date = String(o.date ?? "");
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date)) || date < cityToday()) throw new AppError(400, "Pick a day that hasn't passed.");
    return { id, text: dayName(date), date };
  }
  if (kind === "place" && o.ref && (o.ref.kind === "activity" || o.ref.kind === "cityEvent") && typeof o.ref.id === "string") {
    const c = await find(tx, { kind: o.ref.kind, id: o.ref.id });
    if (!c) throw new AppError(404, "That place isn't available.");
    return { id, text: c.title.slice(0, 100), ref: { kind: o.ref.kind, id: o.ref.id, url: c.url, image: c.image } };
  }
  const text = line(o.text, 100);
  if (!text) throw new AppError(400, "Write something for each choice.");
  return { id, text };
}
const same = (a: PollChoice, b: PollChoice) => (a.ref && b.ref ? a.ref.id === b.ref.id : a.text.toLowerCase() === b.text.toLowerCase());

async function makePoll(tx: Tx, input: unknown, find: FindCard): Promise<PollInfo> {
  const p = (input && typeof input === "object" ? input : {}) as { question?: unknown; kind?: unknown; multi?: unknown; options?: unknown };
  const kind: PollKind = p.kind === "day" || p.kind === "place" ? p.kind : "text";
  const question = line(p.question, 200) || (kind === "day" ? "Which day works?" : kind === "place" ? "Where should we go?" : "");
  if (!question) throw new AppError(400, "Write a question for the poll.");
  const options: PollChoice[] = [];
  for (const [i, o] of (Array.isArray(p.options) ? p.options : []).slice(0, POLL_OPTIONS).entries()) {
    const c = await choice(tx, kind, o, `o${i + 1}`, find);
    if (!options.some((x) => same(x, c))) options.push(c);
  }
  if (options.length < 2) throw new AppError(400, "A poll needs at least two different choices.");
  if (kind === "day") options.sort((a, b) => a.date!.localeCompare(b.date!));
  return { question, kind, multi: p.multi !== false, options };
}

export interface Prepared { extra: Extra | null; replyTo: string | null; files: string[] }
/** The checks that can wait on storage, done before the message's own transaction opens. */
export async function readyFiles(me: string, input: Outgoing): Promise<string[]> {
  if (input.files || input.poll || input.sticker || input.replyTo) await needExtras();
  return checkFiles(me, input.files);
}
/** Check a poll, a sticker and the message being answered. `chat` is the chat it's going to. */
export async function prepare(tx: Tx, me: string, chat: { conversationId?: string; groupId?: string }, input: Outgoing, files: string[], find: FindCard): Promise<Prepared> {
  const out: Prepared = { extra: null, replyTo: null, files };
  if (input.poll) {
    const poll = await makePoll(tx, input.poll, find);
    checkWords(!!chat.groupId, poll.question, ...poll.options.map((o) => o.text));
    out.extra = { poll };
  } else if (input.sticker) {
    if (!STICKERS.some((s) => s.id === input.sticker)) throw new AppError(400, "Pick one of the stickers.");
    out.extra = { sticker: input.sticker as StickerId };
  }
  if (typeof input.replyTo === "string" && input.replyTo) {
    const m = await seen(tx, me, input.replyTo);
    if ((m.conversation_id ?? m.group_id) !== (chat.conversationId ?? chat.groupId)) throw new AppError(404, "Message not found.");
    out.replyTo = m.id;
  }
  return out;
}
/** Once the message itself is in: its files, and what it carries. */
export async function finish(tx: Tx, me: string, messageId: string, p: Prepared) {
  const extra = p.files.length ? { ...p.extra, files: await attachFiles(tx, me, messageId, p.files) } : p.extra;
  if (extra || p.replyTo) await tx.query("update messages set extra = $2, reply_to = $3 where id = $1", [messageId, extra ? JSON.stringify(extra) : null, p.replyTo]);
}

// ---------- who may see and touch a message ----------

/** A message this person can see, or a 404. `act` also needs a chat they can still write in. */
async function seen(tx: Tx, me: string, id: string, act = false): Promise<Row> {
  const gone = new AppError(404, "Message not found.");
  const [m] = await tx.query("select * from messages where id = $1", [String(id)]);
  if (!m || m.deleted_at || m.event) throw gone;
  if (m.group_id) {
    const [ok] = await tx.query(
      `select 1 from group_chat_members g where g.chat_id = $1 and g.user_id = $2 and g.status = 'active' and g.visible_from <= $3 and ${notBlockedSql("$2", "$4::text")}`,
      [m.group_id, me, m.created_at, m.sender_id],
    );
    if (!ok) throw gone;
    return m;
  }
  const [c] = await tx.query("select * from conversations where id = $1 and (user_a = $2 or user_b = $2)", [m.conversation_id, me]);
  if (!c) throw gone;
  const other = c.user_a === me ? c.user_b : c.user_a;
  const blocks = await tx.query("select blocker_id from user_blocks where (blocker_id = $1 and blocked_id = $2) or (blocker_id = $2 and blocked_id = $1)", [me, other]);
  if (blocks.some((b) => b.blocker_id === other)) throw gone;
  if (act && blocks.length) throw new AppError(403, "You blocked this account. Unblock them first.");
  if (act && c.status !== "active" && m.sender_id !== me) throw new AppError(403, "Accept the request first.");
  return m;
}
const change = async <T,>(me: string, id: string, fn: (tx: Tx, m: Row) => Promise<T>): Promise<T> => {
  await needExtras();
  return (await db()).transaction(async (tx) => {
    const m = await seen(tx, me, id, true);
    await tx.query("select 1 from messages where id = $1 for update", [m.id]);
    const [fresh] = await tx.query("select * from messages where id = $1", [m.id]);
    if (fresh.deleted_at) throw new AppError(404, "Message not found.");
    const out = await fn(tx, fresh);
    await tx.query("update messages set changed_at = $2 where id = $1", [m.id, now()]);
    return out;
  });
};

/** A file in a chat, for someone who can see the message it's on, or the curator looking at a report about it. */
export async function readChatFile(me: string, id: string, small: boolean) {
  await needExtras();
  const gone = new AppError(404, "That isn't here any more.");
  const d = await db();
  const [f] = await d.query("select * from chat_files where id = $1 and not gone", [String(id)]);
  if (!f?.message_id) throw gone;
  try {
    await seen(d, me, f.message_id);
  } catch (e) {
    const [r] = await d.query("select 1 from message_reports r join users u on u.id = $2 and u.role = 'admin' where r.message_id = $1 and r.status = 'open'", [f.message_id, me]);
    if (!r) throw e instanceof AppError ? gone : e;
  }
  return openFile(f, small);
}

// ---------- reactions, votes, pins, edits ----------

/** One reaction each. Sending the same one again, or nothing, takes it off. */
export async function react(me: string, id: string, kind: unknown) {
  if (kind !== null && !isReaction(kind)) throw new AppError(400, "Pick one reaction.");
  await change(me, id, async (tx, m) => {
    const [had] = await tx.query("delete from message_reactions where message_id = $1 and user_id = $2 returning kind", [m.id, me]);
    if (kind !== null && had?.kind !== kind) await tx.query("insert into message_reactions (message_id, user_id, kind, created_at) values ($1,$2,$3,$4)", [m.id, me, kind, now()]);
  });
}

const pollOf = (m: Row): PollInfo => {
  const p = parse<Extra>(m.extra)?.poll;
  if (!p) throw new AppError(404, "That poll isn't there any more.");
  return p;
};
const savePoll = (tx: Tx, id: string, poll: PollInfo) => tx.query("update messages set extra = $2 where id = $1", [id, JSON.stringify({ poll })]);
const openPoll = (p: PollInfo) => { if (p.closed || p.planId) throw new AppError(400, "This poll has ended."); };

export async function votePoll(me: string, id: string, optionId: unknown, on: boolean) {
  await change(me, id, async (tx, m) => {
    const p = pollOf(m);
    openPoll(p);
    const o = p.options.find((x) => x.id === optionId);
    if (!o) throw new AppError(404, "That choice isn't on the poll.");
    if (!p.multi || !on) await tx.query(`delete from poll_votes where message_id = $1 and user_id = $2 ${p.multi ? "and option_id = $3" : "and $3::text is not null"}`, [m.id, me, o.id]);
    if (on) await tx.query("insert into poll_votes (message_id, option_id, user_id, created_at) values ($1,$2,$3,$4) on conflict do nothing", [m.id, o.id, me, now()]);
  });
}

/** Anyone in the chat can add a choice. It starts with their vote. */
export async function addPollOption(me: string, id: string, option: unknown, find: FindCard) {
  await change(me, id, async (tx, m) => {
    const p = pollOf(m);
    openPoll(p);
    const c = await choice(tx, p.kind, option, `o${Math.max(0, ...p.options.map((o) => Number(o.id.slice(1)) || 0)) + 1}`, find);
    checkWords(!!m.group_id, c.text);
    const had = p.options.find((o) => same(o, c));
    if (!had) {
      if (p.options.length >= POLL_OPTIONS) throw new AppError(400, `A poll can have up to ${POLL_OPTIONS} choices.`);
      const options = [...p.options, c];
      if (p.kind === "day") options.sort((a, b) => a.date!.localeCompare(b.date!));
      await savePoll(tx, m.id, { ...p, options });
    }
    if (!p.multi) await tx.query("delete from poll_votes where message_id = $1 and user_id = $2", [m.id, me]);
    await tx.query("insert into poll_votes (message_id, option_id, user_id, created_at) values ($1,$2,$3,$4) on conflict do nothing", [m.id, (had ?? c).id, me, now()]);
  });
}

export async function endPoll(me: string, id: string) {
  await change(me, id, async (tx, m) => {
    if (m.sender_id !== me) throw new AppError(403, "Only the person who made the poll can end it.");
    await savePoll(tx, m.id, { ...pollOf(m), closed: true });
  });
}

/** The group turned a poll into a plan: the poll ends and points at it. */
export async function pollPlanned(me: string, id: string, planId: unknown) {
  await change(me, id, async (tx, m) => {
    const p = pollOf(m);
    openPoll(p);
    const [mine] = await tx.query("select 1 from group_plans where id = $1 and owner_id = $2", [String(planId ?? ""), me]);
    if (!mine) throw new AppError(404, "Plan not found.");
    await savePoll(tx, m.id, { ...p, planId: String(planId) });
  });
}

export async function pinMessage(me: string, id: string, on: boolean) {
  await change(me, id, async (tx, m) => {
    if (on && !m.pinned_at) {
      // Hold the chat, so two pins at once can't both squeeze in.
      await tx.query(m.group_id ? "select 1 from group_chats where id = $1 for update" : "select 1 from conversations where id = $1 for update", [m.group_id ?? m.conversation_id]);
      const [{ n }] = await tx.query("select count(*)::int as n from messages where (group_id = $1 or conversation_id = $1) and pinned_at is not null and deleted_at is null", [m.group_id ?? m.conversation_id]);
      if (n >= MAX_PINS) throw new AppError(400, `A chat can have ${MAX_PINS} pinned messages. Unpin one first.`);
    }
    await tx.query("update messages set pinned_at = $2 where id = $1", [m.id, on ? now() : null]);
  });
}

export async function editMessage(me: string, id: string, body: string) {
  await change(me, id, async (tx, m) => {
    if (m.sender_id !== me) throw new AppError(404, "Message not found.");
    if (!m.body) throw new AppError(400, "Only the words of a message can be changed.");
    if (Date.now() - new Date(m.created_at).getTime() > EDIT_MINUTES * 60_000) throw new AppError(400, `Messages can be changed for ${EDIT_MINUTES} minutes after sending. You can still unsend it.`);
    if (!body) throw new AppError(400, "Write something, or unsend the message instead.");
    checkWords(!!m.group_id, body);
    if (body !== m.body) await tx.query("update messages set body = $2, edited_at = $3 where id = $1", [m.id, body, now()]);
  });
}

/** After a message is unsent or taken down: everything on it goes too, except files a curator still has to look at. */
export async function clearExtras(tx: Tx, messageId: string) {
  if (!(await extrasOn(tx))) return;
  await tx.query("update messages set extra = null, reply_to = null, pinned_at = null, edited_at = null, changed_at = $2 where id = $1", [messageId, now()]);
  await tx.query("delete from message_reactions where message_id = $1", [messageId]);
  await tx.query("delete from poll_votes where message_id = $1", [messageId]);
  const [held] = await tx.query("select 1 from message_reports where message_id = $1 and status = 'open' limit 1", [messageId]);
  if (!held) await dropFiles(tx, messageId);
}
/** A report was dealt with. If the message is already gone, its files go now. */
export async function releaseFiles(tx: Tx, messageId: string) {
  if (!(await extrasOn())) return;
  const [m] = await tx.query("select deleted_at from messages where id = $1 and not exists (select 1 from message_reports r where r.message_id = messages.id and r.status = 'open')", [messageId]);
  if (m?.deleted_at) await dropFiles(tx, messageId);
  await sweepChatFiles();
}

// ---------- reading ----------

const person = (r: Row): Person => {
  const p = toProfile(r);
  return { id: p.id, username: p.username, name: p.name || p.username, avatarUrl: p.avatarUrl };
};

/** Fill in what each message carries, as this person may see it. `preview` puts a quoted message in one line. */
export async function withExtras<M extends { id: string } & Extras>(tx: Tx, me: string, rows: Row[], messages: M[], preview: (r: Row) => string): Promise<M[]> {
  if (!messages.length || !(await extrasOn(tx))) return messages;
  const byId = new Map(rows.map((r) => [r.id as string, r]));
  const live = rows.filter((r) => !r.deleted_at && !r.event);
  const ids = live.map((r) => r.id as string);
  const polls = live.filter((r) => parse<Extra>(r.extra)?.poll).map((r) => r.id as string);
  const withFiles = live.filter((r) => parse<Extra>(r.extra)?.files).map((r) => r.id as string);
  const quoted = [...new Set(live.map((r) => r.reply_to as string).filter(Boolean))];
  const none: Promise<Row[]> = Promise.resolve([]);
  const [reactions, votes, files, quotes] = await Promise.all([
    ids.length ? tx.query(`select r.message_id, r.kind, r.user_id, u.name, u.username from message_reactions r join users u on u.id = r.user_id where r.message_id = any($1::text[]) and ${notBlockedSql("$2", "u.id")} order by r.created_at`, [ids, me]) : none,
    polls.length ? tx.query(`select v.message_id, v.option_id, u.* from poll_votes v join users u on u.id = v.user_id where v.message_id = any($1::text[]) and ${notBlockedSql("$2", "u.id")} order by v.created_at`, [polls, me]) : none,
    withFiles.length ? tx.query("select * from chat_files where message_id = any($1::text[]) order by position", [withFiles]) : none,
    quoted.length ? tx.query(
      `select m.*, u.name as u_name, u.username as u_username, (m.group_id is null or (${notBlockedSql("$2", "m.sender_id")} and exists (select 1 from group_chat_members g where g.chat_id = m.group_id and g.user_id = $2 and g.visible_from <= m.created_at))) as ok
         from messages m join users u on u.id = m.sender_id where m.id = any($1::text[])`, [quoted, me]) : none,
  ]);
  const quote = (id: string): Quote => {
    const q = quotes.find((x) => x.id === id);
    if (!q?.ok) return { id, hidden: true };
    return { id, mine: q.sender_id === me, name: q.u_name || q.u_username, preview: preview(q) };
  };
  return messages.map((m) => {
    const r = byId.get(m.id);
    if (!r || r.deleted_at || r.event) return m;
    const extra = parse<Extra>(r.extra);
    const kinds = new Map<string, Reaction>();
    for (const x of reactions.filter((y) => y.message_id === m.id)) {
      const k: Reaction = kinds.get(x.kind) ?? { kind: x.kind, people: [], mine: false };
      k.people.push(x.user_id === me ? "You" : x.name || x.username);
      k.mine ||= x.user_id === me;
      kinds.set(x.kind, k);
    }
    const mine = votes.filter((v) => v.message_id === m.id);
    return {
      ...m,
      files: extra?.files ? files.filter((f) => f.message_id === m.id).map(toFile) : undefined,
      sticker: extra?.sticker,
      poll: extra?.poll && {
        ...extra.poll, people: new Set(mine.map((v) => v.id)).size,
        options: extra.poll.options.map((o) => {
          const vs = mine.filter((v) => v.option_id === o.id);
          return { ...o, votes: vs.length, mine: vs.some((v) => v.id === me), voters: vs.map(person) };
        }),
      },
      replyTo: r.reply_to ? quote(r.reply_to) : undefined,
      reactions: kinds.size ? [...kinds.values()] : undefined,
      edited: !!r.edited_at || undefined, pinned: !!r.pinned_at || undefined,
    };
  });
}

/** Pinned messages a person can see, newest pin first. `where` limits it to one chat ($1). */
export async function pinnedIn(tx: Tx, chat: { conversationId?: string; groupId?: string }, since: string | Date | null, me: string): Promise<Row[]> {
  if (!(await extrasOn(tx))) return [];
  return tx.query(
    `select m.*, u.name as u_name, u.username as u_username from messages m join users u on u.id = m.sender_id
      where ${chat.groupId ? "m.group_id" : "m.conversation_id"} = $1 and m.pinned_at is not null and m.deleted_at is null and ($2::timestamptz is null or m.created_at >= $2) and ${chat.groupId ? notBlockedSql("$3", "m.sender_id") : "$3::text is not null"}
      order by m.pinned_at desc limit ${MAX_PINS}`,
    [chat.groupId ?? chat.conversationId, since, me],
  );
}

/** Where the plans shared in a chat stand now. Only for plans this person is on, or whose card still opens. */
export async function plansIn(tx: Tx, me: string, chat: { conversationId?: string; groupId?: string }, since: string | Date | null): Promise<Record<string, PlanState>> {
  const cards = await tx.query(
    `select share->>'id' as id, share->>'url' as url from messages where ${chat.groupId ? "group_id" : "conversation_id"} = $1 and share->>'kind' = 'plan' and deleted_at is null and ($2::timestamptz is null or created_at >= $2) order by created_at desc limit 20`,
    [chat.groupId ?? chat.conversationId, since],
  );
  if (!cards.length) return {};
  const rows = await tx.query(
    `select p.id, p.title, p.plan_date, p.time_text, p.invite_code, p.owner_id, (select status from plan_members m where m.plan_id = p.id and m.user_id = $2) as mine,
            (select count(*)::int from plan_members m where m.plan_id = p.id and m.status = 'in') as going, (select count(*)::int from plan_members m where m.plan_id = p.id and m.status = 'maybe') as maybe
       from group_plans p where p.id = any($1::text[])`,
    [[...new Set(cards.map((c) => c.id))], me],
  );
  const out: Record<string, PlanState> = {};
  for (const p of rows) {
    // A date is answered on its own page, so its card stays a plain link.
    if (cards.some((c) => c.id === p.id && String(c.url).startsWith("/s/"))) continue;
    if (!p.mine && !cards.some((c) => c.id === p.id && String(c.url).endsWith(`code=${p.invite_code}`))) continue;
    const date = p.plan_date ? new Date(p.plan_date).toISOString().slice(0, 10) : "";
    out[p.id] = { id: p.id, title: p.title, when: [date && dayName(date), p.time_text].filter(Boolean).join(", "), myStatus: p.mine ?? undefined, isOwner: p.owner_id === me, in: p.going, maybe: p.maybe };
  }
  return out;
}

/** For "Download my data". */
export async function exportExtras(me: string) {
  if (!(await extrasOn())) return { chatFiles: [], chatReactions: [], pollVotes: [] };
  const d = await db();
  return {
    chatFiles: (await d.query("select id, kind, gone, created_at from chat_files where user_id = $1 and message_id is not null order by created_at", [me])).map((f) => ({ url: f.gone ? null : `/api/messages/files/${f.id}`, kind: f.kind, at: f.created_at })),
    chatReactions: (await d.query("select kind, created_at from message_reactions where user_id = $1 order by created_at", [me])).map((r) => ({ reaction: reactionLabel(r.kind), at: r.created_at })),
    pollVotes: (await d.query("select m.extra, v.option_id, v.created_at from poll_votes v join messages m on m.id = v.message_id where v.user_id = $1 order by v.created_at", [me])).map((v) => {
      const p = parse<Extra>(v.extra)?.poll;
      return { question: p?.question, choice: p?.options.find((o) => o.id === v.option_id)?.text, at: v.created_at };
    }),
  };
}
