// Growth: invite links, public share links, campus pages and the admin growth numbers.
//
// What we keep (supabase/018_growth.sql):
//  - users.invite_code: each member's personal invite code (made the first time they need it).
//  - users.invited_by: who invited a member, set once at signup from the invite they opened.
//  - users.community / community_note: the school or community a member picked (optional).
//  - share_links: a public link to your Life Board or a group plan. Only made when you tap Share,
//    and you can turn it off. Anyone with the link can see it without logging in.
//  - growth_events: shares, share-page opens, invite opens, campus page opens and signups. No IP,
//    device or location. Link-preview robots (iMessage, WhatsApp, Instagram) are not counted.
import { askRow, askTitle } from "./dateAskStore";
import { pictureOf } from "./postMedia";
import crypto from "node:crypto";
import { db, newId, now, type Row, type Tx } from "./db";
import { hiddenSections, inHidden } from "./boardView";
import { getBoardStyle } from "./boardStyle";
import { isOff } from "./boardTheme";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { COMMUNITIES, communityBySlug, INVITE_CODE_RE, isCommunity } from "./communities";
import { BOARD_STATE_LABELS, type BoardState, type Media } from "./types";
import { getActivity, listBoard } from "./services";
import { getPost } from "./social";
import { notify } from "./notifications";
import { loadNight } from "./planStops";
import { leads } from "./nightKinds";
import { WRONG_STOCK_PHOTO } from "./stockFixes";
import { guestsIn } from "./planGuests";
import { isLook, motifFor, type Motif, type PosterLook } from "./poster";

export type GrowthEventType = "share" | "share_view" | "invite_open" | "campus_open" | "signup" | "partner_view";
export type ShareKind = "board" | "plan";

const CODE_CHARS = "abcdefghjkmnpqrstuvwxyz23456789";
function randomCode(n = 7) {
  const bytes = crypto.randomBytes(n);
  return Array.from(bytes, (b) => CODE_CHARS[b % CODE_CHARS.length]).join("");
}

/** True for link-preview robots and crawlers, so a link pasted in a chat isn't counted as an open. */
export function isBot(userAgent: string | null | undefined): boolean {
  return /bot|crawl|spider|preview|facebookexternalhit|whatsapp|telegram|slack|discord|embedly|skype|vkshare|pinterest|linkedin|quora|redditbot|headless|lighthouse/i.test(userAgent ?? "");
}

/** Record a growth event. Never throws: counting must not break a page. */
export async function recordGrowth(type: GrowthEventType, o: { userId?: string | null; refUserId?: string | null; target?: string | null } = {}) {
  try {
    await (await db()).query("insert into growth_events (id, type, user_id, ref_user_id, target, created_at) values ($1,$2,$3,$4,$5,$6)", [
      newId("gro"), type, o.userId ?? null, o.refUserId ?? null, o.target?.slice(0, 120) ?? null, now(),
    ]);
  } catch (e) {
    console.warn("growth: event not recorded", (e as Error).message);
  }
}

// ---------- invites ----------

/** Your invite code, made the first time you need it. */
export async function ensureInviteCode(userId: string): Promise<string> {
  const d = await db();
  const [u] = await d.query("select invite_code from users where id = $1", [userId]);
  if (!u) throw new AppError(404, "Not found.");
  if (u.invite_code) return u.invite_code;
  for (let i = 0; i < 6; i++) {
    const code = randomCode();
    try {
      const rows = await d.query("update users set invite_code = $2 where id = $1 and invite_code is null returning invite_code", [userId, code]);
      if (rows.length) return code;
      const [again] = await d.query("select invite_code from users where id = $1", [userId]);
      if (again?.invite_code) return again.invite_code;
    } catch (e) {
      if (!/unique|duplicate/i.test((e as Error).message)) throw e;
    }
  }
  throw new AppError(500, "Couldn't make an invite link. Try again.");
}

export interface Inviter { id: string; name: string; username: string; avatarUrl?: string }

export async function inviterByCode(code: string | null | undefined): Promise<Inviter | null> {
  if (!code || !INVITE_CODE_RE.test(code)) return null;
  try {
    const [u] = await (await db()).query("select id, name, username, avatar_url from users where invite_code = $1", [code]);
    return u ? { id: u.id, name: u.name, username: u.username ?? "", avatarUrl: u.avatar_url ?? undefined } : null;
  } catch {
    return null; // before the migration
  }
}

/**
 * Right after signup: remember who invited them and the school or community they picked.
 * `source` says where the signup came from for the growth numbers: an invite, a share link
 * (the inviter is the person who shared), a campus page, or direct.
 */
export async function applySignupGrowth(userId: string, input: { ref?: string; community?: string; communityNote?: string; source?: string }) {
  const inviter = await inviterByCode(input.ref);
  const community = isCommunity(input.community) ? input.community : null;
  const note = String(input.communityNote ?? "").trim().slice(0, 60);
  try {
    const d = await db();
    if (inviter && inviter.id !== userId) await d.query("update users set invited_by = $2 where id = $1 and invited_by is null", [userId, inviter.id]);
    if (community || note) await d.query("update users set community = $2, community_note = $3 where id = $1", [userId, community, note]);
  } catch (e) {
    console.warn("growth: signup details not saved", (e as Error).message);
    return;
  }
  const source = String(input.source ?? "").match(/^(invite|share|campus|event|activity)(:[a-z0-9_-]{1,60})?$/i)?.[0];
  await recordGrowth("signup", { userId, refUserId: inviter && inviter.id !== userId ? inviter.id : null, target: source ?? (inviter ? "invite" : community ? `campus:${community}` : "direct") });
  if (inviter && inviter.id !== userId) {
    const [me] = await (await db()).query("select name, username from users where id = $1", [userId]);
    await notify(inviter.id, { kind: "invite_joined", title: `${me?.name ?? "A friend"} joined Lively from your invite`, body: "Say hi, follow them back and make a plan together.", url: me?.username ? `/u/${me.username}` : "/invite", dedupe: `joined:${userId}` }).catch(() => false);
  }
}

export async function getCommunity(userId: string): Promise<{ community: string | null; note: string }> {
  try {
    const [u] = await (await db()).query("select community, community_note from users where id = $1", [userId]);
    return { community: u?.community ?? null, note: u?.community_note ?? "" };
  } catch {
    return { community: null, note: "" };
  }
}

export async function setCommunity(userId: string, slug: string | null, note = "") {
  if (slug && !isCommunity(slug)) throw new AppError(400, "Pick a school or community from the list.");
  try {
    await (await db()).query("update users set community = $2, community_note = $3 where id = $1", [userId, slug || null, String(note).trim().slice(0, 60)]);
  } catch (e) {
    if (/column|relation/i.test((e as Error).message)) throw new AppError(503, "Schools and communities need a quick database update. Try again soon.");
    throw e;
  }
  return getCommunity(userId);
}

export interface MyInvites { code: string; joined: { name: string; username: string; at: string }[]; opens: number; shares: number }

export async function myInvites(userId: string): Promise<MyInvites> {
  const code = await ensureInviteCode(userId);
  const d = await db();
  const joined = await d.query("select name, username, created_at from users where invited_by = $1 order by created_at desc limit 100", [userId]);
  const [c] = await d.query(
    `select count(*) filter (where type in ('invite_open','share_view'))::int as opens, count(*) filter (where type = 'share' and user_id = $1)::int as shares
     from growth_events where ref_user_id = $1 or user_id = $1`,
    [userId],
  );
  return { code, joined: joined.map((r) => ({ name: r.name, username: r.username ?? "", at: new Date(r.created_at).toISOString() })), opens: c?.opens ?? 0, shares: c?.shares ?? 0 };
}

/** Opening someone's invite page. Counted once per visit, never for robots. */
export async function recordInviteOpen(inviterId: string, viewerId: string | null, userAgent: string | null) {
  if (isBot(userAgent) || viewerId === inviterId) return;
  await recordGrowth("invite_open", { userId: viewerId, refUserId: inviterId, target: "invite" });
}

// ---------- share links (Life Board, group plan) ----------

export interface ShareLink { token: string; kind: ShareKind; targetId: string; userId: string; active: boolean; createdAt: string; look: PosterLook }
const toShare = (r: Row): ShareLink => ({ token: r.token, kind: r.kind, targetId: r.target_id, userId: r.user_id, active: r.active, createdAt: new Date(r.created_at).toISOString(), look: isLook(r.look) ? r.look : "photo" });

/** Make (or reuse) your public link to your Life Board, another of your boards that's open to everyone, or a plan you're part of. */
export async function createShareLink(userId: string, kind: ShareKind, targetId?: string): Promise<ShareLink & { inviteCode: string }> {
  const d = await db();
  let target = "board";
  if (kind === "plan") {
    const [m] = await d.query("select 1 from plan_members where plan_id = $1 and user_id = $2", [targetId ?? "", userId]);
    if (!m) throw new AppError(404, "Plan not found.");
    target = targetId!;
  } else if (kind === "board" && targetId && targetId !== "board") {
    await (await import("./boards")).mayLink(userId, targetId);
    target = targetId;
  } else if (kind !== "board") throw new AppError(400, "You can share your Life Board or a plan.");
  const inviteCode = await ensureInviteCode(userId);
  try {
    const [existing] = await d.query("select * from share_links where user_id = $1 and kind = $2 and target_id = $3", [userId, kind, target]);
    if (existing) {
      if (!existing.active) await d.query("update share_links set active = true where token = $1", [existing.token]);
      await recordGrowth("share", { userId, target: `${kind}:${target}` });
      return { ...toShare({ ...existing, active: true }), inviteCode };
    }
    const token = randomCode(10);
    const [row] = await d.query("insert into share_links (token, user_id, kind, target_id, active, created_at) values ($1,$2,$3,$4,true,$5) returning *", [token, userId, kind, target, now()]);
    await recordGrowth("share", { userId, target: `${kind}:${target}` });
    return { ...toShare(row), inviteCode };
  } catch (e) {
    if (/relation|column/i.test((e as Error).message)) throw new AppError(503, "Share links need a quick database update. Try again soon.");
    throw e;
  }
}

export async function myShareLink(userId: string, kind: ShareKind, targetId = "board"): Promise<ShareLink | null> {
  try {
    const [r] = await (await db()).query("select * from share_links where user_id = $1 and kind = $2 and target_id = $3 and active", [userId, kind, targetId]);
    return r ? toShare(r) : null;
  } catch {
    return null;
  }
}

export async function setShareActive(userId: string, token: string, active: boolean) {
  const rows = await (await db()).query("update share_links set active = $3 where token = $1 and user_id = $2 returning *", [token, userId, active]);
  if (!rows.length) throw new AppError(404, "Link not found.");
  return toShare(rows[0]);
}

/** Pick how the poster on a plan's invite looks. */
export async function setShareLook(userId: string, token: string, look: unknown) {
  if (!isLook(look)) throw new AppError(400, "Pick one of the posters.");
  try {
    const rows = await (await db()).query("update share_links set look = $3 where token = $1 and user_id = $2 and kind = 'plan' returning *", [token, userId, look]);
    if (!rows.length) throw new AppError(404, "Link not found.");
    return toShare(rows[0]);
  } catch (e) {
    if (missingTable(e)) throw notSwitchedOn();
    throw e;
  }
}

/** Record that someone used Share on an event, idea, place or guide page. */
export async function recordShare(userId: string, kind: "event" | "activity" | "invite", id: string) {
  const known = kind === "invite" ? "" : /^[A-Za-z0-9_-]{1,100}$/.test(id) ? id : "";
  await recordGrowth("share", { userId, target: known ? `${kind}:${known}` : kind });
  return { inviteCode: await ensureInviteCode(userId) };
}

export interface PublicTile { title: string; state?: string; image?: string; gradient: string; href?: string }
export interface PublicBoard { kind: "board"; /** One of their other boards. Missing: their Life Board. */ boardId?: string; name: string; owner: Inviter & { inviteCode: string }; tiles: PublicTile[]; counts: { saved: number; tried: number } }
export interface PublicPlan {
  kind: "plan"; owner: Inviter & { inviteCode: string }; planId: string; inviteCode: string; title: string; planDate?: string; timeText: string; note: string;
  /** Somebody asking somebody out. Everything else here is left empty. */
  isDate?: boolean;
  goingCount: number; sharerIn: boolean; look: PosterLook; motif: Motif;
  /** A night out's stops: listed places only, never a spot a friend typed in. */
  stops: { timeText: string; label: string; spot?: string; href?: string; address?: string; choices: number; private: boolean }[];
  /** The nights still being voted on. */
  nights: string[];
  activity?: { id: string; title: string; image?: string; gradient: string; address?: string };
}

/** The photo for share pages and link previews. Those have no room for a credit, so they never use a
 * business's own photo or a Wikimedia one, only the free stock photo (when it's a fair match). */
export const photoOf = (a?: { id: string; media: Media } | null): string | undefined =>
  a && !a.media.mapTile && !WRONG_STOCK_PHOTO.has(a.id) ? a.media.large || a.media.url : undefined;

/** What anyone with the link sees. Notes, links and dates on your board are never shown. A plan shows its own note, but never names. */
export async function getSharedPage(token: string): Promise<PublicBoard | PublicPlan | null> {
  if (!/^[a-z2-9]{6,16}$/.test(token)) return null;
  let link: ShareLink | null = null;
  try {
    const [r] = await (await db()).query("select * from share_links where token = $1 and active", [token]);
    link = r ? toShare(r) : null;
  } catch {
    return null;
  }
  if (!link) return null;
  const d = await db();
  const [u] = await d.query("select id, name, username, avatar_url, invite_code from users where id = $1", [link.userId]);
  if (!u) return null;
  const owner = { id: u.id, name: u.name, username: u.username ?? "", avatarUrl: u.avatar_url ?? undefined, inviteCode: u.invite_code ?? (await ensureInviteCode(u.id)) };
  if (link.kind === "board" && link.targetId !== "board") {
    const b = await (await import("./boards")).linkedOther(link.userId, link.targetId, null);
    if (!b) return null;
    const tiles = b.tiles.slice(0, 24).map((t): PublicTile => ({
      title: t.activity?.title ?? t.title, state: BOARD_STATE_LABELS[t.state], gradient: t.activity?.media.gradient ?? "linear-gradient(135deg,#164a3a,#2d5a4b)",
      image: t.activity ? photoOf(t.activity) : t.cover?.kind === "image" ? t.cover.url : t.cover?.still, href: t.activity ? `/activity/${t.activity.id}` : undefined,
    }));
    return { kind: "board", boardId: b.id, name: b.name, owner, tiles, counts: { saved: b.tiles.length, tried: b.tiles.filter((t) => t.state === "tried" || t.state === "ongoing").length } };
  }
  if (link.kind === "board") {
    const { style } = await getBoardStyle(link.userId), hidden = hiddenSections(style);
    const items = (await listBoard(link.userId)).filter((b) => !isOff(style.off, b.id) && !inHidden(style, b.theme, hidden));
    const tiles: PublicTile[] = [];
    for (const b of items.slice(0, 60)) {
      if (tiles.length >= 24) break;
      const a = b.activityId ? await getActivity(b.activityId).catch(() => null) : null;
      const post = !a && b.postId ? await getPost(b.postId, link.userId).catch(() => null) : null;
      const image = a ? photoOf(a) : post ? pictureOf(post) : undefined;
      tiles.push({
        title: a?.title ?? b.title,
        state: BOARD_STATE_LABELS[b.state as BoardState],
        image,
        gradient: a?.media.gradient ?? "linear-gradient(135deg,#164a3a,#2d5a4b)",
        href: a ? `/activity/${a.id}` : undefined,
      });
    }
    const tried = items.filter((b) => b.state === "tried" || b.state === "ongoing").length;
    return { kind: "board", name: style.title || `${u.name}'s Life Board`, owner, tiles, counts: { saved: items.length, tried } };
  }
  const [p] = await d.query(
    `select p.*, (select count(*)::int from plan_members m where m.plan_id = p.id and m.status = 'in') as going,
        (select m.status from plan_members m where m.plan_id = p.id and m.user_id = $2) as sharer from group_plans p where p.id = $1`,
    [link.targetId, link.userId],
  );
  if (!p) return null;
  // A date's ideas and answer are for the two of them: the page works out who's looking (lib/dateAsk.ts).
  // Everything built from here, like the picture a chat app shows, only gets the question.
  const ask = await askRow(d, p.id);
  if (ask) {
    return {
      kind: "plan", isDate: true, owner, planId: p.id, inviteCode: "", title: askTitle(ask.to_name), stops: [], nights: [], timeText: "", note: "",
      goingCount: 0, sharerIn: false, look: link.look, motif: "sun",
    };
  }
  const a = p.activity_id ? await getActivity(p.activity_id).catch(() => null) : null;
  const night = await loadNight(p.id, "guest", false, p.owner_id);
  return {
    kind: "plan", owner, planId: p.id, inviteCode: p.invite_code, title: p.title,
    // Before the night is locked in, a stop with several spots shows how many there are, never a winner.
    stops: leads(night).filter((x) => x.stop.options.length || x.stop.private).map(({ stop, option }) => {
      const spot = night.settled || (stop.options.length === 1 && !stop.private) ? option : undefined;
      return { timeText: stop.timeText, label: stop.label, spot: spot?.title, href: spot?.href, address: spot?.address, choices: night.settled ? 0 : stop.options.length + (stop.private ? 1 : 0), private: !!stop.private && !spot };
    }),
    nights: p.plan_date ? [] : night.nights.map((n) => n.date).sort(),
    planDate: p.plan_date ? (p.plan_date instanceof Date ? p.plan_date.toISOString() : String(p.plan_date)).slice(0, 10) : undefined,
    timeText: p.time_text ?? "", note: p.note ?? "", goingCount: (p.going ?? 0) + (await guestsIn(p.id)),
    sharerIn: p.sharer === "in", look: link.look, motif: motifFor(p.title, a?.tags ?? night.stops.map((x) => x.label)),
    activity: a ? { id: a.id, title: a.title, image: photoOf(a), gradient: a.media.gradient, address: a.address } : undefined,
  };
}

export async function recordShareView(token: string, ownerId: string, viewerId: string | null, userAgent: string | null) {
  if (isBot(userAgent) || viewerId === ownerId) return;
  await recordGrowth("share_view", { userId: viewerId, refUserId: ownerId, target: `link:${token}` });
}

/** Someone opened an event or idea page from a shared link that carries ?ref=. */
export async function recordRefView(ref: string | undefined, target: string, viewerId: string | null, userAgent: string | null) {
  if (!ref || isBot(userAgent)) return;
  const inviter = await inviterByCode(ref);
  if (!inviter || inviter.id === viewerId) return;
  await recordGrowth("share_view", { userId: viewerId, refUserId: inviter.id, target });
}

// ---------- campus pages ----------

const MIN_PUBLIC = 5; // don't show campus counts or picks until enough people joined to stay anonymous

export async function campusPage(slug: string, viewerId: string | null, userAgent: string | null) {
  const c = communityBySlug(slug);
  if (!c) return null;
  if (!isBot(userAgent)) await recordGrowth("campus_open", { userId: viewerId, target: `campus:${slug}` });
  let members = 0;
  let popular: { id: string; title: string; saves: number }[] = [];
  try {
    const d = await db();
    const [m] = await d.query("select count(*)::int as n from users where community = $1 and not is_demo", [slug]);
    members = m?.n ?? 0;
    if (members >= MIN_PUBLIC) {
      popular = (await d.query(
        `select a.id, a.title, count(distinct b.user_id)::int as saves from board_items b join users u on u.id = b.user_id join activities a on a.id = b.activity_id
         where u.community = $1 and a.status = 'published' group by a.id, a.title having count(distinct b.user_id) >= 2 order by saves desc, a.title limit 8`,
        [slug],
      )).map((r) => ({ id: r.id, title: r.title, saves: r.saves }));
    }
  } catch {
    /* before the migration: no counts */
  }
  return { community: c, members: members >= MIN_PUBLIC ? members : null, popular };
}

// ---------- admin growth dashboard ----------

/** Monday of the week (London time) for a date, as YYYY-MM-DD. */
export function weekStart(d: Date): string {
  const local = new Date(new Intl.DateTimeFormat("en-CA", { timeZone: "America/Toronto", year: "numeric", month: "2-digit", day: "2-digit" }).format(d) + "T12:00:00Z");
  const dow = (local.getUTCDay() + 6) % 7;
  local.setUTCDate(local.getUTCDate() - dow);
  return local.toISOString().slice(0, 10);
}

async function tableExists(tx: Tx, name: string) {
  const [r] = await tx.query("select to_regclass($1) is not null as ok", [name]);
  return !!r?.ok;
}

export interface GrowthWeek { week: string; savers: number; goers: number; active: number; signups: number; invited: number; shares: number; opens: number; hostedRsvps: number }

export async function growthDashboard(adminId: string, weeks = 8) {
  const d = await db();
  const [me] = await d.query("select role from users where id = $1", [adminId]);
  if (me?.role !== "admin") throw new AppError(403, "Admins only.");
  if (!(await tableExists(d, "growth_events"))) return { available: false as const };
  const since = new Date(Date.now() - weeks * 7 * 864e5);
  const real = "u.role = 'user' and not u.is_demo";
  const wk = (col: string) => `to_char(date_trunc('week', (${col}) at time zone 'America/Toronto'), 'YYYY-MM-DD')`;
  // Savers: saved anything to their Life Board. Goers: said they're going to an event or in for a plan.
  const savers = await d.query(
    `select ${wk("b.created_at")} as week, b.user_id from board_items b join users u on u.id = b.user_id where ${real} and b.created_at >= $1`,
    [since],
  );
  const goerSql = [
    `select ${wk("r.created_at")} as week, r.user_id from city_event_rsvps r join users u on u.id = r.user_id where ${real} and r.state = 'going' and r.created_at >= $1`,
    `select ${wk("m.updated_at")} as week, m.user_id from plan_members m join users u on u.id = m.user_id where ${real} and m.status = 'in' and m.updated_at >= $1`,
  ];
  if (await tableExists(d, "night_plans")) goerSql.push(`select ${wk("n.created_at")} as week, n.user_id from night_plans n join users u on u.id = n.user_id where ${real} and n.created_at >= $1`);
  const goers = await d.query(goerSql.join(" union all "), [since]);
  const signups = await d.query(`select ${wk("u.created_at")} as week, u.invited_by from users u where ${real} and u.created_at >= $1`, [since]);
  const ge = await d.query(`select ${wk("g.created_at")} as week, g.type, g.target from growth_events g where g.created_at >= $1`, [since]);
  const hostedR = await d.query(
    `select ${wk("r.created_at")} as week from city_event_rsvps r join city_events e on e.id = r.event_id where e.hosted and r.state = 'going' and r.created_at >= $1`,
    [since],
  );

  const list: GrowthWeek[] = [];
  for (let i = weeks - 1; i >= 0; i--) {
    const w = weekStart(new Date(Date.now() - i * 7 * 864e5));
    const s = new Set(savers.filter((r) => r.week === w).map((r) => r.user_id));
    const g = new Set(goers.filter((r) => r.week === w).map((r) => r.user_id));
    list.push({
      week: w, savers: s.size, goers: g.size, active: new Set([...s, ...g]).size,
      signups: signups.filter((r) => r.week === w).length,
      invited: signups.filter((r) => r.week === w && r.invited_by).length,
      shares: ge.filter((r) => r.week === w && r.type === "share").length,
      opens: ge.filter((r) => r.week === w && (r.type === "share_view" || r.type === "invite_open")).length,
      hostedRsvps: hostedR.filter((r) => r.week === w).length,
    });
  }

  const sources = await d.query(
    `select coalesce(split_part(g.target, ':', 1), 'direct') as source, count(*)::int as n from growth_events g where g.type = 'signup' and g.created_at >= $1 group by 1 order by n desc`,
    [since],
  );
  const communities = await d.query(`select u.community, count(*)::int as n from users u where ${real} and u.community is not null group by 1 order by n desc`);
  const clubs = await d.query(`select u.community_note as note, count(*)::int as n from users u where ${real} and u.community_note <> '' group by 1 order by n desc limit 15`);
  const inviters = await d.query(
    `select i.name, i.username, count(*)::int as n from users u join users i on i.id = u.invited_by where ${real} group by i.id, i.name, i.username order by n desc limit 10`,
  );
  const shared = await d.query(
    `select g.target, count(*)::int as n from growth_events g where g.type = 'share' and g.created_at >= $1 group by 1 order by n desc limit 10`,
    [since],
  );
  const campusOpens = await d.query(
    `select g.target, count(*)::int as n from growth_events g where g.type = 'campus_open' and g.created_at >= $1 group by 1 order by n desc`,
    [since],
  );
  const [totals] = await d.query(`select count(*)::int as members, count(*) filter (where u.invited_by is not null)::int as invited from users u where ${real}`);
  const name = (slug: string) => COMMUNITIES.find((c) => c.slug === slug)?.name ?? slug;
  return {
    available: true as const,
    weeks: list,
    totals: { members: totals?.members ?? 0, invited: totals?.invited ?? 0 },
    sources: sources.map((r) => ({ source: r.source as string, n: r.n as number })),
    communities: communities.map((r) => ({ name: name(r.community), slug: r.community as string, n: r.n as number })),
    clubs: clubs.map((r) => ({ note: r.note as string, n: r.n as number })),
    inviters: inviters.map((r) => ({ name: r.name as string, username: (r.username ?? "") as string, n: r.n as number })),
    shared: shared.map((r) => ({ target: (r.target ?? "") as string, n: r.n as number })),
    campusOpens: campusOpens.map((r) => ({ name: name(String(r.target ?? "").replace(/^campus:/, "")), n: r.n as number })),
  };
}
export type GrowthDashboard = Awaited<ReturnType<typeof growthDashboard>>;
