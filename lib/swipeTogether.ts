// Swiping with friends: one stack, everyone answers on their own, and only what two or more people said yes
// to is ever shown.
// - The link in the message is the way in. Friends without an account join with a first name.
// - Nobody is told who skipped a card, or that anyone did. Matches carry a count; a name only when it's just two people.
// - While someone is still swiping they only see matches they said yes to, so the others don't sway them.
// - Two people who blocked each other never see each other here, and their answers don't count for one another.
import crypto from "node:crypto";
import { cityToday } from "./dates";
import { db, newId, now, type Row, type Tx } from "./db";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { createPlan } from "./friends";
import { notBlockedSql } from "./going";
import { createShareLink } from "./growth";
import { notify } from "./notifications";
import { cleanGuestName } from "./planGuests";
import { off, saveCard, undoSave, type Saved } from "./swipe";
import { cardsByKey } from "./swipeDeck";
import { STACK_SIZE, matchWords, type StackMatch, type StackRow, type StackView, type SwipeCard } from "./swipeKinds";

const OPEN_DAYS = 7;
const MAX_PEOPLE = 50;
const STACKS_A_DAY = 20;

/** Who's asking: a member, or a friend with only a first name (the random key in their device's cookie). */
export interface Who { userId?: string; guestKey?: string }

const parse = <T,>(v: unknown): T => (typeof v === "string" ? JSON.parse(v) : v) as T;
const hashKey = (stackId: string, key: string) => crypto.createHmac("sha256", key).update(`swipe-guest|${stackId}`).digest("hex");
const validKey = (key?: string): key is string => !!key && /^[A-Za-z0-9_-]{32}$/.test(key);
const sameCode = (a: string | undefined, b: string) => !!a && a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));
const first = (name: string) => name.trim().split(/\s+/)[0] || "Someone";

async function guard<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (missingTable(e)) throw notSwitchedOn();
    throw e;
  }
}

export const swipeTogetherOn = () => off(async () => { await (await db()).query("select 1 from swipe_people limit 1"); return true; }, false);

async function myRow(tx: Tx, stackId: string, who: Who): Promise<Row | undefined> {
  if (who.userId) return (await tx.query("select * from swipe_people where stack_id = $1 and user_id = $2", [stackId, who.userId]))[0];
  if (validKey(who.guestKey)) return (await tx.query("select * from swipe_people where stack_id = $1 and guest_key = $2", [stackId, hashKey(stackId, who.guestKey)]))[0];
  return undefined;
}

/** Everyone in a stack this person may see: not anyone they blocked, or who blocked them. */
async function peopleIn(tx: Tx, stackId: string, viewerId?: string): Promise<Row[]> {
  return tx.query(
    `select p.*, u.name, u.username, u.avatar_url from swipe_people p left join users u on u.id = p.user_id
      where p.stack_id = $1 and (p.user_id is null or $2::text is null or p.user_id = $2 or ${notBlockedSql("$2", "p.user_id")}) order by p.created_at, p.id`,
    [stackId, viewerId ?? null],
  );
}

/** Start a stack from cards someone already has in front of them. Their answers so far come along. */
export async function createStack(userId: string, input: { cards?: unknown }): Promise<{ id: string; code: string; url: string }> {
  const keys = [...new Set((Array.isArray(input.cards) ? input.cards : []).filter((k): k is string => typeof k === "string" && k.length < 140))].slice(0, STACK_SIZE);
  const cards = [...(await cardsByKey(keys)).keys()];
  if (cards.length < 3) throw new AppError(400, "There aren't enough cards for a stack right now. Try another mix.");
  return guard(async () => (await db()).transaction(async (tx) => {
    const [{ n }] = await tx.query("select count(*)::int as n from swipe_stacks where owner_id = $1 and created_at > now() - interval '1 day'", [userId]);
    if (n >= STACKS_A_DAY) throw new AppError(429, "You've started a lot of stacks today. Try again tomorrow.");
    const [u] = await tx.query("select name, username from users where id = $1", [userId]);
    const id = newId("swp"), code = crypto.randomBytes(9).toString("base64url"), t = now();
    await tx.query("insert into swipe_stacks (id, owner_id, title, code, cards, created_at, ends_at) values ($1,$2,$3,$4,$5,$6,$7)", [
      id, userId, `Swipe with ${first(u?.name || u?.username || "")}`, code, JSON.stringify(cards), t, new Date(Date.now() + OPEN_DAYS * 864e5).toISOString(),
    ]);
    const person = newId("swq");
    await tx.query("insert into swipe_people (id, stack_id, user_id, created_at) values ($1,$2,$3,$4)", [person, id, userId, t]);
    await tx.query(
      "insert into swipe_answers (person_id, stack_id, card, yes, created_at) select $1, $2, card, yes, $5 from swipe_seen where user_id = $3 and card = any($4::text[]) and created_at > now() - interval '2 days'",
      [person, id, userId, cards, t],
    );
    await markDone(tx, person, cards.length);
    return { id, code, url: `/swipe/${id}?code=${code}` };
  }));
}

/** Marks someone finished once every card has an answer. Returns true the moment that happens. */
async function markDone(tx: Tx, personId: string, total: number): Promise<boolean> {
  const rows = await tx.query(
    "update swipe_people set done_at = $3 where id = $1 and done_at is null and (select count(*) from swipe_answers where person_id = $1) >= $2 returning id",
    [personId, total, now()],
  );
  return rows.length > 0;
}

export async function joinStack(who: Who, stackId: string, input: { code?: string; name?: unknown }): Promise<void> {
  const name = who.userId ? "" : cleanGuestName(input.name);
  if (!who.userId && !validKey(who.guestKey)) throw new AppError(400, "Reload the page and try again.");
  await guard(async () => (await db()).transaction(async (tx) => {
    const [s] = await tx.query("select * from swipe_stacks where id = $1 for update", [stackId]);
    if (!s || !sameCode(input.code, s.code)) throw new AppError(404, "This stack isn't available. Ask your friend for the link again.");
    if (await myRow(tx, stackId, who)) return;
    if (new Date(s.ends_at) <= new Date()) throw new AppError(400, "This stack has closed. Start a new one together.");
    if (who.userId && !(await tx.query(`select 1 where ${notBlockedSql("$1", "$2")}`, [who.userId, s.owner_id])).length) throw new AppError(404, "This stack isn't available. Ask your friend for the link again.");
    const [{ n }] = await tx.query("select count(*)::int as n from swipe_people where stack_id = $1", [stackId]);
    if (n >= MAX_PEOPLE) throw new AppError(400, `A stack can have up to ${MAX_PEOPLE} people.`);
    await tx.query("insert into swipe_people (id, stack_id, user_id, guest_key, guest_name, created_at) values ($1,$2,$3,$4,$5,$6)", [
      newId("swq"), stackId, who.userId ?? null, who.userId ? null : hashKey(stackId, who.guestKey!), name, now(),
    ]);
  }));
}

/** Yes counts per card among the people this viewer can see, theirs included. */
async function yeses(tx: Tx, stackId: string, people: Row[]): Promise<Map<string, string[]>> {
  const rows = await tx.query("select card, person_id from swipe_answers where stack_id = $1 and yes and person_id = any($2::text[])", [stackId, people.map((p) => p.id)]);
  const by = new Map<string, string[]>();
  for (const r of rows) by.set(r.card, [...(by.get(r.card) ?? []), r.person_id]);
  return by;
}

const nameOf = (p: Row) => (p.user_id ? first(p.name || p.username || "") : p.guest_name);

async function matchesFor(tx: Tx, s: Row, me: Row, people: Row[], cards: Map<string, SwipeCard>): Promise<StackMatch[]> {
  const by = await yeses(tx, s.id, people);
  const plans = parse<Record<string, string>>(s.plans);
  const links = me.user_id ? new Map<string, string>() : new Map(
    (await tx.query("select target_id, token from share_links where kind = 'plan' and active and target_id = any($1::text[])", [Object.values(plans)]).catch(() => [])).map((r) => [r.target_id as string, r.token as string]),
  );
  const out: StackMatch[] = [];
  for (const [key, who] of by) {
    const card = cards.get(key);
    const mine = who.includes(me.id);
    if (!card || who.length < 2 || (!mine && !me.done_at)) continue;
    const planId = plans[key] === "making" ? undefined : plans[key];
    const token = planId ? links.get(planId) : undefined;
    out.push({
      card, yes: who.length,
      // Only named when it's just the two of you: then a match already says who.
      names: people.length === 2 && mine ? people.filter((p) => p.id !== me.id).map(nameOf) : undefined,
      planUrl: !planId ? undefined : me.user_id ? `/plan/${planId}` : token ? `/s/${token}` : undefined,
    });
  }
  const order = [...cards.keys()];
  return out.sort((a, b) => b.yes - a.yes || order.indexOf(a.card.key) - order.indexOf(b.card.key));
}

/** The stack as this person sees it. Without the link's code or a place in it, it doesn't exist. */
export async function stackView(who: Who, stackId: string, code?: string): Promise<StackView | null> {
  return off(async () => {
    const d = await db();
    const [s] = await d.query("select s.*, u.name as o_name, u.username as o_username, u.avatar_url as o_avatar from swipe_stacks s join users u on u.id = s.owner_id where s.id = $1", [stackId]);
    if (!s) return null;
    const me = await myRow(d, stackId, who);
    if (!me && !sameCode(code, s.code)) return null;
    if (!me && who.userId && !(await d.query(`select 1 where ${notBlockedSql("$1", "$2")}`, [who.userId, s.owner_id])).length) return null;
    const keys = parse<string[]>(s.cards);
    const cards = await cardsByKey(keys);
    const base = {
      id: s.id, title: s.title, owner: { name: first(s.o_name || s.o_username || ""), username: s.o_username ?? undefined, avatarUrl: s.o_avatar ?? undefined },
      mine: s.owner_id === who.userId, guest: !who.userId, total: cards.size, covers: [...cards.values()].slice(0, 3).map((c) => c.photo), ended: new Date(s.ends_at) <= new Date(),
    };
    if (!me) return { ...base, joined: false, left: [], done: false, people: [], matches: [] };
    const people = await peopleIn(d, stackId, who.userId);
    const answered = new Set((await d.query("select card from swipe_answers where person_id = $1", [me.id])).map((r) => r.card));
    const today = cityToday();
    // An event that has been and gone isn't worth a swipe.
    const left = [...cards.values()].filter((c) => !answered.has(c.key) && !(c.startsOn && (c.endsOn ?? c.startsOn) < today));
    return {
      ...base, joined: true, code: s.code, left, done: !!me.done_at || !left.length,
      people: people.map((p) => ({ id: p.id, name: nameOf(p), username: p.username ?? undefined, avatarUrl: p.avatar_url ?? undefined, me: p.id === me.id, done: !!p.done_at })),
      matches: await matchesFor(d, s, left.length ? me : { ...me, done_at: me.done_at ?? now() }, people, cards),
    };
  }, null);
}

async function openStack(tx: Tx, who: Who, stackId: string, key: unknown) {
  const [s] = await tx.query("select * from swipe_stacks where id = $1", [stackId]);
  const me = s && (await myRow(tx, stackId, who));
  if (!s || !me) throw new AppError(404, "This stack isn't available.");
  const card = parse<string[]>(s.cards).includes(String(key)) ? (await cardsByKey([String(key)])).get(String(key)) : undefined;
  if (!card) throw new AppError(404, "That one isn't available any more.");
  return { s, me, card };
}

/** One swipe. A yes also saves it to a member's own Life Board. Says so when it makes a match. */
export async function answerStack(who: Who, stackId: string, input: { card?: unknown; yes?: unknown }): Promise<Partial<Saved> & { match?: StackMatch }> {
  return guard(async () => {
    const d = await db();
    const { s, me, card } = await openStack(d, who, stackId, input.card);
    if (new Date(s.ends_at) <= new Date()) throw new AppError(400, "This stack has closed.");
    const yes = input.yes === true;
    await d.query("insert into swipe_answers (person_id, stack_id, card, yes, created_at) values ($1,$2,$3,$4,$5) on conflict (person_id, card) do update set yes = excluded.yes", [me.id, stackId, card.key, yes, now()]);
    const live = [...(await cardsByKey(parse<string[]>(s.cards))).values()].filter((c) => !(c.startsOn && (c.endsOn ?? c.startsOn) < cityToday()));
    const [{ n }] = await d.query("select count(*)::int as n from swipe_answers where person_id = $1 and card = any($2::text[])", [me.id, live.map((c) => c.key)]);
    const finished = n >= live.length && (await markDone(d, me.id, 0));
    if (finished) await tellFinished(d, s, me);
    const saved = yes && who.userId ? await saveCard(who.userId, card) : {};
    if (!yes) return {};
    const people = await peopleIn(d, stackId, who.userId);
    const [match] = await matchesFor(d, s, { ...me, done_at: null }, people, new Map([[card.key, card]]));
    return { ...saved, match };
  });
}

export async function undoStack(who: Who, stackId: string, input: { card?: unknown; yes?: unknown; itemId?: unknown }) {
  await guard(async () => {
    const d = await db();
    const { me, card } = await openStack(d, who, stackId, input.card);
    await d.query("delete from swipe_answers where person_id = $1 and card = $2", [me.id, card.key]);
    await d.query("update swipe_people set done_at = null where id = $1", [me.id]);
    if (who.userId && input.yes === true) await undoSave(who.userId, card, true, input.itemId);
  });
}

/** When someone finishes and there's a match to look at, the others hear once. It never buzzes a phone. */
async function tellFinished(tx: Tx, s: Row, me: Row) {
  const others = await tx.query("select user_id from swipe_people where stack_id = $1 and user_id is not null and id <> $2", [s.id, me.id]);
  for (const o of others) {
    const people = await peopleIn(tx, s.id, o.user_id);
    const them = people.find((p) => p.user_id === o.user_id)!;
    const who = people.find((p) => p.id === me.id);
    if (!who) continue;
    const cards = await cardsByKey(parse<string[]>(s.cards));
    const matches = (await matchesFor(tx, s, them, people, cards)).filter((m) => !m.planUrl);
    if (!matches.length) continue;
    await notify(o.user_id, {
      kind: "match", title: matches.length === 1 ? `${matchWords(matches[0])} to ${matches[0].card.title}` : `${nameOf(who)} finished swiping. You have ${matches.length} matches`,
      body: "Pick a night and make it a plan.", url: `/swipe/${s.id}`, dedupe: `swipe:${s.id}:${me.id}`,
    });
  }
}

/** Turn a match into a plan with everyone in the stack. If someone already did, everyone gets that one. */
export async function planMatch(userId: string, stackId: string, input: { card?: unknown; date?: unknown }): Promise<{ url: string }> {
  return guard(async () => {
    const d = await db();
    const { s, me, card } = await openStack(d, { userId }, stackId, input.card);
    const people = await peopleIn(d, stackId, userId);
    const [m] = await matchesFor(d, s, me, people, new Map([[card.key, card]]));
    if (!m) throw new AppError(400, "You need a match before you can plan it.");
    if (m.planUrl) return { url: m.planUrl };
    const day = typeof input.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input.date) ? input.date : card.startsOn && (!card.endsOn || card.endsOn === card.startsOn) ? card.startsOn : undefined;
    if (day && day < cityToday()) throw new AppError(400, "Pick a day that hasn't passed.");
    if (day && card.startsOn && (day < card.startsOn || day > (card.endsOn ?? card.startsOn))) throw new AppError(400, "It isn't on that day. Pick another.");
    const fact = (l: string) => card.facts.find((f) => f.label === l)?.value ?? "";
    // Hold the card first, so two people tapping at once don't make two plans.
    const [held] = await d.query("update swipe_stacks set plans = plans || jsonb_build_object($2::text, 'making') where id = $1 and not plans ? $2 returning id", [stackId, card.key]);
    if (!held) throw new AppError(409, "Someone is making this a plan right now. Give it a second and reload.");
    try {
      const plan = await createPlan(userId, {
        ...(card.kind === "event" ? { title: card.title, note: `${fact("Where") ? `At ${fact("Where")}. ` : ""}Details: Lively, What's on.` } : { activityId: card.key.slice("activity:".length) }),
        planDate: day, invite: people.filter((p) => p.user_id && p.user_id !== userId && p.username).map((p) => p.username as string), fromStackId: stackId,
      });
      await d.query("update swipe_stacks set plans = plans || jsonb_build_object($2::text, $3::text) where id = $1", [stackId, card.key, plan.id]);
      // Friends without an account get the plan's public invite page, where they can answer with their name.
      if (people.some((p) => !p.user_id)) await createShareLink(userId, "plan", plan.id).catch((e) => console.error("swipe plan link failed", e));
      return { url: `/plan/${plan.id}` };
    } catch (e) {
      await d.query("update swipe_stacks set plans = plans - $2::text where id = $1", [stackId, card.key]);
      throw e;
    }
  });
}

/** Stacks someone is in, newest first. */
export async function myStacks(userId: string): Promise<StackRow[]> {
  return off(async () => {
    const d = await db();
    const rows = await d.query("select s.id from swipe_stacks s join swipe_people p on p.stack_id = s.id and p.user_id = $1 where s.ends_at > now() - interval '7 days' order by s.created_at desc limit 8", [userId]);
    const views = await Promise.all(rows.map((r) => stackView({ userId }, r.id)));
    return views.filter((v): v is StackView => !!v).map((v) => {
      const others = v.people.filter((p) => !p.me);
      return {
        id: v.id, title: others.length ? `With ${others.slice(0, 2).map((p) => p.name).join(" and ")}${others.length > 2 ? ` and ${others.length - 2} more` : ""}` : v.mine ? "Waiting for someone to join" : v.title,
        photo: v.covers[0], people: v.people.length, done: v.done, finished: others.filter((p) => p.done).length, matches: v.matches.length, ended: v.ended,
      };
    });
  }, []);
}

export async function leaveStack(who: Who, stackId: string) {
  await guard(async () => {
    const d = await db();
    const me = await myRow(d, stackId, who);
    if (!me) throw new AppError(404, "This stack isn't available.");
    const [s] = await d.query("select owner_id from swipe_stacks where id = $1", [stackId]);
    if (who.userId && s.owner_id === who.userId) await d.query("delete from swipe_stacks where id = $1", [stackId]);
    else await d.query("delete from swipe_people where id = $1", [me.id]);
  });
}

/** Runs with the daily refresh: stacks go a month after they close, old answers after 90 days. */
export async function clearOldSwipes() {
  await off(async () => {
    const d = await db();
    await d.query("delete from swipe_stacks where ends_at < now() - interval '30 days'");
    await d.query("delete from swipe_seen where created_at < now() - interval '90 days'");
  }, undefined).catch((e) => console.error("clearOldSwipes failed", e));
}
