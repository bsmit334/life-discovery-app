// Swiping alone: today's ten cards, what a swipe does, and taking one back.
// Right saves to the Life Board (private, like every save). Left only means "not now": it nudges the
// recommendations a little and keeps that card away for a while.
import type { CityId } from "./cities";
import { cityToday } from "./dates";
import { db, now } from "./db";
import { AppError, missingTable } from "./errors";
import type { Recommendation } from "./recommend";
import { addCustomBoardItem, deleteBoardItem, learnAbout, learnSignal, listBoard, saveToBoard } from "./services";
import { siteUrl } from "./siteUrl";
import { cardPool, cardsByKey, pickStack } from "./swipeDeck";
import { STACK_SIZE, type Mix, type SwipeCard, type TodayStack } from "./swipeKinds";

/** A skipped card can come back after this long. */
const REST_DAYS = 45;
const KEY = /^(activity|event):[A-Za-z0-9_-]{1,120}$/;
const TODAY = "(created_at at time zone 'America/Toronto')::date = $2::date";

export async function off<T>(fn: () => Promise<T>, otherwise: T): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (missingTable(e)) return otherwise;
    throw e;
  }
}

/** The card behind a key, or a plain "not found". */
export async function cardFor(key: unknown): Promise<SwipeCard> {
  const c = typeof key === "string" && KEY.test(key) ? (await cardsByKey([key])).get(key) : undefined;
  if (!c) throw new AppError(404, "That one isn't available any more.");
  return c;
}

/**
 * Today's stack for one mix. Coming back later the same day carries on where they were. `first` is the key of the card
 * they were just looking at: Home's order depends on their last refresh, so this stack can come out differently.
 */
export async function todayStack(userId: string, city: CityId, mix: Mix, { feed, first }: { feed?: Recommendation[]; first?: unknown } = {}): Promise<TodayStack> {
  const size = STACK_SIZE;
  const d = await db();
  const rows = await off(() => d.query(`select card, mix, yes, ${TODAY} as today from swipe_seen where user_id = $1 and created_at > now() - interval '${REST_DAYS} days' order by created_at`, [userId, cityToday()]), null);
  const today = (rows ?? []).filter((r) => r.today && r.mix === mix);
  const [pool, before] = await Promise.all([
    today.length >= size ? [] : cardPool(userId, city, mix, new Set((rows ?? []).map((r) => r.card as string)), feed),
    cardsByKey(today.map((r) => r.card)),
  ]);
  const room = Math.max(0, size - today.length);
  let left = pickStack(pool, mix, room);
  if (first && room && !rows?.some((r) => r.card === first)) {
    const c = pool.find((x) => x.key === first) ?? await cardFor(first).catch(() => null);
    if (c) left = [c, ...left.filter((x) => x.key !== c.key && x.photo !== c.photo)].slice(0, room);
  }
  return {
    mix, kept: !!rows, left,
    answered: today.flatMap((r) => { const card = before.get(r.card); return card ? [{ card, yes: !!r.yes }] : []; }),
  };
}

export interface Saved { itemId: string; fresh: boolean }
const eventLink = (c: SwipeCard) => `${siteUrl()}${c.href}`;

/** Save a card to the Life Board. `fresh` says the save is new, so taking the swipe back never removes an older one. */
export async function saveCard(userId: string, c: SwipeCard): Promise<Saved> {
  const board = await listBoard(userId);
  if (c.kind !== "event") {
    const id = c.key.slice("activity:".length);
    const had = board.find((b) => b.activityId === id);
    return had ? { itemId: had.id, fresh: false } : { itemId: (await saveToBoard(userId, id)).id, fresh: true };
  }
  const had = board.find((b) => b.links.some((l) => l.endsWith(c.href)));
  if (had) return { itemId: had.id, fresh: false };
  const item = await addCustomBoardItem(userId, { title: c.title, theme: c.category, notes: c.line, links: [eventLink(c)] });
  await learnAbout(userId, c, "save");
  return { itemId: item.id, fresh: true };
}

export async function answerCard(userId: string, input: { card?: unknown; yes?: unknown; mix: Mix }): Promise<Partial<Saved>> {
  const c = await cardFor(input.card);
  const yes = input.yes === true;
  const saved = yes ? await saveCard(userId, c) : {};
  if (!yes && c.kind === "event") await learnAbout(userId, c, "skip");
  else if (!yes) await learnSignal(userId, c.key.slice("activity:".length), "skip");
  await off(async () => {
    await (await db()).query(
      "insert into swipe_seen (user_id, card, mix, yes, created_at) values ($1,$2,$3,$4,$5) on conflict (user_id, card) do update set yes = excluded.yes, mix = excluded.mix, created_at = excluded.created_at",
      [userId, c.key, input.mix, yes, now()],
    );
  }, undefined);
  return saved;
}

/** Take the last swipe back. `itemId` is the save it made, if it made a new one. */
export async function undoCard(userId: string, input: { card?: unknown; yes?: unknown; itemId?: unknown }) {
  const c = await cardFor(input.card);
  await undoSave(userId, c, input.yes === true, input.itemId);
  await off(async () => { await (await db()).query("delete from swipe_seen where user_id = $1 and card = $2", [userId, c.key]); }, undefined);
}

export async function undoSave(userId: string, c: SwipeCard, yes: boolean, itemId: unknown) {
  const activityId = c.kind === "event" ? null : c.key.slice("activity:".length);
  if (!yes) {
    if (activityId) await learnSignal(userId, activityId, "skip", true);
    else await learnAbout(userId, c, "skip", true);
    return;
  }
  // Only the save this card made: the id has to be theirs and be for this card.
  const item = typeof itemId === "string" ? (await listBoard(userId)).find((b) => b.id === itemId) : undefined;
  if (!item || (activityId ? item.activityId !== activityId : !item.links.some((l) => l.endsWith(c.href)))) return;
  await deleteBoardItem(userId, item.id);
  if (activityId) await learnSignal(userId, activityId, "save", true);
  else await learnAbout(userId, c, "save", true);
}

export async function exportSwipes(userId: string) {
  const d = await db();
  return off(async () => ({
    alone: await d.query("select card, yes, created_at from swipe_seen where user_id = $1 order by created_at", [userId]),
    withFriends: await d.query("select s.title, a.card, a.yes, a.created_at from swipe_people p join swipe_stacks s on s.id = p.stack_id join swipe_answers a on a.person_id = p.id where p.user_id = $1 order by a.created_at", [userId]),
  }), { alone: [], withFriends: [] });
}
