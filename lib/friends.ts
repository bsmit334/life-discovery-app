// Doing things with friends: plans with a "who's in" list, and shared boards a few friends fill
// together. Friends are people who follow each other. You can only invite friends (or, from a
// shared board, that board's members) so nobody gets invites from strangers. Anyone else joins
// with the plan's or board's private invite link.
import { TODAY_SQL } from "./dates";
import crypto from "node:crypto";
import { db, newId, now, type Tx } from "./db";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { toProfile } from "./repo";
import { notify, niceDate } from "./notifications";
import { askStates, exportAsks, type AskState } from "./dateAskStore";
import { dropOtherDays, exportNightVotes, loadNight } from "./planStops";
import type { Night } from "./nightKinds";
import { itemPath, pageItem } from "./pages";
import { timeRange, whenLabel } from "./pageKinds";
import { listed } from "./listed";
import type { Media, Profile } from "./types";

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const text = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const code = () => crypto.randomBytes(9).toString("base64url");
const dateOnly = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : v ? String(v).slice(0, 10) : undefined);
const sameCode = (a: string | undefined, b: string) => !!a && a.length === b.length && crypto.timingSafeEqual(Buffer.from(a), Buffer.from(b));

/** Run a query that needs the 008 tables; turn "table missing" into a friendly 503. */
async function guard<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (missingTable(e)) throw notSwitchedOn();
    throw e;
  }
}

async function nameOf(tx: Tx, userId: string): Promise<string> {
  const [u] = await tx.query("select name, username from users where id = $1", [userId]);
  return u?.name || u?.username || "A friend";
}

// ---------- friends ----------

/** People who follow you and whom you follow back. */
export async function listFriends(userId: string): Promise<Profile[]> {
  const rows = await (await db()).query(
    `select u.* from follows a join follows b on b.follower_id = a.followee_id and b.followee_id = a.follower_id
       join users u on u.id = a.followee_id
      where a.follower_id = $1 and u.username is not null
      order by u.name limit 500`,
    [userId],
  );
  return rows.map(toProfile);
}

async function friendIds(tx: Tx, userId: string, usernames: unknown, extraAllowed: Set<string> = new Set()): Promise<string[]> {
  const names = [...new Set((Array.isArray(usernames) ? usernames : []).filter((n): n is string => typeof n === "string").map((n) => n.toLowerCase().replace(/^@/, "")))].slice(0, 30);
  if (!names.length) return [];
  const rows = await tx.query(
    `select u.id, exists(select 1 from follows a join follows b on b.follower_id = a.followee_id and b.followee_id = a.follower_id
                          where a.follower_id = $1 and a.followee_id = u.id) as friend
       from users u where u.username = any($2::text[])`,
    [userId, names],
  );
  const bad = rows.filter((r) => !r.friend && !extraAllowed.has(r.id));
  if (bad.length || rows.length < names.length) throw new AppError(400, "You can only invite friends (people you follow who follow you back). Share the invite link with anyone else.");
  return rows.map((r) => r.id).filter((id) => id !== userId);
}

// ---------- plans with friends ----------

export type RsvpStatus = "invited" | "in" | "maybe" | "out";
export interface PlanMember extends Profile { status: RsvpStatus; isOwner: boolean }
export interface GroupPlan {
  id: string;
  ownerId: string;
  activityId?: string;
  title: string;
  planDate?: string;
  timeText: string;
  note: string;
  inviteCode?: string; // members only
  members: PlanMember[];
  myStatus?: RsvpStatus;
  /** The game or event this plan was made from. */
  pageItem?: PlanPageItem;
  createdAt: string;
  /** The stops of a night out, with spots to vote on (lib/planStops.ts). Empty for a simple plan. */
  night: Night;
}
export interface PlanPageItem { id: string; title: string; from: string; url: string; when: string; venue: string; cancelled: boolean; moved: boolean }

async function planRow(tx: Tx, planId: string) {
  const [p] = await tx.query("select * from group_plans where id = $1", [planId]);
  if (!p) throw new AppError(404, "Plan not found.");
  return p;
}

async function memberStatus(tx: Tx, planId: string, userId: string): Promise<RsvpStatus | undefined> {
  const [m] = await tx.query("select status from plan_members where plan_id = $1 and user_id = $2", [planId, userId]);
  return m?.status;
}

async function planView(tx: Tx, p: Record<string, any>, viewerId: string): Promise<GroupPlan> {
  const members = await tx.query(
    `select u.*, m.status from plan_members m join users u on u.id = m.user_id where m.plan_id = $1
      order by case m.status when 'in' then 0 when 'maybe' then 1 when 'invited' then 2 else 3 end, m.created_at`,
    [p.id],
  );
  const mine = members.find((m) => m.id === viewerId);
  const from = p.page_item_id ? await pageItem(p.page_item_id, viewerId, tx) : null;
  return {
    id: p.id, ownerId: p.owner_id, activityId: p.activity_id ?? undefined, title: p.title, planDate: dateOnly(p.plan_date), timeText: p.time_text, note: p.note,
    inviteCode: mine ? p.invite_code : undefined,
    members: members.map((m) => ({ ...toProfile(m), status: m.status, isOwner: m.id === p.owner_id })),
    pageItem: from ? {
      id: from.item.id, title: from.item.title, from: from.owner.name, url: itemPath(from.owner, from.item.id), when: whenLabel(from.item), venue: from.item.venue,
      cancelled: from.item.status === "cancelled",
      // The date is the plan's own, so say when it no longer matches the schedule.
      moved: !!from.item.date && !!p.plan_date && from.item.date !== dateOnly(p.plan_date),
    } : undefined,
    myStatus: mine?.status, createdAt: new Date(p.created_at).toISOString(),
    night: await loadNight(p.id, viewerId, !!mine, p.owner_id),
  };
}

export async function createPlan(
  userId: string,
  input: { activityId?: string; title?: string; planDate?: string; timeText?: string; note?: string; invite?: string[]; fromBoardId?: string; pageItemId?: string; /** People who swiped a stack together already agreed to plan with each other. */ fromStackId?: string },
): Promise<GroupPlan> {
  return guard(() => (async () => {
    const d = await db();
    const out = await d.transaction(async (tx) => {
      let title = text(input.title, 120);
      let activityId: string | null = null;
      if (input.activityId) {
        const [a] = await tx.query("select id, title from activities where id = $1 and status = 'published'", [input.activityId]);
        if (!a) throw new AppError(404, "Activity not found.");
        activityId = a.id;
        title ||= a.title;
      }
      // From a business page: the game or event fills in the name, day, time and place.
      const from = input.pageItemId ? await pageItem(String(input.pageItemId), userId, tx) : null;
      if (input.pageItemId && !from) throw new AppError(404, "That isn't available any more.");
      if (from?.item.status === "cancelled") throw new AppError(400, "That's been cancelled.");
      if (from) {
        title ||= `${from.owner.name}: ${from.item.title}`.slice(0, 120);
        activityId ??= from.item.activityId ?? null;
      }
      if (!title) throw new AppError(400, "Give the plan a name.");
      const planDate = typeof input.planDate === "string" && DATE.test(input.planDate) ? input.planDate : from?.item.date ?? null;
      const timeText = text(input.timeText, 60) || (from ? timeRange(from.item) : "");
      const own = text(input.note, 600);
      const note = [own && from?.item.venue && !/[.!?]$/.test(own) ? `${own}.` : own, from?.item.venue ? `At ${from.item.venue}.` : ""].filter(Boolean).join(" ").slice(0, 600);
      let boardMembers = new Set<string>();
      if (input.fromBoardId) {
        const ms = await tx.query("select user_id from shared_board_members where board_id = $1", [input.fromBoardId]);
        if (!ms.some((m) => m.user_id === userId)) throw new AppError(404, "Board not found.");
        boardMembers = new Set(ms.map((m) => m.user_id));
      }
      if (input.fromStackId) {
        const ms = await tx.query("select user_id from swipe_people where stack_id = $1 and user_id is not null", [input.fromStackId]);
        if (!ms.some((m) => m.user_id === userId)) throw new AppError(404, "That stack isn't available.");
        for (const m of ms) boardMembers.add(m.user_id);
      }
      const invitees = await friendIds(tx, userId, input.invite, boardMembers);
      const id = newId("gpl");
      const t = now();
      await tx.query(
        "insert into group_plans (id, owner_id, activity_id, title, plan_date, time_text, note, invite_code, created_at, updated_at) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$9)",
        [id, userId, activityId, title, planDate, timeText, note, code(), t],
      );
      if (from) await tx.query("update group_plans set page_item_id = $2 where id = $1", [id, from.item.id]);
      await tx.query("insert into plan_members (plan_id, user_id, status, invited_by, created_at, updated_at) values ($1,$2,'in',null,$3,$3)", [id, userId, t]);
      for (const f of invitees) {
        await tx.query("insert into plan_members (plan_id, user_id, status, invited_by, created_at, updated_at) values ($1,$2,'invited',$3,$4,$4) on conflict do nothing", [id, f, userId, t]);
      }
      return { id, invitees, title, planDate, who: await nameOf(tx, userId) };
    });
    for (const f of out.invitees) {
      await notify(f, { kind: "plan_invite", title: `${out.who} invited you: ${out.title}`, body: `${out.who} wants to do "${out.title}"${out.planDate ? ` on ${niceDate(out.planDate)}` : ""}. Are you in?`, url: `/plan/${out.id}`, dedupe: `invite:${out.id}` });
    }
    return (await getPlan(out.id, userId))!;
  })());
}

/** Members see the plan. Anyone else needs the invite code, and sees it without the code itself. */
export async function getPlan(planId: string, viewerId: string, inviteCode?: string): Promise<GroupPlan | null> {
  return guard(async () => {
    const d = await db();
    const [p] = await d.query("select * from group_plans where id = $1", [planId]);
    if (!p) return null;
    const status = await memberStatus(d, planId, viewerId);
    if (!status && !sameCode(inviteCode, p.invite_code)) return null;
    return planView(d, p, viewerId);
  });
}

/** Someone's own answer to a plan, or null if they aren't in it. */
export async function memberAnswer(planId: string, userId: string): Promise<{ status: RsvpStatus; isOwner: boolean } | null> {
  const [m] = await (await db()).query("select m.status, p.owner_id = m.user_id as own from plan_members m join group_plans p on p.id = m.plan_id where m.plan_id = $1 and m.user_id = $2", [planId, userId]);
  return m ? { status: m.status, isOwner: !!m.own } : null;
}

export async function respondToPlan(userId: string, planId: string, status: RsvpStatus, inviteCode?: string): Promise<GroupPlan> {
  if (!["in", "maybe", "out"].includes(status)) throw new AppError(400, "Pick in, maybe or out.");
  return guard(async () => {
    const d = await db();
    const res = await d.transaction(async (tx) => {
      const p = await planRow(tx, planId);
      const before = await memberStatus(tx, planId, userId);
      if (!before && !sameCode(inviteCode, p.invite_code)) throw new AppError(404, "Plan not found.");
      if (p.owner_id === userId && status !== "in") throw new AppError(400, "You made this plan. Delete it instead if it's off.");
      await tx.query(
        `insert into plan_members (plan_id, user_id, status, created_at, updated_at) values ($1,$2,$3,$4,$4)
         on conflict (plan_id, user_id) do update set status = excluded.status, updated_at = excluded.updated_at`,
        [planId, userId, status, now()],
      );
      return { p, before, who: await nameOf(tx, userId) };
    });
    if (status === "in" && res.before !== "in" && res.p.owner_id !== userId) {
      await notify(res.p.owner_id, { kind: "plan_rsvp", title: `${res.who} is in: ${res.p.title}`, url: `/plan/${planId}`, dedupe: `rsvp:${planId}:${userId}` });
    }
    return (await getPlan(planId, userId))!;
  });
}

export async function inviteToPlan(userId: string, planId: string, usernames: string[]): Promise<GroupPlan> {
  return guard(async () => {
    const d = await db();
    if (!(await memberStatus(d, planId, userId))) throw new AppError(404, "Plan not found.");
    await addInvitees(userId, planId, await friendIds(d, userId, usernames), { invitedBy: userId });
    return (await getPlan(planId, userId))!;
  });
}

/**
 * Put people on a plan as invited and tell them. The caller has checked that they may be invited. Skips anyone
 * already on it, and anyone who has blocked, or been blocked by, someone who is. Returns the names it added.
 */
export async function addInvitees(userId: string, planId: string, ids: string[], opts: { invitedBy: string | null; push?: boolean }): Promise<string[]> {
  if (!ids.length) return [];
  return guard(async () => {
    const d = await db();
    const res = await d.transaction(async (tx) => {
      const p = await planRow(tx, planId);
      const added: { id: string; name: string }[] = [];
      for (const f of ids) {
        const r = await tx.query(
          `insert into plan_members (plan_id, user_id, status, invited_by, created_at, updated_at) select $1,$2,'invited',$3,$4,$4
            where not exists (select 1 from plan_members m join user_blocks bk on (bk.blocker_id = m.user_id and bk.blocked_id = $2) or (bk.blocker_id = $2 and bk.blocked_id = m.user_id) where m.plan_id = $1)
           on conflict do nothing returning user_id`,
          [planId, f, opts.invitedBy, now()],
        );
        if (r.length) added.push({ id: f, name: await nameOf(tx, f) });
      }
      return { p, added, who: await nameOf(tx, userId) };
    });
    for (const f of res.added) {
      await notify(f.id, { kind: "plan_invite", title: `${res.who} invited you: ${res.p.title}`, body: `Are you in for "${res.p.title}"${res.p.plan_date ? ` on ${niceDate(dateOnly(res.p.plan_date)!)}` : ""}?`, url: `/plan/${planId}`, dedupe: `invite:${planId}`, push: opts.push });
    }
    return res.added.map((f) => f.name);
  });
}

/** Only the person who made the plan can change its details. Everyone who's in or maybe hears about a new date. */
export async function updatePlan(userId: string, planId: string, patch: { title?: string; planDate?: string | null; timeText?: string; note?: string }): Promise<GroupPlan> {
  return guard(async () => {
    const d = await db();
    const res = await d.transaction(async (tx) => {
      const p = await planRow(tx, planId);
      if (p.owner_id !== userId) throw new AppError(403, "Only the person who made the plan can change it.");
      const title = text(patch.title, 120) || p.title;
      const oldDate = dateOnly(p.plan_date) ?? null;
      const planDate = patch.planDate === null || patch.planDate === "" ? null : typeof patch.planDate === "string" && DATE.test(patch.planDate) ? patch.planDate : oldDate;
      await tx.query("update group_plans set title = $2, plan_date = $3, time_text = $4, note = $5, updated_at = $6 where id = $1", [
        planId, title, planDate, typeof patch.timeText === "string" ? text(patch.timeText, 60) : p.time_text, typeof patch.note === "string" ? text(patch.note, 600) : p.note, now(),
      ]);
      const others = planDate !== oldDate ? (await tx.query("select user_id from plan_members where plan_id = $1 and user_id <> $2 and status in ('in','maybe','invited')", [planId, userId])).map((r) => r.user_id) : [];
      return { title, planDate, moved: planDate !== oldDate, others, who: await nameOf(tx, userId) };
    });
    if (res.moved) await dropOtherDays(planId, res.planDate);
    for (const f of res.others) {
      await notify(f, { kind: "plan_change", title: `New date: ${res.title}`, body: `${res.who} moved "${res.title}" to ${res.planDate ? niceDate(res.planDate) : "a date to be decided"}.`, url: `/plan/${planId}`, dedupe: `change:${planId}:${res.planDate ?? "none"}` });
    }
    return (await getPlan(planId, userId))!;
  });
}

export async function deletePlan(userId: string, planId: string) {
  await guard(async () => {
    const d = await db();
    const [p] = await d.query("select owner_id from group_plans where id = $1", [planId]);
    if (!p || p.owner_id !== userId) throw new AppError(404, "Plan not found.");
    await d.query("delete from group_plans where id = $1", [planId]);
  });
}

export interface PlanSummary { id: string; title: string; planDate?: string; timeText: string; activityId?: string; myStatus: RsvpStatus; going: number; invited: number; isOwner: boolean; /** Where asking someone out has got to. */ date?: AskState }

/** Your plans with friends: upcoming and undated first, then recent past ones. */
export async function listMyPlans(userId: string): Promise<{ available: boolean; plans: PlanSummary[] }> {
  try {
    const rows = await (await db()).query(
      `select g.*, m.status as my_status,
              (select count(*)::int from plan_members x where x.plan_id = g.id and x.status = 'in') as going,
              (select count(*)::int from plan_members x where x.plan_id = g.id and x.status in ('invited','maybe')) as invited
         from group_plans g join plan_members m on m.plan_id = g.id and m.user_id = $1
        where g.plan_date is null or g.plan_date >= ${TODAY_SQL} - 14
        order by (g.plan_date is null or g.plan_date < ${TODAY_SQL}), g.plan_date nulls last, g.created_at desc limit 100`,
      [userId],
    );
    const dates = await askStates(await db(), rows.map((r) => r.id));
    return {
      available: true,
      plans: rows.map((r) => ({ id: r.id, title: r.title, planDate: dateOnly(r.plan_date), timeText: r.time_text, activityId: r.activity_id ?? undefined, myStatus: r.my_status, going: r.going, invited: r.invited, isOwner: r.owner_id === userId, date: dates.get(r.id) })),
    };
  } catch (e) {
    if (missingTable(e)) return { available: false, plans: [] };
    throw e;
  }
}

// ---------- shared boards ----------

export interface SharedItem { id: string; activityId?: string; title: string; note: string; addedBy?: string; keen: string[]; iAmKeen: boolean; media?: unknown; createdAt: string }
export interface SharedBoard { id: string; ownerId: string; title: string; inviteCode?: string; isMember: boolean; members: Profile[]; items: SharedItem[] }

async function boardRow(tx: Tx, boardId: string) {
  const [b] = await tx.query("select * from shared_boards where id = $1", [boardId]);
  if (!b) throw new AppError(404, "Board not found.");
  return b;
}
const isBoardMember = async (tx: Tx, boardId: string, userId: string) =>
  (await tx.query("select 1 from shared_board_members where board_id = $1 and user_id = $2", [boardId, userId])).length > 0;

export async function createSharedBoard(userId: string, input: { title?: string; invite?: string[] }): Promise<SharedBoard> {
  return guard(async () => {
    const d = await db();
    const out = await d.transaction(async (tx) => {
      const title = text(input.title, 80);
      if (!title) throw new AppError(400, "Name the board, e.g. Summer with the crew.");
      const invitees = await friendIds(tx, userId, input.invite);
      const id = newId("sbd");
      const t = now();
      await tx.query("insert into shared_boards (id, owner_id, title, invite_code, created_at, updated_at) values ($1,$2,$3,$4,$5,$5)", [id, userId, title, code(), t]);
      for (const m of [userId, ...invitees]) await tx.query("insert into shared_board_members (board_id, user_id, created_at) values ($1,$2,$3) on conflict do nothing", [id, m, t]);
      return { id, title, invitees, who: await nameOf(tx, userId) };
    });
    for (const f of out.invitees) await notify(f, { kind: "board_invite", title: `${out.who} added you to a shared board: ${out.title}`, url: `/shared/${out.id}`, dedupe: `board:${out.id}` });
    return (await getSharedBoard(out.id, userId))!;
  });
}

export async function getSharedBoard(boardId: string, viewerId: string, inviteCode?: string): Promise<SharedBoard | null> {
  return guard(async () => {
    const d = await db();
    const [b] = await d.query("select * from shared_boards where id = $1", [boardId]);
    if (!b) return null;
    const member = await isBoardMember(d, boardId, viewerId);
    if (!member && !sameCode(inviteCode, b.invite_code)) return null;
    const members = (await d.query("select u.* from shared_board_members m join users u on u.id = m.user_id where m.board_id = $1 order by m.created_at", [boardId])).map(toProfile);
    // Only members see what's on the board. Someone with the link sees the name and who's in it, then joins.
    const items = member
      ? await d.query(
          `select i.*, coalesce(array_agg(u.username) filter (where u.username is not null), '{}') as keen
             from shared_board_items i
             left join shared_board_votes v on v.item_id = i.id
             left join users u on u.id = v.user_id
            where i.board_id = $1 group by i.id order by count(v.user_id) desc, i.created_at desc`,
          [boardId],
        )
      : [];
    const me = members.find((m) => m.id === viewerId)?.username;
    const media = await mediaOf(items.map((i) => i.activity_id));
    return {
      id: b.id, ownerId: b.owner_id, title: b.title, inviteCode: member ? b.invite_code : undefined, isMember: member, members,
      items: items.map((i) => {
        const keen: string[] = Array.isArray(i.keen) ? i.keen : [];
        return { id: i.id, activityId: i.activity_id ?? undefined, title: i.title, note: i.note, addedBy: i.added_by ?? undefined, keen, iAmKeen: !!me && keen.includes(me), media: media.get(i.activity_id), createdAt: new Date(i.created_at).toISOString() };
      }),
    };
  });
}

export async function joinSharedBoard(userId: string, boardId: string, inviteCode: string): Promise<SharedBoard> {
  return guard(async () => {
    const d = await db();
    const b = await boardRow(d, boardId);
    if (!(await isBoardMember(d, boardId, userId))) {
      if (!sameCode(inviteCode, b.invite_code)) throw new AppError(404, "Board not found.");
      await d.query("insert into shared_board_members (board_id, user_id, created_at) values ($1,$2,$3) on conflict do nothing", [boardId, userId, now()]);
    }
    return (await getSharedBoard(boardId, userId))!;
  });
}

export async function inviteToSharedBoard(userId: string, boardId: string, usernames: string[]): Promise<SharedBoard> {
  return guard(async () => {
    const d = await db();
    const res = await d.transaction(async (tx) => {
      const b = await boardRow(tx, boardId);
      if (!(await isBoardMember(tx, boardId, userId))) throw new AppError(404, "Board not found.");
      const added: string[] = [];
      for (const f of await friendIds(tx, userId, usernames)) {
        if ((await tx.query("insert into shared_board_members (board_id, user_id, created_at) values ($1,$2,$3) on conflict do nothing returning user_id", [boardId, f, now()])).length) added.push(f);
      }
      return { b, added, who: await nameOf(tx, userId) };
    });
    for (const f of res.added) await notify(f, { kind: "board_invite", title: `${res.who} added you to a shared board: ${res.b.title}`, url: `/shared/${boardId}`, dedupe: `board:${boardId}` });
    return (await getSharedBoard(boardId, userId))!;
  });
}

export async function addToSharedBoard(userId: string, boardId: string, input: { activityId?: string; title?: string; note?: string }): Promise<SharedBoard> {
  return guard(async () => {
    const d = await db();
    const res = await d.transaction(async (tx) => {
      const b = await boardRow(tx, boardId);
      if (!(await isBoardMember(tx, boardId, userId))) throw new AppError(404, "Board not found.");
      let title = text(input.title, 120);
      let activityId: string | null = null;
      if (input.activityId) {
        const [a] = await tx.query("select id, title from activities where id = $1 and status = 'published'", [input.activityId]);
        if (!a) throw new AppError(404, "Activity not found.");
        if ((await tx.query("select 1 from shared_board_items where board_id = $1 and activity_id = $2", [boardId, a.id])).length) return null;
        activityId = a.id;
        title ||= a.title;
      }
      if (!title) throw new AppError(400, "Add an idea or a name.");
      const [{ n }] = await tx.query("select count(*)::int as n from shared_board_items where board_id = $1", [boardId]);
      if (n >= 300) throw new AppError(400, "This board is full.");
      const id = newId("sbi");
      await tx.query("insert into shared_board_items (id, board_id, activity_id, title, note, added_by, created_at) values ($1,$2,$3,$4,$5,$6,$7)", [id, boardId, activityId, title, text(input.note, 400), userId, now()]);
      await tx.query("insert into shared_board_votes (item_id, user_id, created_at) values ($1,$2,$3)", [id, userId, now()]);
      await tx.query("update shared_boards set updated_at = $2 where id = $1", [boardId, now()]);
      const others = (await tx.query("select user_id from shared_board_members where board_id = $1 and user_id <> $2", [boardId, userId])).map((r) => r.user_id);
      return { b, title, others, who: await nameOf(tx, userId) };
    });
    // One "new on the board" note per person per board per day, so a busy board doesn't flood anyone.
    if (res) for (const f of res.others) await notify(f, { kind: "board_item", title: `${res.who} added to ${res.b.title}: ${res.title}`, url: `/shared/${boardId}`, dedupe: `bitem:${boardId}:${new Date().toISOString().slice(0, 10)}` });
    return (await getSharedBoard(boardId, userId))!;
  });
}

export async function setKeen(userId: string, itemId: string, keen: boolean): Promise<SharedBoard> {
  return guard(async () => {
    const d = await db();
    const [i] = await d.query("select board_id from shared_board_items where id = $1", [itemId]);
    if (!i || !(await isBoardMember(d, i.board_id, userId))) throw new AppError(404, "Not found.");
    if (keen) await d.query("insert into shared_board_votes (item_id, user_id, created_at) values ($1,$2,$3) on conflict do nothing", [itemId, userId, now()]);
    else await d.query("delete from shared_board_votes where item_id = $1 and user_id = $2", [itemId, userId]);
    return (await getSharedBoard(i.board_id, userId))!;
  });
}

/** Whoever added an idea, or the board's owner, can take it off. */
export async function removeSharedItem(userId: string, itemId: string): Promise<SharedBoard> {
  return guard(async () => {
    const d = await db();
    const [i] = await d.query("select i.board_id, i.added_by, b.owner_id from shared_board_items i join shared_boards b on b.id = i.board_id where i.id = $1", [itemId]);
    if (!i || !(await isBoardMember(d, i.board_id, userId))) throw new AppError(404, "Not found.");
    if (i.added_by !== userId && i.owner_id !== userId) throw new AppError(403, "Only the person who added it, or the board's owner, can remove it.");
    await d.query("delete from shared_board_items where id = $1", [itemId]);
    return (await getSharedBoard(i.board_id, userId))!;
  });
}

/** Members can leave. If the owner leaves, the board is deleted for everyone. */
export async function leaveSharedBoard(userId: string, boardId: string) {
  await guard(async () => {
    const d = await db();
    const b = await boardRow(d, boardId);
    if (b.owner_id === userId) await d.query("delete from shared_boards where id = $1", [boardId]);
    else await d.query("delete from shared_board_members where board_id = $1 and user_id = $2", [boardId, userId]);
  });
}

/** The right photo for each listing, picked the way its own page does. */
async function mediaOf(ids: (string | null)[]): Promise<Map<string, Media>> {
  const want = [...new Set(ids.filter((x): x is string => !!x))];
  if (!want.length) return new Map();
  const [rows, show] = await Promise.all([(await db()).query("select * from activities where id = any($1::text[])", [want]), listed()]);
  return new Map(rows.map((r) => [r.id as string, show(r).media]));
}

export async function listSharedBoards(userId: string): Promise<{ available: boolean; boards: { id: string; title: string; members: number; items: number; covers: unknown[]; isOwner: boolean }[] }> {
  try {
    const rows = await (await db()).query(
      `select b.*, (select count(*)::int from shared_board_members x where x.board_id = b.id) as members,
              (select count(*)::int from shared_board_items x where x.board_id = b.id) as items,
              (select coalesce(json_agg(a.id), '[]'::json) from (select a.id from shared_board_items i join activities a on a.id = i.activity_id
                 where i.board_id = b.id order by i.created_at desc limit 3) a) as covers
         from shared_boards b join shared_board_members m on m.board_id = b.id and m.user_id = $1
        order by b.updated_at desc limit 100`,
      [userId],
    );
    const coverIds = (r: { covers?: unknown }): string[] => (typeof r.covers === "string" ? JSON.parse(r.covers) : r.covers ?? []) as string[];
    const media = await mediaOf(rows.flatMap(coverIds));
    return {
      available: true,
      boards: rows.map((r) => ({ id: r.id, title: r.title, members: r.members, items: r.items, covers: coverIds(r).flatMap((id) => media.get(id) ?? []), isOwner: r.owner_id === userId })),
    };
  } catch (e) {
    if (missingTable(e)) return { available: false, boards: [] };
    throw e;
  }
}

/** For "Download my data": everything in this file that belongs to or mentions the person. */
export async function exportTogether(userId: string) {
  const d = await db();
  const q = async (sql: string) => {
    try {
      return await d.query(sql, [userId]);
    } catch (e) {
      if (missingTable(e)) return [];
      throw e;
    }
  };
  return {
    plansWithFriends: await q("select g.id, g.title, g.plan_date, g.time_text, g.note, m.status from group_plans g join plan_members m on m.plan_id = g.id where m.user_id = $1"),
    nightsOut: await exportNightVotes(userId),
    dates: await exportAsks(userId),
    homeAddresses: await q("select h.plan_id, g.title, h.address, h.detail from plan_homes h join group_plans g on g.id = h.plan_id where g.owner_id = $1"),
    spotAddresses: await q("select o.title, ps.address, ps.unit, ps.detail, ps.home from plan_spots ps join plan_options o on o.id = ps.option_id where ps.user_id = $1"),
    sharedBoards: await q("select b.id, b.title from shared_boards b join shared_board_members m on m.board_id = b.id where m.user_id = $1"),
    sharedBoardIdeasAdded: await q("select board_id, title, note, created_at from shared_board_items where added_by = $1"),
    notifications: await q("select kind, title, body, url, read_at, created_at from notifications where user_id = $1"),
    reminderSettings: (await q("select weekly_picks, plan_reminders, friend_activity, email from reminder_settings where user_id = $1"))[0] ?? null,
    listingClaims: await q("select activity_id, business_name, role_title, contact_email, phone, note, status, created_at from listing_claims where user_id = $1"),
    deals: await q("select activity_id, title, detail, url, ends_on, created_at from business_deals where user_id = $1"),
    firstCards: await q("select id, label, show_name, tried_on, created_at from first_cards where user_id = $1"),
    postsViewed: await q("select post_id, day from post_views where viewer_id = $1"),
  };
}
