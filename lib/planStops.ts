// The stops of a plan with friends: which spots are up for a vote, who voted, and what won.
// Every person in the plan can vote and add spots. The person who made the plan sets the stops and
// times, and locks the night in. lib/friends.ts owns the plan itself and who's in it.
import { db, newId, now, type Row, type Tx } from "./db";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { notBlockedSql } from "./going";
import { toProfile } from "./repo";
import { activitiesByIds, allPublished } from "./services";
import { eventPhoto } from "./eventPhoto";
import { toCityEvent, previewPhotosOn } from "./cityEvents";
import { cityOfId, DEFAULT_CITY } from "./cities";
import { notify, niceDate } from "./notifications";
import { cleanSpot, showSpot, spotsFor, writeSpot, type Pin } from "./planSpots";
import { finalTimes, MAX_STOPS, minutesOf, startOf, STOP_KINDS, STOP_LABELS, type Night, type NightStop, type SpotIdea, type StopKind, type StopOption } from "./nightKinds";
import type { Activity, Media, Profile } from "./types";

const MAX_OPTIONS = 12;
const day = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : v ? String(v).slice(0, 10) : undefined);
const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
/** Columns or tables from 031 that aren't there yet. */
const notYet = (e: unknown) => missingTable(e) || /column .* does not exist/i.test(String((e as Error)?.message));

async function guard<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (notYet(e)) throw notSwitchedOn();
    throw e;
  }
}

// ---------- describing a spot ----------

const PLAIN = new Set(["eat-out", "local", "restaurant", "master-list", "verified", "osm-listing", "map-listing", "toronto", "downtown", "group", "night-out", "indoor", "cheap", "classes", "bar & pub", "quick bite", "café", "sweets & bakery"]);
const NICE: Record<string, string> = { "bowling-games": "Bowling", "games-food": "Games and food", "club-small-venue": "Club and live music", "osm-listing": "", "comedy-club": "Comedy", drinks: "Bar", "pub food": "Pub" };
/** "Vietnamese · Downtown": what it is, and roughly where. */
export function spotSub(a: Activity): string {
  const place = (a.location ?? "").split(",")[0];
  const tag = a.tags.find((t) => !PLAIN.has(t) && t.toLowerCase().replace(/-/g, " ") !== place.toLowerCase());
  const what = tag ? NICE[tag] ?? tag.replace(/-/g, " ").replace(/^./, (c) => c.toUpperCase()) : "";
  return [what, place].filter(Boolean).join(" · ");
}

const norm = (s: string) => s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, " ").replace(/\b(the|london|ontario|on)\b/g, " ").replace(/\s+/g, " ").trim();
/** The listing for an event's venue, so a hockey game or a show has a spot on the map. */
export function venueOf(venue: string, places: Activity[]): Activity | undefined {
  const v = norm(venue);
  if (v.length < 4) return undefined;
  const has = (a: Activity) => { const t = norm(a.title); return t.length >= 4 && (` ${t} `.includes(` ${v} `) || ` ${v} `.includes(` ${t} `)); };
  return places.find((a) => a.lat != null && a.placeKind !== "trip" && has(a));
}

export function eventMedia(e: ReturnType<typeof toCityEvent>, places: Activity[], previews: boolean): Media {
  const p = eventPhoto(e.imageCredit && !previews ? { ...e, imageUrl: undefined } : e, places);
  return { kind: "image", emoji: "", gradient: "linear-gradient(135deg,#164a3a,#2d5a4b)", url: p.src };
}

// ---------- reading ----------

/**
 * A plan's stops as this person may see them. Someone who only has the invite link sees listed
 * places and events, not spots a friend typed in (which can be somebody's home).
 */
export async function loadNight(planId: string, viewerId: string, member: boolean, ownerId: string): Promise<Night> {
  const empty: Night = { stops: [], nights: [], settled: false, custom: false, voted: 0 };
  try {
    const d = await db();
    const stops = await d.query("select * from plan_stops where plan_id = $1 order by position, created_at", [planId]);
    if (!stops.length) return empty;
    const [plan] = await d.query("select settled_at from group_plans where id = $1", [planId]);
    const options = await d.query(
      "select o.*, u.name as adder from plan_options o join plan_stops s on s.id = o.stop_id left join users u on u.id = o.added_by where s.plan_id = $1 order by o.position, o.created_at, o.id",
      [planId],
    );
    // Someone who said they can't make it doesn't sway the vote.
    const votes = await d.query(
      `select v.option_id, u.*, ${notBlockedSql("$2", "u.id")} as visible from plan_votes v join plan_options o on o.id = v.option_id join plan_stops s on s.id = o.stop_id
         join plan_members m on m.plan_id = s.plan_id and m.user_id = v.user_id and m.status <> 'out' join users u on u.id = v.user_id
        where s.plan_id = $1 order by v.created_at`,
      [planId, viewerId],
    );
    const acts = await activitiesByIds([...new Set(options.map((o) => o.activity_id).filter(Boolean))]);
    const evIds = [...new Set(options.map((o) => o.event_id).filter(Boolean))];
    const events = new Map((evIds.length ? await d.query("select * from city_events where id = any($1::text[]) and status = 'published'", [evIds]) : []).map((r) => [r.id as string, toCityEvent(r)]));
    const city = cityOfId([...acts.keys(), ...events.keys()][0] ?? "");
    const places = events.size ? await allPublished(city === "any" ? DEFAULT_CITY : city) : [];
    const previews = events.size ? await previewPhotosOn() : false;

    const own = member ? await spotsFor(planId, viewerId) : null;

    const votesFor = (id: string) => {
      const vs = votes.filter((v) => v.option_id === id);
      return { votes: vs.length, voters: member ? vs.filter((v) => v.visible).map(toProfile) : ([] as Profile[]), mine: vs.some((v) => v.id === viewerId) };
    };
    const toOption = (o: Row): StopOption | null => {
      const by = { addedBy: o.suggested || !member ? undefined : o.added_by === viewerId ? "you" : o.adder ?? undefined, canRemove: member && (o.added_by === viewerId || ownerId === viewerId) };
      if (o.activity_id) {
        const a = acts.get(o.activity_id);
        return a ? { id: o.id, kind: "place", refId: a.id, title: a.title, sub: spotSub(a), href: `/activity/${a.id}`, media: a.media, lat: a.lat, lng: a.lng, address: a.address, ...by, ...votesFor(o.id) } : null;
      }
      if (o.event_id) {
        const e = events.get(o.event_id);
        if (!e) return null;
        const at = e.lat != null ? e : venueOf(e.venue, places);
        return { id: o.id, kind: "event", refId: e.id, title: e.title, startsAt: startOf(e.timeText, e.title), sub: ["That night", e.venue, e.timeText].filter(Boolean).join(" · "), href: `/events/${e.id}`, media: eventMedia(e, places, previews), lat: at?.lat, lng: at?.lng, address: e.address ?? (at as Activity | undefined)?.address, ...by, ...votesFor(o.id) };
      }
      return member ? { id: o.id, kind: "custom", title: o.title, sub: "", ...own?.get(o.id), ...by, ...votesFor(o.id) } : null;
    };

    const out: NightStop[] = [];
    let nights: Night["nights"] = [];
    for (const s of stops) {
      const mine = options.filter((o) => o.stop_id === s.id);
      if (s.kind === "when") {
        nights = mine.map((o) => ({ optionId: o.id, date: o.title, ...votesFor(o.id) })).sort((a, b) => a.date.localeCompare(b.date));
        continue;
      }
      const list = mine.map(toOption).filter((o): o is StopOption => !!o);
      const picked = list.find((o) => o.id === s.picked_option);
      // Never name a runner-up as the plan when the real choice is a private spot.
      const unseen = list.length < mine.length && mine.some((o) => !o.activity_id && !o.event_id);
      const secret = !!s.picked_option && !picked && unseen;
      const best = secret ? undefined : [...list].sort((a, b) => b.votes - a.votes)[0];
      out.push({ id: s.id, kind: s.kind, label: (member && s.label) || STOP_LABELS[s.kind as StopKind], note: (member && s.note) || "", timeText: s.time_text, options: list, leadId: (picked ?? best)?.id, picked: !!picked, ...(unseen ? { private: true } : {}) });
    }
    return { stops: out, nights, settled: !!plan?.settled_at, custom: !!own, voted: new Set(votes.map((v) => v.id)).size };
  } catch (e) {
    if (notYet(e)) return empty;
    throw e;
  }
}

// ---------- changing ----------

async function access(tx: Tx, userId: string, planId: string, o: { owner?: boolean; open?: boolean } = {}) {
  const [p] = await tx.query("select g.*, m.status from group_plans g join plan_members m on m.plan_id = g.id and m.user_id = $2 where g.id = $1 for update of g", [planId, userId]);
  if (!p) throw new AppError(404, "Plan not found.");
  if (o.owner && p.owner_id !== userId) throw new AppError(403, "Only the person who made the plan can change its stops.");
  if (!o.owner && p.status === "out") throw new AppError(400, "You said you can't make it. Change your answer to join in.");
  if (o.open && p.settled_at) throw new AppError(400, "This night is locked in. Whoever made the plan can open it up again.");
  return p;
}
async function stopIn(tx: Tx, planId: string, stopId: unknown) {
  const [s] = await tx.query("select * from plan_stops where id = $1 and plan_id = $2", [String(stopId ?? ""), planId]);
  if (!s) throw new AppError(404, "That stop isn't on the plan any more.");
  return s;
}
async function optionIn(tx: Tx, planId: string, optionId: unknown) {
  const [o] = await tx.query("select o.*, s.kind, s.id as sid from plan_options o join plan_stops s on s.id = o.stop_id where o.id = $1 and s.plan_id = $2", [String(optionId ?? ""), planId]);
  if (!o) throw new AppError(404, "That spot isn't on the plan any more.");
  return o;
}
const kindOf = (v: unknown): StopKind => {
  if (!(STOP_KINDS as readonly unknown[]).includes(v)) throw new AppError(400, "Pick what kind of stop it is.");
  return v as StopKind;
};
const write = <T>(fn: (tx: Tx) => Promise<T>) => guard(async () => (await db()).transaction(fn));

export type Ref = Pick<SpotIdea, "kind" | "id" | "title">;
async function insertOptions(tx: Tx, stopId: string, refs: Ref[], from: number) {
  for (const [i, r] of refs.entries()) {
    await tx.query(
      "insert into plan_options (id, stop_id, activity_id, event_id, title, suggested, position, created_at) values ($1,$2,$3,$4,$5,true,$6,$7) on conflict do nothing",
      [newId("pop"), stopId, r.kind === "place" ? r.id : null, r.kind === "event" ? r.id : null, r.title, from + i, now()],
    );
  }
}

const adderName = async (tx: Tx, userId: string) => (await tx.query("select name, username from users where id = $1", [userId])).map((u) => (u.name || u.username) as string)[0] ?? "Our";
export type TypedSpot = { title?: unknown; address?: unknown; unit?: unknown; detail?: unknown; home?: unknown };
/** A spot somebody typed in, with its address if it has one. It starts with their vote. */
async function insertOwn(tx: Tx, userId: string, stopId: string, typed: TypedSpot, pin: Pin, position: number) {
  const spot = cleanSpot(typed, await adderName(tx, userId));
  const [same] = await tx.query("select id from plan_options where stop_id = $1 and activity_id is null and event_id is null and lower(title) = lower($2)", [stopId, spot.title]);
  if (same && spot.address) throw new AppError(409, `"${spot.title}" is already on this stop. Give this one another name.`);
  const id = (same?.id as string) ?? newId("pop");
  if (!same) await tx.query("insert into plan_options (id, stop_id, title, added_by, position, created_at) values ($1,$2,$3,$4,$5,$6)", [id, stopId, spot.title, userId, position, now()]);
  if (spot.address) await writeSpot(tx, id, userId, spot, pin);
  await tx.query("insert into plan_votes (option_id, user_id, created_at) values ($1,$2,$3) on conflict do nothing", [id, userId, now()]);
}

/** Put a whole night on a plan in one go. `own` marks the spot the night is built around, `typed` one with its own address. */
export async function addNight(userId: string, planId: string, input: { area?: string; nights?: string[]; stops: { kind: StopKind; timeText: string; ideas: Ref[]; own?: boolean; label?: string; typed?: TypedSpot; pin?: Pin }[] }) {
  await write(async (tx) => {
    await access(tx, userId, planId, { owner: true });
    await tx.query("update group_plans set area = $2 where id = $1", [planId, clean(input.area, 60)]);
    if (input.nights && input.nights.length > 1) {
      const id = newId("pst");
      await tx.query("insert into plan_stops (id, plan_id, kind, position, created_at) values ($1,$2,'when',-1,$3)", [id, planId, now()]);
      for (const date of input.nights) {
        const oid = newId("pop");
        await tx.query("insert into plan_options (id, stop_id, title, added_by, created_at) values ($1,$2,$3,$4,$5)", [oid, id, date, userId, now()]);
        await tx.query("insert into plan_votes (option_id, user_id, created_at) values ($1,$2,$3)", [oid, userId, now()]);
      }
    }
    for (const [i, s] of input.stops.slice(0, MAX_STOPS).entries()) {
      const id = newId("pst");
      await tx.query("insert into plan_stops (id, plan_id, kind, time_text, position, created_at) values ($1,$2,$3,$4,$5,$6)", [id, planId, s.kind, clean(s.timeText, 40), i, now()]);
      if (clean(s.label, 40)) await tx.query("update plan_stops set label = $2 where id = $1", [id, clean(s.label, 40)]);
      if (s.typed) await insertOwn(tx, userId, id, s.typed, s.pin ?? null, 0);
      await insertOptions(tx, id, s.ideas, 1);
      if (s.own) await tx.query("update plan_options set suggested = false, added_by = $2 where stop_id = $1", [id, userId]);
    }
  });
}

export async function addStop(userId: string, planId: string, input: { kind?: unknown; timeText?: unknown }, ideas: Ref[]) {
  await write(async (tx) => {
    await access(tx, userId, planId, { owner: true, open: true });
    const kind = kindOf(input.kind);
    const stops = await tx.query("select * from plan_stops where plan_id = $1 and kind <> 'when' order by position", [planId]);
    if (stops.length >= MAX_STOPS) throw new AppError(400, `${MAX_STOPS} stops is plenty for one night.`);
    const id = newId("pst");
    await tx.query("insert into plan_stops (id, plan_id, kind, time_text, position, created_at) values ($1,$2,$3,$4,$5,$6)", [id, planId, kind, clean(input.timeText, 40), (stops.at(-1)?.position ?? -1) + 1, now()]);
    await insertOptions(tx, id, ideas, 0);
  });
}

export async function removeStop(userId: string, planId: string, stopId: unknown) {
  await write(async (tx) => {
    await access(tx, userId, planId, { owner: true, open: true });
    await tx.query("delete from plan_stops where id = $1", [(await stopIn(tx, planId, stopId)).id]);
  });
}

/** Times put the stops in order, so setting one can move it earlier or later in the night. */
async function putTime(tx: Tx, planId: string, stopId: string, timeText: unknown) {
  await tx.query("update plan_stops set time_text = $2 where id = $1", [stopId, clean(timeText, 40)]);
  const all = await tx.query("select id, time_text from plan_stops where plan_id = $1 and kind <> 'when' order by position, created_at", [planId]);
  // Only reorder when every stop has a time we can read; otherwise leave the order alone.
  const timed = all.map((x) => ({ id: x.id, at: minutesOf(x.time_text) }));
  if (timed.some((x) => x.at === null)) return;
  for (const [i, x] of timed.sort((a, b) => a.at! - b.at!).entries()) await tx.query("update plan_stops set position = $2 where id = $1", [x.id, i]);
}

/** Change a stop's name, note or time. Names and notes ("booked for 8 under Sam") can still change once the night is locked in. */
export async function editStop(userId: string, planId: string, stopId: unknown, input: { label?: unknown; note?: unknown; timeText?: unknown }) {
  await write(async (tx) => {
    const s = await stopIn(tx, planId, stopId);
    const timeText = typeof input.timeText === "string" && clean(input.timeText, 40) !== s.time_text ? input.timeText : undefined;
    await access(tx, userId, planId, { owner: true, open: timeText !== undefined });
    if (typeof input.label === "string") {
      const label = clean(input.label, 40);
      await tx.query("update plan_stops set label = $2 where id = $1", [s.id, label === STOP_LABELS[s.kind as StopKind] ? "" : label]);
    }
    if (typeof input.note === "string") await tx.query("update plan_stops set note = $2 where id = $1", [s.id, clean(input.note, 200)]);
    if (timeText !== undefined) await putTime(tx, planId, s.id, timeText);
  });
}

/** Swap a stop with the one before or after it. They swap times too, so the night still runs in order. */
export async function moveStop(userId: string, planId: string, stopId: unknown, by: unknown) {
  await write(async (tx) => {
    await access(tx, userId, planId, { owner: true, open: true });
    const s = await stopIn(tx, planId, stopId);
    const all = await tx.query("select id, time_text from plan_stops where plan_id = $1 and kind <> 'when' order by position, created_at", [planId]);
    const i = all.findIndex((x) => x.id === s.id);
    const j = i + (by === -1 ? -1 : 1);
    if (i < 0 || !all[j]) return;
    const times = all.map((x) => x.time_text as string);
    [all[i], all[j]] = [all[j], all[i]];
    for (const [k, x] of all.entries()) await tx.query("update plan_stops set position = $2, time_text = $3 where id = $1", [x.id, k, times[k]]);
  });
}

/** Anyone in the plan can add a listed place, an event, or somewhere of their own. It starts with their vote. */
export async function addOption(userId: string, planId: string, input: { stopId?: unknown; activityId?: unknown; eventId?: unknown } & TypedSpot, pin: Pin = null) {
  await write(async (tx) => {
    await access(tx, userId, planId, { open: true });
    const s = await stopIn(tx, planId, input.stopId);
    if (s.kind === "when") throw new AppError(400, "Pick one of the nights on the plan.");
    const have = await tx.query("select id, activity_id, event_id from plan_options where stop_id = $1", [s.id]);
    const room = () => { if (have.length >= MAX_OPTIONS) throw new AppError(400, "That's enough to choose from. Take one off first."); };
    let title: string;
    let act: string | null = null;
    let ev: string | null = null;
    if (typeof input.activityId === "string") {
      const [a] = await tx.query("select id, title from activities where id = $1 and status = 'published'", [input.activityId]);
      if (!a) throw new AppError(404, "That place isn't available.");
      [act, title] = [a.id, a.title];
    } else if (typeof input.eventId === "string") {
      const [e] = await tx.query("select id, title from city_events where id = $1 and status = 'published'", [input.eventId]);
      if (!e) throw new AppError(404, "That event isn't available.");
      [ev, title] = [e.id, e.title];
    } else {
      room();
      await insertOwn(tx, userId, s.id, input, pin, 100 + have.length);
      return;
    }
    let id = have.find((o) => (act ? o.activity_id === act : o.event_id === ev))?.id as string | undefined;
    if (!id) {
      room();
      id = newId("pop");
      await tx.query("insert into plan_options (id, stop_id, activity_id, event_id, title, added_by, position, created_at) values ($1,$2,$3,$4,$5,$6,$7,$8)", [id, s.id, act, ev, title, userId, 100 + have.length, now()]);
    }
    await tx.query("insert into plan_votes (option_id, user_id, created_at) values ($1,$2,$3) on conflict do nothing", [id, userId, now()]);
  });
}

/** Change a spot you typed in: its name, address, unit or how to get in. Works after the night is locked in too. */
export async function editOption(userId: string, planId: string, optionId: unknown, typed: TypedSpot, pin: Pin = null) {
  await write(async (tx) => {
    await access(tx, userId, planId);
    const o = await optionIn(tx, planId, optionId);
    if (o.activity_id || o.event_id || o.kind === "when") throw new AppError(400, "Only spots you typed in can be changed.");
    if (o.added_by !== userId) throw new AppError(403, "Only the person who added it can change it.");
    const spot = cleanSpot(typed, await adderName(tx, userId));
    await tx.query("update plan_options set title = $2 where id = $1", [o.id, spot.title]);
    await writeSpot(tx, o.id, userId, spot, pin);
  });
}

/** Choose who sees a home address: one person, or "everyone" in the plan now. */
export async function shareSpot(userId: string, planId: string, optionId: unknown, who: unknown, on: boolean) {
  await write(async (tx) => {
    await access(tx, userId, planId);
    await showSpot(tx, planId, userId, (await optionIn(tx, planId, optionId)).id, who, on);
  });
}

export async function removeOption(userId: string, planId: string, optionId: unknown) {
  await write(async (tx) => {
    const p = await access(tx, userId, planId, { open: true });
    const o = await optionIn(tx, planId, optionId);
    if (o.added_by !== userId && p.owner_id !== userId) throw new AppError(403, "Only the person who added it, or whoever made the plan, can take it off.");
    await tx.query("delete from plan_options where id = $1", [o.id]);
  });
}

/** Swap the suggestions nobody has voted for. Spots with votes, or that a friend added, stay. */
export async function swapIdeas(userId: string, planId: string, stopId: unknown, ideas: Ref[]) {
  await write(async (tx) => {
    await access(tx, userId, planId, { open: true });
    const s = await stopIn(tx, planId, stopId);
    if (!ideas.length) throw new AppError(400, "That's every spot we know that fits. Add one of your own.");
    const gone = await tx.query("delete from plan_options o where o.stop_id = $1 and o.suggested and not exists (select 1 from plan_votes v where v.option_id = o.id) returning id", [s.id]);
    const [{ n }] = await tx.query("select count(*)::int as n from plan_options where stop_id = $1", [s.id]);
    await insertOptions(tx, s.id, ideas.slice(0, Math.max(1, Math.min(gone.length || 3, MAX_OPTIONS - n))), n);
  });
}

/** Vote for as many spots as you'd be happy with. */
export async function vote(userId: string, planId: string, optionId: unknown, on: boolean) {
  const done = await write(async (tx) => {
    const p = await access(tx, userId, planId, { open: true });
    const o = await optionIn(tx, planId, optionId);
    if (on) await tx.query("insert into plan_votes (option_id, user_id, created_at) values ($1,$2,$3) on conflict do nothing", [o.id, userId, now()]);
    else await tx.query("delete from plan_votes where option_id = $1 and user_id = $2", [o.id, userId]);
    const [c] = await tx.query(
      `select count(*)::int as people, count(*) filter (where exists (select 1 from plan_votes v join plan_options x on x.id = v.option_id join plan_stops s on s.id = x.stop_id where s.plan_id = $1 and s.kind <> 'when' and v.user_id = m.user_id))::int as voted
         from plan_members m where m.plan_id = $1 and m.status <> 'out' and m.user_id <> $2`,
      [planId, p.owner_id],
    );
    return { all: on && c.people > 0 && c.people === c.voted && userId !== p.owner_id, owner: p.owner_id as string, title: p.title as string };
  });
  if (done.all) await notify(done.owner, { kind: "plan_rsvp", title: `Everyone has voted: ${done.title}`, body: "Have a look and lock the night in.", url: `/plan/${planId}`, dedupe: `voted:${planId}` });
}

/** The person who made the plan can pick a spot over the vote. Picking it again goes back to the vote. */
export async function pickOption(userId: string, planId: string, optionId: unknown) {
  await write(async (tx) => {
    await access(tx, userId, planId, { owner: true, open: true });
    const o = await optionIn(tx, planId, optionId);
    if (o.kind === "when") throw new AppError(400, "Lock the night in to choose the day.");
    await tx.query("update plan_stops set picked_option = case when picked_option = $2 then null else $2 end where id = $1", [o.sid, o.id]);
  });
}

/** Lock the night in: the winning spot at each stop, on one night, and everyone hears about it. */
export async function settleNight(userId: string, planId: string, night: Night, input: { date?: unknown }) {
  const out = await write(async (tx) => {
    const p = await access(tx, userId, planId, { owner: true, open: true });
    const chosen = night.stops.map((s) => ({ s, o: s.options.find((x) => x.id === s.leadId) })).filter((x) => x.o);
    if (!chosen.length) throw new AppError(400, "Add at least one spot first.");
    const asked = typeof input.date === "string" ? input.date : undefined;
    if (asked && !night.nights.some((n) => n.date === asked)) throw new AppError(400, "Pick one of the nights on the plan.");
    const date = asked ?? [...night.nights].sort((a, b) => b.votes - a.votes || a.date.localeCompare(b.date))[0]?.date ?? day(p.plan_date);
    if (!date) throw new AppError(400, "Pick a day first.");
    const times = finalTimes(chosen.map((x) => ({ timeText: x.s.timeText, startsAt: x.o!.startsAt })));
    for (const [i, x] of chosen.entries()) await tx.query("update plan_stops set picked_option = $2, time_text = $3 where id = $1", [x.s.id, x.o!.id, times[i]]);
    const time = times[0] || p.time_text;
    await tx.query("update group_plans set settled_at = $2, plan_date = $3, time_text = $4, updated_at = $2 where id = $1", [planId, now(), date, clean(time, 60)]);
    await tx.query("delete from plan_stops where plan_id = $1 and kind = 'when'", [planId]);
    const people = (await tx.query("select user_id from plan_members where plan_id = $1 and user_id <> $2 and status <> 'out'", [planId, userId])).map((r) => r.user_id as string);
    const lines = chosen.map((x, i) => [times[i], x.o!.title].filter(Boolean).join(" "));
    return { people, date, lines, title: p.title as string };
  });
  const stamp = Date.now().toString(36);
  for (const f of out.people) {
    await notify(f, { kind: "plan_change", title: `It's set for ${niceDate(out.date)}: ${out.title}`, body: `${out.lines.join(", then ")}.`, url: `/plan/${planId}`, dedupe: `settled:${planId}:${stamp}` });
  }
}

/** Open a locked night up again so the group can change it. Votes are kept. */
export async function reopenNight(userId: string, planId: string) {
  await write(async (tx) => {
    await access(tx, userId, planId, { owner: true });
    await tx.query("update group_plans set settled_at = null where id = $1", [planId]);
    await tx.query("update plan_stops set picked_option = null where plan_id = $1", [planId]);
  });
}

/** When the day changes, shows and games that aren't on that day come off. */
export async function dropOtherDays(planId: string, date: string | null) {
  try {
    const d = await db();
    if (date) {
      await d.query(
        `delete from plan_options o using plan_stops s, city_events e where s.id = o.stop_id and e.id = o.event_id and s.plan_id = $1
            and not ($2::date between e.starts_on::date and coalesce(e.ends_on, e.starts_on)::date)`,
        [planId, date],
      );
    }
    // A day set by hand ends the vote on which night.
    if (date) await d.query("delete from plan_stops where plan_id = $1 and kind = 'when'", [planId]);
  } catch (e) {
    if (!notYet(e)) throw e;
  }
}

/** For "Download my data". */
export async function exportNightVotes(userId: string) {
  try {
    const d = await db();
    return {
      votes: await d.query("select o.title, s.kind, s.plan_id, v.created_at from plan_votes v join plan_options o on o.id = v.option_id join plan_stops s on s.id = o.stop_id where v.user_id = $1", [userId]),
      spotsAdded: await d.query("select o.title, s.kind, s.plan_id, o.created_at from plan_options o join plan_stops s on s.id = o.stop_id where o.added_by = $1", [userId]),
    };
  } catch (e) {
    if (notYet(e)) return { votes: [], spotsAdded: [] };
    throw e;
  }
}
