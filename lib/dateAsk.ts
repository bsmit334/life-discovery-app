// Asking someone out: pick up to four ideas and a few days, send one link, and they pick one of each and say
// yes. They don't need an account. It's for somebody you already know or are already talking to: there is no
// browsing people here.
//
// It sits on an ordinary plan (group_plans), so reminders, the plans list and calendars work, but nobody else can
// join it. One link takes one yes: after that, anyone else who opens it sees that it's been answered and nothing
// about who, where or when. A no is never pushed to the sender's phone.
import { db, now, type Row } from "./db";
import { AppError, notSwitchedOn } from "./errors";
import { cityToday } from "./dates";
import { addDays, notBlockedSql } from "./going";
import { askRow, askTitle, asksOn } from "./dateAskStore";
import { MAX_DAYS_OFFERED, MAX_IDEAS, NOTE_MAX, type DateAsk, type DateIdea } from "./dateKinds";
import { cityOfId, DEFAULT_CITY } from "./cities";
import { getEvent } from "./cityEvents";
import { createPlan, deletePlan } from "./friends";
import { createShareLink, setShareLook } from "./growth";
import { checkText } from "./moderation";
import { minutesOf, startOf } from "./nightKinds";
import { niceDate, notify } from "./notifications";
import { cleanGuestName, hashKey, validKey } from "./planGuests";
import { eventMedia, spotSub } from "./planStops";
import { previewPhotosOn } from "./cityEvents";
import { activitiesByIds, allPublished } from "./services";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const MAX_AHEAD = 120;
const clean = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max) : "");
const parsed = <T>(v: unknown): T => (typeof v === "string" ? JSON.parse(v) : v) as T;
const dayOf = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : v ? String(v).slice(0, 10) : undefined);

interface Stored { kind: DateIdea["kind"]; ref?: string; title: string }
export interface Viewer { userId?: string; key?: string }

export const datesOn = async () => asksOn(await db());

// ---------- the ideas and their days ----------

function cleanDays(v: unknown): string[] {
  const today = cityToday();
  const days = [...new Set((Array.isArray(v) ? v : []).filter((d): d is string => typeof d === "string" && DATE.test(d) && !Number.isNaN(Date.parse(d))))].sort();
  if (days.length > MAX_DAYS_OFFERED) throw new AppError(400, `Pick up to ${MAX_DAYS_OFFERED} days.`);
  if (days.length && (days[0] < today || days.at(-1)! > addDays(today, MAX_AHEAD))) throw new AppError(400, "Pick days in the next few months.");
  return days;
}

/** The ideas as they are now, each with the days it could happen. Something taken off Lively since drops out. */
async function readIdeas(list: Stored[], offered: string[], timeText: string): Promise<DateIdea[]> {
  const today = cityToday();
  const free = offered.filter((d) => d >= today);
  const acts = await activitiesByIds(list.filter((x) => x.kind === "place").map((x) => x.ref!));
  const previews = list.some((x) => x.kind === "event") && (await previewPhotosOn());
  const out = await Promise.all(list.map(async (x, id): Promise<DateIdea | null> => {
    if (x.kind === "own") return { id, kind: "own", title: x.title, sub: "", timeText, days: free };
    if (x.kind === "place") {
      const a = acts.get(x.ref!);
      return a ? { id, kind: "place", title: a.title, sub: spotSub(a), href: `/activity/${a.id}`, media: a.media, address: a.address, timeText, days: free } : null;
    }
    const e = await getEvent(x.ref!, "guest");
    if (!e || e.status !== "published") return null;
    const city = cityOfId(e.id);
    const last = e.endsOn ?? e.startsOn;
    const days = last === e.startsOn ? [e.startsOn].filter((d) => d >= today) : free.filter((d) => d >= e.startsOn && d <= last);
    return { id, kind: "event", title: e.title, sub: e.venue, href: `/events/${e.id}`, media: eventMedia(e, await allPublished(city === "any" ? DEFAULT_CITY : city), previews), address: e.address, timeText: startOf(e.timeText, e.title) ?? timeText, days };
  }));
  return out.filter((x): x is DateIdea => !!x);
}

/** Words the other person will read. Strict, because it can go to someone who isn't on Lively. */
function kind(text: string, what: string): string {
  if (text && checkText(text).action !== "ok") throw new AppError(400, `Change ${what}: keep it friendly, with no phone numbers, street addresses or links.`);
  return text;
}

// ---------- asking ----------

export interface AskInput { to?: unknown; note?: unknown; ideas?: unknown; days?: unknown; timeText?: unknown }

export async function askOut(userId: string, input: AskInput): Promise<{ id: string; token: string }> {
  const d = await db();
  if (!(await asksOn(d))) throw notSwitchedOn();
  const to = clean(input.to, 40) ? cleanGuestName(input.to) : "";
  const note = kind(clean(input.note, NOTE_MAX), "your note");
  const time = clean(input.timeText, 20);
  const timeText = minutesOf(time) === null ? "" : time;
  const days = cleanDays(input.days);
  const raw = Array.isArray(input.ideas) ? input.ideas : [];
  if (!raw.length) throw new AppError(400, "Pick at least one idea.");
  if (raw.length > MAX_IDEAS) throw new AppError(400, `Pick up to ${MAX_IDEAS} ideas.`);
  const list = raw.map((x): Stored => {
    if (x?.kind === "own") {
      const title = kind(clean(x.title, 80), "your own idea");
      if (!title) throw new AppError(400, "Say what your own idea is.");
      return { kind: "own", title };
    }
    if ((x?.kind !== "place" && x?.kind !== "event") || typeof x.id !== "string") throw new AppError(400, "Pick an idea from the list.");
    return { kind: x.kind, ref: x.id, title: "" };
  });
  if (new Set(list.map((x) => `${x.kind}:${x.ref ?? x.title.toLowerCase()}`)).size < list.length) throw new AppError(400, "You've picked the same idea twice.");
  const ideas = await readIdeas(list, days, timeText);
  if (ideas.length < list.length) throw new AppError(404, "One of those ideas isn't available any more. Pick another.");
  const stuck = ideas.find((x) => !x.days.length);
  if (stuck) throw new AppError(400, stuck.kind === "event" ? `"${stuck.title}" isn't on any of the days you picked.` : "Pick at least one day.");

  const plan = await createPlan(userId, { title: askTitle(to), note, timeText });
  try {
    const stored = list.map((x, i) => ({ ...x, title: ideas[i].title }));
    await d.query("insert into date_asks (plan_id, to_name, ideas, days, time_text, created_at) values ($1,$2,$3::jsonb,$4::jsonb,$5,$6)", [plan.id, to, JSON.stringify(stored), JSON.stringify(days), timeText, now()]);
    const { token } = await createShareLink(userId, "plan", plan.id);
    await setShareLook(userId, token, "coral");
    return { id: plan.id, token };
  } catch (e) {
    // Without its invite the plan would look like an ordinary one that anybody could join.
    await deletePlan(userId, plan.id).catch(() => {});
    throw e;
  }
}

// ---------- reading ----------

const isTheirs = (ask: Row, planId: string, v: Viewer) => (!!v.userId && ask.by_user === v.userId) || (!ask.by_user && validKey(v.key) && ask.by_key === hashKey(planId, v.key));

/** The invite as this person may see it, or null when it isn't a date or they and the sender have blocked each other. */
export async function loadAsk(planId: string, v: Viewer): Promise<DateAsk | null> {
  const d = await db();
  const ask = await askRow(d, planId);
  if (!ask) return null;
  const [p] = await d.query(`select p.*, u.name as host_name, u.username as host_username, ${v.userId ? notBlockedSql("$2", "p.owner_id") : "$2::text is null"} as ok from group_plans p join users u on u.id = p.owner_id where p.id = $1`, [planId, v.userId ?? null]);
  if (!p?.ok) return null;
  const host = v.userId === p.owner_id;
  const theirs = !host && isTheirs(ask, planId, v);
  const viewer = host ? "host" : theirs ? "answered" : ask.status === "yes" || ask.status === "off" ? "closed" : "open";
  const base = { planId, host: { name: p.host_name || p.host_username, username: p.host_username ?? "" }, status: ask.status, viewer } as const;
  if (viewer === "closed") return { ...base, status: ask.status === "off" ? "off" : "yes", toName: "", note: "", timeText: "", ideas: [], days: [], past: false };
  // Someone new with the link doesn't learn that another person said no.
  const status = viewer === "open" ? "waiting" : ask.status;
  const days = parsed<string[]>(ask.days);
  const stored = parsed<Stored[]>(ask.ideas);
  const ideas = await readIdeas(stored, days, ask.time_text);
  const day = dayOf(p.plan_date);
  const chose = ask.status === "yes" && day ? ideas.find((x) => x.id === ask.idea) ?? { id: ask.idea, kind: "own" as const, title: stored[ask.idea]?.title ?? "", sub: "", timeText: p.time_text, days: [] } : undefined;
  const by = host && ask.by_user ? (await d.query("select username from users where id = $1", [ask.by_user]))[0]?.username : undefined;
  return {
    ...base, status, toName: ask.to_name, note: p.note, timeText: ask.time_text, ideas, days,
    picked: chose ? { name: ask.name, idea: { ...chose, timeText: p.time_text }, day: day!, username: by } : undefined,
    past: day ? day < cityToday() : !ideas.some((x) => x.days.length),
  };
}

/** The invite's own link. Only the person who asked has one. */
export async function askLink(planId: string): Promise<string | undefined> {
  const [l] = await (await db()).query("select l.token from share_links l join group_plans p on p.id = l.target_id and p.owner_id = l.user_id where l.kind = 'plan' and l.active and p.id = $1", [planId]);
  return l?.token;
}

/** The date for a calendar file. Only for the two of them. */
export async function dateCalendar(planId: string, v: Viewer) {
  const a = await loadAsk(planId, v);
  if (!a?.picked || a.viewer === "open" || a.viewer === "closed") return null;
  const { idea, day, name } = a.picked;
  return { title: `${idea.title} with ${(a.viewer === "host" ? name : a.host.name) || "my date"}`, planDate: day, timeText: idea.timeText, place: [idea.title, idea.address].filter(Boolean).join(", "), note: "" };
}

// ---------- answering ----------

export interface AnswerInput { status?: unknown; name?: unknown; idea?: unknown; day?: unknown }

export async function answerAsk(planId: string, v: Viewer, input: AnswerInput): Promise<DateAsk> {
  const status = input.status;
  if (status !== "yes" && status !== "later" && status !== "no") throw new AppError(400, "Pick an answer.");
  if (!v.userId && !validKey(v.key)) throw new AppError(400, "Reload the page and try again.");
  const seen = await loadAsk(planId, v);
  if (!seen) throw new AppError(404, "This invite isn't available any more.");
  if (seen.viewer === "host") throw new AppError(400, "This is your own invite.");
  if (seen.viewer === "closed") throw new AppError(409, "This invite has already been answered.");
  if (seen.status === "off") throw new AppError(400, "This date was called off.");
  if (seen.past) throw new AppError(400, "The days on this invite have gone by.");
  const idea = status === "yes" ? seen.ideas.find((x) => x.id === input.idea) : undefined;
  if (status === "yes" && !idea) throw new AppError(400, "Pick one of the ideas.");
  if (idea && !idea.days.includes(String(input.day))) throw new AppError(400, "Pick one of the days.");

  const d = await db();
  const res = await d.transaction(async (tx) => {
    // One answer at a time, so two people with the same link can't both say yes.
    const [p] = await tx.query("select g.owner_id, u.name, u.username from group_plans g join users u on u.id = g.owner_id where g.id = $1 for update of g", [planId]);
    const [ask] = p ? await tx.query("select * from date_asks where plan_id = $1", [planId]) : [];
    if (!ask) throw new AppError(404, "This invite isn't available any more.");
    const theirs = isTheirs(ask, planId, v);
    if (ask.status === "off") throw new AppError(400, "This date was called off.");
    if (ask.status === "yes" && !theirs) throw new AppError(409, "This invite has already been answered.");
    const me = v.userId ? (await tx.query("select name, username from users where id = $1", [v.userId]))[0] : null;
    const typed = me ? me.name || me.username : clean(input.name, 40) ? cleanGuestName(input.name) : "";
    if (status === "yes" && !typed) throw new AppError(400, `Add your first name so ${p.name || p.username} knows it's you.`);
    const name = typed || (theirs ? (ask.name as string) : "");
    const stored = parsed<Stored[]>(ask.ideas);
    await tx.query("update date_asks set status = $2, by_key = $3, by_user = $4, name = $5, idea = $6, answered_at = $7 where plan_id = $1", [planId, status, v.userId ? null : hashKey(planId, v.key!), v.userId ?? null, status === "no" ? "" : name, idea?.id ?? null, now()]);
    await tx.query("update group_plans set plan_date = $2, time_text = $3, activity_id = $4, title = $5, updated_at = $6 where id = $1", [
      planId, idea ? String(input.day) : null, idea ? idea.timeText : ask.time_text, idea?.kind === "place" ? stored[idea.id].ref : null, idea ? `${p.name || p.username} and ${name}`.slice(0, 120) : askTitle(ask.to_name), now(),
    ]);
    // Members get it in their own plans and reminders. Whoever answered before with the same link comes off.
    await tx.query("delete from plan_members where plan_id = $1 and user_id <> $2 and user_id is distinct from $3", [planId, p.owner_id, v.userId ?? null]);
    if (v.userId && status === "no") await tx.query("delete from plan_members where plan_id = $1 and user_id = $2", [planId, v.userId]);
    else if (v.userId) {
      await tx.query(
        `insert into plan_members (plan_id, user_id, status, created_at, updated_at) values ($1,$2,$3,$4,$4)
         on conflict (plan_id, user_id) do update set status = excluded.status, updated_at = excluded.updated_at`,
        [planId, v.userId, status === "yes" ? "in" : "maybe", now()],
      );
    }
    return { owner: p.owner_id as string, name: name || (ask.to_name as string) || "They" };
  });
  const same = seen.viewer === "answered" && seen.status === status && (status !== "yes" || (seen.picked?.idea.id === idea?.id && seen.picked?.day === input.day));
  if (!same) {
    const who = res.name;
    await notify(res.owner, {
      kind: "plan_rsvp", url: `/plan/${planId}`,
      title: status === "yes" ? `${who} said yes` : status === "later" ? `${who} can't do those days, but would like another` : `${who} said not this time`,
      body: idea ? `${idea.title}, ${[niceDate(String(input.day)), idea.timeText].filter(Boolean).join(", ")}.` : status === "later" ? "Offer some new days. The same link still works." : "",
      dedupe: `date:${planId}:${status}:${idea?.id ?? ""}:${idea ? input.day : cityToday()}`, push: status !== "no",
    });
  }
  return (await loadAsk(planId, v))!;
}

// ---------- the sender's side ----------

async function mine(userId: string, planId: string) {
  const d = await db();
  const ask = await askRow(d, planId);
  const [p] = ask ? await d.query("select owner_id from group_plans where id = $1", [planId]) : [];
  if (!ask || p?.owner_id !== userId) throw new AppError(404, "Not found.");
  return ask;
}

/** Offer different days, before there's a yes. The link stays the same, and it can be answered again. */
export async function offerDays(userId: string, planId: string, input: { days?: unknown; timeText?: unknown }): Promise<DateAsk> {
  const ask = await mine(userId, planId);
  const days = cleanDays(input.days);
  const time = clean(input.timeText, 20);
  const timeText = minutesOf(time) === null ? "" : time;
  if (!(await readIdeas(parsed<Stored[]>(ask.ideas), days, timeText)).some((x) => x.days.length)) throw new AppError(400, "Pick at least one day that works for your ideas.");
  const d = await db();
  const done = await d.query("update date_asks set days = $2::jsonb, time_text = $3, status = 'waiting', idea = null where plan_id = $1 and status in ('waiting','later') returning by_user", [planId, JSON.stringify(days), timeText]);
  if (!done.length) throw new AppError(400, "They've already answered. Reload to see what they said.");
  await d.query("update group_plans set time_text = $2, updated_at = $3 where id = $1", [planId, timeText, now()]);
  if (done[0].by_user) await notify(done[0].by_user, { kind: "plan_change", title: "New days to pick from", body: "Have a look and pick one that works.", url: `/plan/${planId}`, dedupe: `date-days:${planId}:${days.join()}` });
  return (await loadAsk(planId, { userId }))!;
}

/** Call it off. The link then says so, and a member who said yes is told. */
export async function callOff(userId: string, planId: string): Promise<DateAsk> {
  const ask = await mine(userId, planId);
  const d = await db();
  const [p] = await d.query("select u.name, u.username from users u where u.id = $1", [userId]);
  await d.transaction(async (tx) => {
    await tx.query("update date_asks set status = 'off' where plan_id = $1", [planId]);
    await tx.query("update group_plans set plan_date = null, activity_id = null, updated_at = $2 where id = $1", [planId, now()]);
  });
  if (ask.by_user && ask.status === "yes") await notify(ask.by_user, { kind: "plan_change", title: `${p.name || p.username} called off your date`, body: "", url: `/plan/${planId}`, dedupe: `date-off:${planId}` });
  return (await loadAsk(planId, { userId }))!;
}
