// 2027 boards: goals tracked through the year, alone or with friends (supabase/053_year_boards.sql and 055_goal_tracker.sql).
// Shared words and limits are in lib/yearBoardKinds.ts.
// - Only people who said yes see a board. Someone invited sees who's on it and nothing else until they join.
// - Each person changes only their own goals. Things to do together belong to everyone on the board.
// - A goal marked only_me, and every note on progress, is for the person who wrote it. Notes on things to do together are for everyone on the board.
// - Two people who blocked each other never see each other here, even on the same board.
import crypto from "node:crypto";
import { db, newId, now, type Row, type Tx } from "./db";
import { cityToday } from "./dates";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { ensureInviteCode } from "./growth";
import { shareToGroups } from "./groupChats";
import { shareToPeople } from "./messages";
import { screenText } from "./moderationServer";
import { mutualSql, notBlockedSql } from "./nameRules";
import { notify } from "./notifications";
import { CHEERS, DEFAULT_NAME, FIRST_LOG, MAX_GOALS, MAX_LOGS, MAX_NAME, MAX_NOTE, MAX_PEOPLE, MAX_TITLE, MAX_TOGETHER, MAX_UNIT, MAX_YEAR_BOARDS, YEAR, firstName, isCheer, mondayOf, reached, yearBoardPath, yearJoinPath, type GoalKind, type MyYear, type YearBoard, type YearGoal, type YearLog, type YearPerson } from "./yearBoardKinds";

const words = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, max).trim() : "");
const person = (r: Row): YearPerson => ({ id: r.u_id, name: r.u_name || r.u_username || "Member", username: r.u_username ?? "", avatarUrl: r.u_avatar ?? undefined });
const PERSON = "u.id as u_id, u.name as u_name, u.username as u_username, u.avatar_url as u_avatar";
const newToken = () => crypto.randomBytes(9).toString("hex");
const day = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : v ? String(v).slice(0, 10) : undefined);
/** Goals this person may see: a goal kept to yourself shows only to you. */
const seen = (me: string) => `(not g.only_me or g.user_id = ${me})`;
const toGoal = (g: Row, cheers: YearGoal["cheers"] = []): YearGoal => ({
  id: g.id, userId: g.user_id, together: !!g.together, title: g.title, kind: (g.target === null ? "once" : g.kind) as GoalKind, target: g.target ?? undefined, count: g.count, unit: g.unit,
  start: g.start_at ?? undefined, byDay: day(g.by_day), onlyMe: !!g.only_me, since: day(g.made_on) ?? "", week: g.week ?? 0, doneOn: day(g.done_on),
  activity: g.a_title ? { id: g.activity_id, title: g.a_title } : undefined, cheers,
});
/** The columns toGoal reads. $n is this week's Monday. */
const GOAL = (monday: string) => `g.*, (g.created_at at time zone 'America/Toronto')::date as made_on, case when g.kind = 'week' then (select coalesce(sum(l.amount), 0)::float8 from year_logs l where l.goal_id = g.id and l.on_day >= ${monday}::date) end as week`;
const GONE = "That board isn't here any more, or you're not on it.";

async function guard<T>(fn: () => Promise<T>): Promise<T> {
  try { return await fn(); } catch (e) { throw missingTable(e) ? notSwitchedOn() : e; }
}

/** Words everyone on the board will read. Abuse is refused, and so is an insult or a slur that might be one. */
async function checked(userId: string, text: string): Promise<{ support?: string }> {
  const v = await screenText(userId, "profile", text);
  if (v.action === "hold" && (v.reason === "slur" || v.reason === "insult")) throw new AppError(400, "Please reword that. Some of those words aren't allowed here.");
  return { support: v.support };
}

/** The board, for someone who said yes to it. */
async function onBoard(tx: Tx, userId: string, id: unknown): Promise<Row> {
  const [b] = await tx.query("select b.* from year_boards b join year_people p on p.board_id = b.id and p.user_id = $2 and p.status = 'in' where b.id = $1", [String(id ?? ""), userId]);
  if (!b) throw new AppError(404, GONE);
  return b;
}
async function owned(tx: Tx, userId: string, id: unknown): Promise<Row> {
  const b = await onBoard(tx, userId, id);
  if (b.user_id !== userId) throw new AppError(403, "Only the person who made this board can do that.");
  return b;
}
const nameOf = async (userId: string) => firstName((await (await db()).query("select name from users where id = $1", [userId]))[0]?.name || "A friend");
/** The others on a board who can hear from this person. */
const others = async (boardId: string, userId: string): Promise<string[]> =>
  (await (await db()).query(`select p.user_id from year_people p where p.board_id = $1 and p.status = 'in' and p.user_id <> $2 and ${notBlockedSql("$2", "p.user_id")}`, [boardId, userId])).map((r) => r.user_id);

// ---------- your boards ----------

export async function myYear(userId: string): Promise<MyYear> {
  try {
    const d = await db();
    const rows = await d.query(
      `select b.id, b.name, b.user_id, me.status, ${PERSON.replaceAll("u.", "i.").replaceAll("u_", "i_")},
              (select count(*)::int from year_goals g where g.board_id = b.id and not (g.kind = 'week' and g.target is not null) and ${seen("$1")} and ${notBlockedSql("$1", "g.user_id")}) as total,
              (select count(*)::int from year_goals g where g.board_id = b.id and g.kind = 'week' and g.target is not null and ${seen("$1")} and ${notBlockedSql("$1", "g.user_id")}) as weekly,
              (select count(*)::int from year_goals g where g.board_id = b.id and g.done_on is not null and not (g.kind = 'week' and g.target is not null) and ${seen("$1")} and ${notBlockedSql("$1", "g.user_id")}) as done,
              (select count(*)::int from year_goals g where g.board_id = b.id and g.user_id = $1 and not g.together) as mine
         from year_people me join year_boards b on b.id = me.board_id
         left join users i on i.id = coalesce(me.invited_by, b.user_id)
        where me.user_id = $1 and b.year = $2 and (me.status = 'in' or ${notBlockedSql("$1", "coalesce(me.invited_by, b.user_id)")})
        order by me.created_at desc`,
      [userId, YEAR],
    );
    if (!rows.length) return { available: true, boards: [], invites: [], quick: [] };
    const on = new Map<string, YearPerson[]>();
    for (const r of await d.query(`select p.board_id, ${PERSON} from year_people p join users u on u.id = p.user_id where p.board_id = any($1::text[]) and p.status = 'in' and ${notBlockedSql("$2", "u.id")} order by p.created_at`, [rows.map((r) => r.id), userId]))
      on.set(r.board_id, [...(on.get(r.board_id) ?? []), person(r)]);
    const first = rows.find((r) => r.status === "in");
    const quick = first ? (await d.query(`select ${GOAL("$3")} from year_goals g where g.board_id = $1 and g.user_id = $2 and not g.together and g.done_on is null and g.target is not null order by g.created_at, g.id`, [first.id, userId, mondayOf(cityToday())])).map((g) => toGoal(g)) : [];
    return {
      available: true,
      // What still needs something this week comes first.
      quick: [...quick.filter((g) => g.kind !== "week" || g.week < g.target!), ...quick.filter((g) => g.kind === "week" && g.week >= g.target!)].slice(0, 3),
      boards: rows.filter((r) => r.status === "in").map((r) => ({ id: r.id, name: r.name, people: on.get(r.id) ?? [], done: r.done, total: r.total, weekly: r.weekly, mine: r.mine })),
      invites: rows.filter((r) => r.status === "invited").map((r) => ({ id: r.id, name: r.name, from: firstName(r.i_name || "A friend"), people: on.get(r.id) ?? [] })),
    };
  } catch (e) {
    if (missingTable(e)) return { available: false, boards: [], invites: [], quick: [] };
    throw e;
  }
}

export async function createYearBoard(userId: string, input: { name?: unknown }): Promise<{ id: string }> {
  const name = words(input.name, MAX_NAME) || DEFAULT_NAME;
  await checked(userId, name);
  return guard(async () => (await db()).transaction(async (tx) => {
    const [{ n }] = await tx.query("select count(*)::int as n from year_boards where user_id = $1", [userId]);
    if (n >= MAX_YEAR_BOARDS) throw new AppError(400, `You can start up to ${MAX_YEAR_BOARDS} of these.`);
    const id = newId("yb");
    await tx.query("insert into year_boards (id, user_id, year, name, token, created_at) values ($1,$2,$3,$4,$5,$6)", [id, userId, YEAR, name, newToken(), now()]);
    await tx.query("insert into year_people (board_id, user_id, status, created_at) values ($1,$2,'in',$3)", [id, userId, now()]);
    return { id };
  }));
}

export async function getYearBoard(userId: string, id: string): Promise<YearBoard> {
  return guard(async () => {
    const d = await db();
    const b = await onBoard(d, userId, id);
    const [people, goals, cheers, code] = await Promise.all([
      d.query(`select p.status, ${PERSON} from year_people p join users u on u.id = p.user_id where p.board_id = $1 and ${notBlockedSql("$2", "u.id")} order by p.created_at, u.id`, [id, userId]),
      d.query(
        `select ${GOAL("$3")}, a.title as a_title from year_goals g left join activities a on a.id = g.activity_id and a.status = 'published'
          where g.board_id = $1 and ${seen("$2")} and ${notBlockedSql("$2", "g.user_id")} order by g.created_at, g.id`,
        [id, userId, mondayOf(cityToday())],
      ),
      d.query(`select c.* from year_cheers c join year_goals g on g.id = c.goal_id where g.board_id = $1 and ${notBlockedSql("$2", "c.user_id")} order by c.created_at`, [id, userId]),
      ensureInviteCode(userId),
    ]);
    const by = new Map<string, YearGoal["cheers"]>();
    for (const c of cheers) if (isCheer(c.word)) by.set(c.goal_id, [...(by.get(c.goal_id) ?? []), { userId: c.user_id, word: c.word }]);
    return {
      id: b.id, name: b.name, ownerId: b.user_id,
      people: people.filter((r) => r.status === "in").map(person),
      waiting: people.filter((r) => r.status === "invited").map(person),
      goals: goals.map((g) => toGoal(g, by.get(g.id))),
      link: b.link_on ? yearJoinPath(b.token, code) : null,
    };
  });
}

/** Rename it, or turn its invite link on or off. Turning it on again makes a new link, so the old one stays dead. */
export async function changeYearBoard(userId: string, id: string, input: { name?: unknown; link?: unknown }): Promise<YearBoard> {
  await guard(async () => {
    const d = await db();
    const b = await owned(d, userId, id);
    if (input.name !== undefined) {
      const name = words(input.name, MAX_NAME);
      if (!name) throw new AppError(400, "Give the board a name.");
      await checked(userId, name);
      await d.query("update year_boards set name = $2 where id = $1", [id, name]);
    }
    if (typeof input.link === "boolean" && input.link !== b.link_on) await d.query("update year_boards set link_on = $2, token = $3 where id = $1", [id, input.link, input.link ? newToken() : b.token]);
  });
  return getYearBoard(userId, id);
}

export async function deleteYearBoard(userId: string, id: string): Promise<{ ok: true }> {
  return guard(async () => {
    const d = await db();
    await owned(d, userId, id);
    await d.query("delete from year_boards where id = $1", [id]);
    return { ok: true };
  });
}

// ---------- who's on it ----------

export interface YearPreview { id: string; name: string; people: YearPerson[]; from: YearPerson; goals: number; joined: boolean; full: boolean }

/** What an invite link shows before joining: whose board it is and who's on it. Never anyone's goals. */
export async function yearPreview(token: string, viewer: string | null, ref?: string): Promise<YearPreview | null> {
  if (!/^[a-f0-9]{18}$/.test(token)) return null;
  try {
    const d = await db();
    const [b] = await d.query("select b.* from year_boards b join users u on u.id = b.user_id where b.token = $1 and b.link_on and u.suspended_at is null", [token]);
    if (!b) return null;
    if (viewer && (await d.query(`select 1 where not ${notBlockedSql("$1", "$2")}`, [viewer, b.user_id])).length) return null;
    const rows = await d.query(`select u.invite_code, ${PERSON} from year_people p join users u on u.id = p.user_id where p.board_id = $1 and p.status = 'in' and ${notBlockedSql("$2", "u.id")} order by p.created_at, u.id`, [b.id, viewer ?? "guest"]);
    const [{ n }] = await d.query("select count(*)::int as n from year_goals where board_id = $1 and not only_me", [b.id]);
    const from = rows.find((r) => ref && r.invite_code === ref) ?? rows.find((r) => r.u_id === b.user_id) ?? rows[0];
    if (!from) return null;
    return { id: b.id, name: b.name, people: rows.map(person), from: person(from), goals: n, joined: rows.some((r) => r.u_id === viewer), full: rows.length >= MAX_PEOPLE };
  } catch (e) {
    if (missingTable(e)) return null;
    throw e;
  }
}

/** The same, for someone a friend put on the list who hasn't answered yet. */
export async function yearInvite(userId: string, id: string) {
  return (await myYear(userId)).invites.find((i) => i.id === id) ?? null;
}

async function putOn(userId: string, b: Row): Promise<{ id: string }> {
  const fresh = await (await db()).transaction(async (tx) => {
    // One at a time, so two people can't both take the last spot.
    await tx.query("select id from year_boards where id = $1 for update", [b.id]);
    const [have] = await tx.query("select status from year_people where board_id = $1 and user_id = $2", [b.id, userId]);
    if (have?.status === "in") return false;
    const [{ n }] = await tx.query("select count(*)::int as n from year_people where board_id = $1 and status = 'in'", [b.id]);
    if (n >= MAX_PEOPLE) throw new AppError(400, `This board is full. It fits ${MAX_PEOPLE} people.`);
    await tx.query("insert into year_people (board_id, user_id, status, created_at) values ($1,$2,'in',$3) on conflict (board_id, user_id) do update set status = 'in', created_at = excluded.created_at", [b.id, userId, now()]);
    return true;
  });
  if (fresh) {
    const me = await nameOf(userId);
    for (const o of await others(b.id, userId)) await notify(o, { kind: "year_news", title: `${me} joined ${b.name}`, body: "See what they're up for this year, and cheer them on.", url: yearBoardPath(b.id), dedupe: `yearjoin:${b.id}:${userId}` });
  }
  return { id: b.id };
}

export async function joinYearBoard(userId: string, token: unknown): Promise<{ id: string }> {
  return guard(async () => {
    const p = await yearPreview(String(token ?? ""), userId);
    if (!p) throw new AppError(404, "This link doesn't work any more. Ask your friend for a new one.");
    return putOn(userId, { id: p.id, name: p.name });
  });
}

/** Say yes or no to a friend's invite. No is quiet: nobody is told. */
export async function answerYearInvite(userId: string, id: string, yes: boolean): Promise<{ id: string }> {
  return guard(async () => {
    const d = await db();
    const invite = await yearInvite(userId, id);
    if (!invite) throw new AppError(404, "That invite isn't here any more.");
    if (yes) return putOn(userId, invite);
    await d.query("delete from year_people where board_id = $1 and user_id = $2 and status = 'invited'", [id, userId]);
    return { id };
  });
}

export interface YearInvited { invited: string[]; groups: string[]; messaged: string[]; failed: string[] }

/**
 * Ask people: friends get an invite they answer on the board's page, a group chat gets the board posted in it,
 * and anyone else gets it as a message. Nobody is put on a board without saying yes.
 */
export async function inviteToYear(userId: string, id: string, who: { people?: unknown; groups?: unknown }): Promise<YearInvited> {
  const strings = (v: unknown, max: number) => [...new Set((Array.isArray(v) ? v : []).filter((x): x is string => typeof x === "string" && !!x))].slice(0, max);
  const names = strings(who.people, 30).map((n) => n.toLowerCase().replace(/^@/, "")), groups = strings(who.groups, 10);
  if (!names.length && !groups.length) throw new AppError(400, "Pick who to invite.");
  return guard(async () => {
    const d = await db();
    const b = await onBoard(d, userId, id);
    const out: YearInvited = { invited: [], groups: [], messaged: [], failed: [] };
    const rows = names.length ? await d.query(
      `select u.id, u.name, u.username, ${mutualSql("$1", "u.id")} as friend, p.status from users u left join year_people p on p.board_id = $3 and p.user_id = u.id
        where u.username = any($2::text[]) and u.id <> $1 and u.suspended_at is null and ${notBlockedSql("$1", "u.id")}`, [userId, names, id]) : [];
    const me = await nameOf(userId);
    for (const r of rows.filter((x) => x.friend && !x.status)) {
      await d.query("insert into year_people (board_id, user_id, status, invited_by, created_at) values ($1,$2,'invited',$3,$4) on conflict do nothing", [id, r.id, userId, now()]);
      await notify(r.id, { kind: "year_invite", title: `${me} invited you to ${b.name}`, body: "Add your goals and things to try, and cheer each other on through the year.", url: yearBoardPath(id), dedupe: `yearinvite:${id}` });
      out.invited.push(r.name || r.username);
    }
    const rest = rows.filter((x) => !x.friend && x.status !== "in");
    if ((groups.length || rest.length) && !b.link_on) throw new AppError(400, "This board's invite link is off, so only friends can be invited. The person who made it can turn it back on.");
    const share = { kind: "year", id };
    if (rest.length) {
      const sent = await shareToPeople(userId, rest.map((r) => r.username), share);
      out.messaged = rest.filter((r) => sent.sent.includes(r.username)).map((r) => r.name || r.username);
      out.failed.push(...sent.failed.map((f) => `@${f.username}: ${f.error}`));
    }
    for (const g of groups) {
      const r = await shareToGroups(userId, [g], share);
      if (r.sent) out.groups.push((await d.query("select title from group_chats where id = $1", [g]))[0]?.title || "your group chat");
      out.failed.push(...r.failed);
    }
    out.failed.push(...names.filter((n) => !rows.some((r) => r.username === n)).map((n) => `@${n} wasn't found.`));
    return out;
  });
}

/** Leave, or (for the person who made it) take someone off. Their own list goes with them; things to do together stay. */
export async function leaveYearBoard(userId: string, id: string, whoId?: unknown): Promise<{ ok: true }> {
  return guard(async () => (await db()).transaction(async (tx) => {
    const who = typeof whoId === "string" && whoId ? whoId : userId;
    const b = who === userId ? await onBoard(tx, userId, id) : await owned(tx, userId, id);
    await tx.query("delete from year_cheers c using year_goals g where g.id = c.goal_id and g.board_id = $1 and c.user_id = $2", [id, who]);
    await tx.query("delete from year_goals where board_id = $1 and user_id = $2 and not together", [id, who]);
    // What they added to things to do together still counts, but their notes go.
    await tx.query("delete from year_logs l using year_goals g where g.id = l.goal_id and g.board_id = $1 and l.user_id = $2", [id, who]);
    await tx.query("delete from year_people where board_id = $1 and user_id = $2", [id, who]);
    if (b.user_id === who) await passOn(tx, id);
    return { ok: true } as const;
  }));
}

/** The person who made it left: whoever has been on it longest looks after it. With nobody left, it goes. */
async function passOn(tx: Tx, id: string) {
  const [next] = await tx.query("select user_id from year_people where board_id = $1 and status = 'in' order by created_at, user_id limit 1", [id]);
  if (!next) { await tx.query("delete from year_boards where id = $1", [id]); return; }
  await tx.query("update year_boards set user_id = $2 where id = $1", [id, next.user_id]);
  await tx.query("update year_goals set user_id = $2 where board_id = $1 and together and user_id not in (select user_id from year_people where board_id = $1 and status = 'in')", [id, next.user_id]);
}

/** While an account is being deleted: friends keep the boards, and the things they were going to do together. */
export async function passOnYearBoards(tx: Tx, userId: string) {
  // Asked first, because a missing table would undo everything else in this save.
  const [{ t }] = await tx.query("select to_regclass('year_people')::text as t");
  if (!t) return;
  for (const r of await tx.query("select p.board_id, b.user_id from year_people p join year_boards b on b.id = p.board_id where p.user_id = $1 and p.status = 'in'", [userId])) {
    await tx.query("delete from year_people where board_id = $1 and user_id = $2", [r.board_id, userId]);
    if (r.user_id === userId) await passOn(tx, r.board_id);
    else await tx.query("update year_goals set user_id = $3 where board_id = $1 and user_id = $2 and together", [r.board_id, userId, r.user_id]);
  }
}

// ---------- goals ----------

const MOST = 100_000_000;
const number = (v: unknown): number | null => {
  const n = typeof v === "number" || (typeof v === "string" && v.trim()) ? Math.round(Number(v) * 100) / 100 : NaN;
  return Number.isFinite(n) ? n : null;
};
const dayIn = (v: unknown): string | null => (typeof v === "string" && /^\d{4}-\d{2}-\d{2}$/.test(v) && !Number.isNaN(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v ? v : null);

interface Shape { kind: "total" | "week" | "reach"; target: number | null; unit: string; start: number | null; byDay: string | null; onlyMe: boolean }
/** How a goal is tracked, from what someone sent. Anything left out stays as it was. */
function shapeOf(input: Record<string, unknown>, was: Shape = { kind: "total", target: null, unit: "", start: null, byDay: null, onlyMe: false }): Shape {
  const byDay = input.byDay === undefined ? was.byDay : dayIn(input.byDay);
  if (byDay && input.byDay !== undefined && (byDay < FIRST_LOG || byDay > `${YEAR}-12-31`)) throw new AppError(400, `Pick a day in ${YEAR}.`);
  const onlyMe = typeof input.onlyMe === "boolean" ? input.onlyMe : was.onlyMe;
  const unit = input.unit === undefined ? was.unit : words(input.unit, MAX_UNIT);
  const target = input.target === undefined ? was.target : number(input.target);
  const kind = input.kind === "week" || input.kind === "reach" || input.kind === "total" ? input.kind : input.kind === "once" ? "once" : was.kind;
  if (kind === "once" || target === null) {
    if (input.kind !== undefined && input.kind !== "once") throw new AppError(400, "Type the number you're going for.");
    return { kind: "total", target: null, unit: "", start: null, byDay, onlyMe };
  }
  if (target > MOST) throw new AppError(400, "That number is too big.");
  if (kind === "week") {
    if (!Number.isInteger(target) || target < 1 || target > 50) throw new AppError(400, "Pick how many times a week, from 1 to 50.");
    return { kind, target, unit: "", start: null, byDay, onlyMe };
  }
  if (kind === "reach") {
    const start = input.start === undefined ? was.start : number(input.start);
    if (start === null || start < 0 || start > MOST || target < 0) throw new AppError(400, "Type where you're starting from.");
    if (start === target) throw new AppError(400, "The number you're going for needs to be different from where you start.");
    return { kind, target, unit, start, byDay, onlyMe };
  }
  if (target <= 0) throw new AppError(400, "Type the number you're going for.");
  return { kind, target, unit, start: null, byDay, onlyMe };
}

/** Add to your own list, or to the things to do together. */
export async function addYearGoals(userId: string, id: string, input: { goals?: unknown; together?: unknown }): Promise<{ board: YearBoard; support?: string }> {
  const together = input.together === true;
  const list = (Array.isArray(input.goals) ? input.goals : []).slice(0, MAX_GOALS)
    .map((g) => ({ title: words(g?.title, MAX_TITLE), shape: shapeOf({ ...g, ...(together ? { onlyMe: false } : {}) }), activityId: typeof g?.activityId === "string" ? g.activityId : null })).filter((g) => g.title);
  if (!list.length) throw new AppError(400, "Write something first.");
  const said = await checked(userId, list.map((g) => `${g.title} ${g.shape.unit}`.trim()).join("\n"));
  await guard(async () => (await db()).transaction(async (tx) => {
    await onBoard(tx, userId, id);
    const have = await tx.query(`select lower(title) as t from year_goals where board_id = $1 and ${together ? "together" : "not together and user_id = $2"}`, together ? [id] : [id, userId]);
    const seen = new Set(have.map((r) => r.t as string));
    const fresh = list.filter((g) => !seen.has(g.title.toLowerCase()) && seen.add(g.title.toLowerCase()));
    const max = together ? MAX_TOGETHER : MAX_GOALS;
    if (have.length + fresh.length > max) throw new AppError(400, `A list holds up to ${max} things. Take something off first.`);
    const known = new Set((await tx.query("select id from activities where id = any($1::text[]) and status = 'published'", [fresh.map((g) => g.activityId).filter(Boolean)])).map((r) => r.id));
    const at = Date.now();
    for (const [n, g] of fresh.entries()) {
      const goalId = newId("yg"), when = new Date(at + n).toISOString(); // in the order they were given
      await tx.query("insert into year_goals (id, board_id, user_id, together, title, target, activity_id, created_at, kind, unit, start_at, by_day, only_me, count) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)",
        [goalId, id, userId, together, g.title, g.shape.target, g.activityId && known.has(g.activityId) ? g.activityId : null, when, g.shape.kind, g.shape.unit, g.shape.start, g.shape.byDay, g.shape.onlyMe, g.shape.start ?? 0]);
      // Whoever suggests doing something together is in.
      if (together) await tx.query("insert into year_cheers (goal_id, user_id, word, created_at) values ($1,$2,'in',$3)", [goalId, userId, when]);
    }
  }));
  return { board: await getYearBoard(userId, id), ...said };
}

/** Start a list on this board with the one from another of your boards. Counts start again from zero, and numbers to reach start from where they are now. */
export async function bringMyList(userId: string, id: string, from: unknown) {
  const goals = (await getYearBoard(userId, String(from ?? ""))).goals.filter((g) => g.userId === userId && !g.together);
  return addYearGoals(userId, id, { goals: goals.map((g) => ({ title: g.title, kind: g.kind, target: g.target, unit: g.unit, start: g.kind === "reach" ? g.count : undefined, byDay: g.byDay, onlyMe: g.onlyMe, activityId: g.activity?.id })) });
}

/** A goal this person may change: their own, or anything to do together. */
async function mayChange(tx: Tx, userId: string, goalId: string): Promise<Row> {
  const [g] = await tx.query(
    `select g.*, b.name as b_name from year_goals g join year_boards b on b.id = g.board_id join year_people p on p.board_id = g.board_id and p.user_id = $2 and p.status = 'in'
      where g.id = $1 and ${seen("$2")} and ${notBlockedSql("$2", "g.user_id")} for update of g`, [goalId, userId]);
  if (!g) throw new AppError(404, "That isn't on the board any more.");
  if (!g.together && g.user_id !== userId) throw new AppError(403, "Only they can change their own goals. You can cheer them on.");
  return g;
}

/** One note a day for each person, so a busy afternoon of ticking things off isn't ten alerts. Nobody hears about a goal kept private. */
async function tellFinished(userId: string, g: { id: string; board_id: string; b_name: string; title: string; only_me: boolean }) {
  if (g.only_me) return;
  const me = await nameOf(userId);
  for (const o of await others(g.board_id, userId)) await notify(o, { kind: "year_news", title: `${me} finished something on ${g.b_name}`, body: g.title, url: `${yearBoardPath(g.board_id)}#${g.id}`, dedupe: `yeardone:${g.board_id}:${userId}:${cityToday()}` });
}

/** Reword it, change how it's tracked, or tick it off. Progress is added with logYearGoal. */
export async function changeYearGoal(userId: string, goalId: string, input: Record<string, unknown>): Promise<{ board: YearBoard; support?: string }> {
  const title = input.title === undefined ? null : words(input.title, MAX_TITLE);
  if (title === "") throw new AppError(400, "Write something first.");
  const text = [title, input.unit === undefined ? "" : words(input.unit, MAX_UNIT)].filter(Boolean).join(" ");
  const said = text ? await checked(userId, text) : {};
  const g = await guard(async () => (await db()).transaction(async (tx) => {
    const was: Row = await mayChange(tx, userId, goalId);
    const old: Shape = { kind: was.kind, target: was.target, unit: was.unit, start: was.start_at, byDay: day(was.by_day) ?? null, onlyMe: !!was.only_me };
    const to = shapeOf(was.together ? { ...input, onlyMe: false } : input, old);
    let count = was.count as number;
    // A sum and a latest number aren't the same thing, so changing between them works the count out again.
    if (to.kind !== old.kind || to.start !== old.start) count = await countOf(tx, goalId, to);
    const now = { kind: to.kind, target: to.target ?? undefined, count, start: to.start ?? undefined }, before = { kind: old.kind, target: old.target ?? undefined, count: was.count as number, start: old.start ?? undefined };
    let done = !!was.done_on;
    if (typeof input.done === "boolean") done = input.done && !(to.kind === "week" && to.target !== null);
    else if (to.kind === "week" && to.target !== null) done = false;
    else if (reached(now)) done = true;
    else if (reached(before)) done = false;
    await tx.query("update year_goals set title = $2, target = $3, count = $4, done_on = $5, kind = $6, unit = $7, start_at = $8, by_day = $9, only_me = $10 where id = $1",
      [goalId, title ?? was.title, to.target, count, done ? day(was.done_on) ?? cityToday() : null, to.kind, to.unit, to.start, to.byDay, to.onlyMe]);
    return { id: goalId, board_id: was.board_id as string, b_name: was.b_name as string, title: (title ?? was.title) as string, only_me: to.onlyMe, finished: done && !was.done_on };
  }));
  if (g.finished) await tellFinished(userId, g);
  return { board: await getYearBoard(userId, g.board_id), ...said };
}

/** What a goal's count is, from everything added to it. */
async function countOf(tx: Tx, goalId: string, g: { kind: string; start: number | null }): Promise<number> {
  if (g.kind === "reach") return (await tx.query("select amount from year_logs where goal_id = $1 order by on_day desc, created_at desc, id desc limit 1", [goalId]))[0]?.amount ?? g.start ?? 0;
  return Math.max(0, Math.round((await tx.query("select coalesce(sum(amount), 0)::float8 as n from year_logs where goal_id = $1", [goalId]))[0].n * 100) / 100);
}

/** Add progress: some more of a total, one more time this week, or the latest number. */
export async function logYearGoal(userId: string, goalId: string, input: { amount?: unknown; day?: unknown; note?: unknown }): Promise<{ board: YearBoard; support?: string }> {
  const today = cityToday(), on = input.day === undefined ? today : dayIn(input.day);
  if (!on || on > today || on < FIRST_LOG) throw new AppError(400, "Pick a day from December 2026 up to today.");
  const note = words(input.note, MAX_NOTE), said = note ? await checked(userId, note) : {};
  const g = await guard(async () => (await db()).transaction(async (tx) => {
    const was: Row = await mayChange(tx, userId, goalId);
    if (was.target === null) throw new AppError(400, "This one is just done or not done. Change how it's tracked to add progress.");
    const amount = number(input.amount ?? (was.kind === "reach" ? null : 1));
    if (amount === null || amount > MOST || (was.kind === "reach" ? amount < 0 : amount <= 0)) throw new AppError(400, "Type a number.");
    if (was.kind === "week" && (!Number.isInteger(amount) || amount > 50)) throw new AppError(400, "Type how many times, in whole numbers.");
    const [{ n }] = await tx.query("select count(*)::int as n from year_logs where goal_id = $1", [goalId]);
    if (n >= MAX_LOGS) throw new AppError(400, `A goal holds up to ${MAX_LOGS} entries.`);
    await tx.query("insert into year_logs (id, goal_id, user_id, on_day, amount, note, created_at) values ($1,$2,$3,$4,$5,$6,$7)", [newId("yl"), goalId, userId, on, amount, note, now()]);
    // Added to the count and not summed again, so what someone who left had added still counts.
    const count = was.kind === "reach" ? await countOf(tx, goalId, { kind: "reach", start: was.start_at }) : Math.round((was.count + amount) * 100) / 100;
    const done = !!was.done_on || reached({ kind: was.kind, target: was.target, count, start: was.start_at ?? undefined });
    await tx.query("update year_goals set count = $2, done_on = $3 where id = $1", [goalId, count, done ? day(was.done_on) ?? on : null]);
    return { id: goalId, board_id: was.board_id as string, b_name: was.b_name as string, title: was.title as string, only_me: !!was.only_me, finished: done && !was.done_on };
  }));
  if (g.finished) await tellFinished(userId, g);
  return { board: await getYearBoard(userId, g.board_id), ...said };
}

/** Take back something you added. */
export async function removeYearLog(userId: string, goalId: string, logId: string): Promise<{ board: YearBoard }> {
  const boardId = await guard(async () => (await db()).transaction(async (tx) => {
    const was: Row = await mayChange(tx, userId, goalId);
    const [l] = await tx.query("delete from year_logs where id = $1 and goal_id = $2 and user_id = $3 returning amount", [logId, goalId, userId]);
    if (!l) throw new AppError(404, "That's already gone.");
    const count = was.kind === "reach" ? await countOf(tx, goalId, { kind: "reach", start: was.start_at }) : Math.max(0, Math.round((was.count - l.amount) * 100) / 100);
    const shape = { kind: was.kind as GoalKind, target: was.target ?? undefined, start: was.start_at ?? undefined };
    // Ticked off by hand stays ticked off. Finished by the count goes back to open.
    const done = !!was.done_on && !(reached({ ...shape, count: was.count }) && !reached({ ...shape, count }));
    await tx.query("update year_goals set count = $2, done_on = $3 where id = $1", [goalId, count, done ? day(was.done_on) : null]);
    return was.board_id as string;
  }));
  return { board: await getYearBoard(userId, boardId) };
}

/** Everything added to a goal, newest first: your own, or something to do together. */
export async function yearLogs(userId: string, goalId: string): Promise<{ logs: YearLog[] }> {
  return guard(async () => {
    const d = await db();
    const [g] = await d.query("select g.id from year_goals g join year_people p on p.board_id = g.board_id and p.user_id = $2 and p.status = 'in' where g.id = $1 and (g.together or g.user_id = $2)", [goalId, userId]);
    if (!g) throw new AppError(404, "That isn't on the board any more.");
    const rows = await d.query(`select l.* from year_logs l where l.goal_id = $1 and ${notBlockedSql("$2", "l.user_id")} order by l.on_day desc, l.created_at desc, l.id desc`, [goalId, userId]);
    return { logs: rows.map((l) => ({ id: l.id, userId: l.user_id, day: day(l.on_day)!, amount: l.amount, note: l.note })) };
  });
}

export async function removeYearGoal(userId: string, goalId: string): Promise<{ board: YearBoard }> {
  const boardId = await guard(async () => (await db()).transaction(async (tx) => {
    const g = await mayChange(tx, userId, goalId);
    await tx.query("delete from year_goals where id = $1", [goalId]);
    return g.board_id as string;
  }));
  return { board: await getYearBoard(userId, boardId) };
}

/** Cheer someone on, change what the cheer says, or take it back (word: null). */
export async function cheerYearGoal(userId: string, goalId: string, word: unknown): Promise<{ board: YearBoard }> {
  if (word !== null && !isCheer(word)) throw new AppError(400, "Pick one of the cheers.");
  const boardId = await guard(async () => {
    const d = await db();
    const [g] = await d.query(
      `select g.*, b.name as b_name from year_goals g join year_boards b on b.id = g.board_id join year_people p on p.board_id = g.board_id and p.user_id = $2 and p.status = 'in'
        where g.id = $1 and ${seen("$2")} and ${notBlockedSql("$2", "g.user_id")}`, [goalId, userId]);
    if (!g) throw new AppError(404, "That isn't on the board any more.");
    if (word === null) {
      await d.query("delete from year_cheers where goal_id = $1 and user_id = $2", [goalId, userId]);
      return g.board_id as string;
    }
    if (g.together !== (word === "in")) throw new AppError(400, "Pick one of the cheers.");
    if (!g.together && g.user_id === userId) throw new AppError(400, "That one's yours. Your friends can cheer you on.");
    await d.query("insert into year_cheers (goal_id, user_id, word, created_at) values ($1,$2,$3,$4) on conflict (goal_id, user_id) do update set word = excluded.word", [goalId, userId, word, now()]);
    if (g.user_id !== userId) {
      const me = await nameOf(userId);
      await notify(g.user_id, { kind: "year_news", title: g.together ? `${me} is in` : `${me} cheered you on`, body: g.together ? g.title : `${CHEERS[word]}: ${g.title}`, url: `${yearBoardPath(g.board_id)}#${goalId}`, dedupe: `yearcheer:${g.board_id}:${userId}:${g.together ? goalId : cityToday()}` });
    }
    return g.board_id as string;
  });
  return { board: await getYearBoard(userId, boardId) };
}

/** Once a month, how your own list is going. Only for someone with something still to do. */
export async function yearNotice(userId: string, today: string): Promise<boolean> {
  const [y, m, d] = today.split("-").map(Number);
  if (y !== YEAR || m < 2 || d > 3) return false;
  try {
    const [r] = await (await db()).query(
      `select g.board_id, b.name, count(*) filter (where g.target is null or g.kind <> 'week')::int as total, count(g.done_on)::int as done from year_goals g join year_boards b on b.id = g.board_id
        where g.user_id = $1 and not g.together and b.year = $2 group by g.board_id, b.name having count(*) > count(g.done_on) order by count(*) desc limit 1`,
      [userId, YEAR],
    );
    if (!r) return false;
    const month = new Date(`${today}T12:00:00Z`).toLocaleDateString("en-CA", { month: "long", timeZone: "UTC" });
    return notify(userId, { kind: "year_news", title: `${month} check-in: ${r.name}`, body: r.total ? `${r.done} of ${r.total} on your list done. Add your progress, or tick something off.` : "See how your goals are going, and add anything you missed.", url: yearBoardPath(r.board_id), dedupe: `yearmonth:${today.slice(0, 7)}` });
  } catch (e) {
    if (missingTable(e)) return false;
    throw e;
  }
}

export async function exportYear(userId: string) {
  try {
    const d = await db();
    return {
      boards: await d.query("select b.name, b.year, p.status, p.created_at as at from year_people p join year_boards b on b.id = p.board_id where p.user_id = $1", [userId]),
      goals: await d.query("select b.name as board, g.title, g.together, g.target, g.count, g.kind, g.unit, g.start_at, g.by_day, g.only_me, g.done_on, g.created_at from year_goals g join year_boards b on b.id = g.board_id where g.user_id = $1 order by g.created_at", [userId]),
      progress: await d.query("select g.title, l.on_day, l.amount, l.note from year_logs l join year_goals g on g.id = l.goal_id where l.user_id = $1 order by l.on_day, l.created_at", [userId]),
      cheers: await d.query("select g.title, c.word, c.created_at from year_cheers c join year_goals g on g.id = c.goal_id where c.user_id = $1", [userId]),
    };
  } catch (e) {
    if (missingTable(e)) return null;
    throw e;
  }
}
