// Direct messages: one-to-one chats, Instagram style.
// - Anyone who follows you can message you straight into your chats. Anyone else lands in
//   Requests, can send at most REQUEST_LIMIT messages until you accept, and never sees whether
//   you read them. You can switch requests off entirely in Settings.
// - Blocking (lib/blocks.ts, shared with profiles) stops messages both ways.
// - A message can carry a shared idea, post or plan (a small snapshot card that links back).
// - Curators see a message only when someone reports it, never whole chats.
// Group chats are in lib/groupChats.ts and share the messages table. Photos, voice, polls, replies and reactions
// for both are in lib/chatExtras.ts.
// Messages are delivered by the open page checking every few seconds; no paid realtime service.
import { pictureSql } from "./postMedia";
import { askRow } from "./dateAskStore";
import { hiddenDemo, notDemoSql } from "./demo";
import { listedAt } from "./cityEvents";
import { yearJoinPath } from "./yearBoardKinds";
import { db, newId, now, type Row, type Tx } from "./db";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { toProfile } from "./repo";
import { present, thumbOf } from "./listed";
import { photosInMemory, sitePhotoMap } from "./sitephoto";
import type { Profile } from "./types";
import { setBlock as setAccountBlock } from "./blocks";
import { afterResponse, sendPush, strangerMayBuzz } from "./push";
import { canSeeStorySql } from "./storyAccess";
import { itemPath, pageItem, pageSection, sectionPath } from "./pages";
import { KIND_INFO, dayLabel, whenLabel } from "./pageKinds";
import { notBlockedSql } from "./going";
import { describeExtra, type Extra, type Extras, type Outgoing, type PlanState } from "./chatKinds";
import { clearExtras, editMessage as editWords, exportExtras, extrasOn, finish, pinnedIn, plansIn, prepare, readyFiles, releaseFiles, withExtras, type FindCard } from "./chatExtras";
import { sweepChatFiles } from "./chatFiles";

export const MAX_LENGTH = 2000;
export const REQUEST_LIMIT = 3; // messages someone can send before you accept their request
const PER_MINUTE = 30; // messages one person can send in a minute
export const NEW_REQUESTS_PER_DAY = 20; // new people someone can message who don't follow them

export type ShareKind = "activity" | "post" | "plan" | "story" | "schedule" | "event" /* something on a page */ | "cityEvent" | "profile" | "guide" | "board" | "swipe" | "year";
export interface SharedCard { kind: ShareKind; id: string; title: string; image?: string; url: string; subtitle?: string; /** Stories: the picture goes once the 24 hours are up. */ expires?: string; /** An event on one day only, for planning around it. */ date?: string }
export interface Message extends Extras { id: string; senderId: string; mine: boolean; body: string; share?: SharedCard; deleted: boolean; createdAt: string }
/** A pinned message, in one line. */
export interface Pinned { id: string; name: string; mine: boolean; preview: string }
export interface InboxRow {
  id: string;
  other: Profile;
  status: "request" | "active";
  isRequest: boolean; // a request someone sent you, waiting for you
  awaitingReply: boolean; // a request you sent, not accepted yet
  preview: string;
  lastFromMe: boolean;
  lastAt: string;
  unread: boolean;
}
export interface Thread {
  available: boolean;
  other: Profile;
  conversationId?: string;
  status?: "request" | "active";
  isRequest: boolean; // they sent you a request: accept, delete or block
  awaitingReply: boolean; // you sent a request: limited until they accept
  requestsLeft?: number;
  canSend: boolean;
  blockedByMe: boolean;
  cantReason?: string;
  seenAt?: string; // when they last read the chat (only for accepted chats)
  messages: Message[];
  /** Photos, voice, polls and the rest are switched on (supabase/044). */
  extras: boolean;
  pinned: Pinned[];
  plans: Record<string, PlanState>;
}

export const iso = (v: unknown) => (v ? new Date(v as string).toISOString() : undefined);
export const clean = (v: unknown) => (typeof v === "string" ? v.replace(/\r\n/g, "\n").replace(/\n{4,}/g, "\n\n\n").trim().slice(0, MAX_LENGTH) : "");
const pair = (x: string, y: string) => (x < y ? [x, y] : [y, x]) as [string, string];
const side = (c: Row, me: string) => (c.user_a === me ? "a" : "b");

export async function guard<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (e) {
    if (missingTable(e)) throw notSwitchedOn();
    throw e;
  }
}

export async function userByName(tx: Tx, username: string): Promise<Row> {
  const [u] = await tx.query("select * from users where username = $1", [String(username || "").toLowerCase().replace(/^@/, "")]);
  if (!u) throw new AppError(404, "Account not found.");
  return u;
}

/** Who blocked whom, read inside the current transaction (same user_blocks table as lib/blocks.ts). */
async function blockState(tx: Tx, me: string, other: string) {
  if (hiddenDemo(other)) return { byMe: false, byThem: true };
  const rows = await tx.query("select blocker_id from user_blocks where (blocker_id = $1 and blocked_id = $2) or (blocker_id = $2 and blocked_id = $1)", [me, other]);
  return { byMe: rows.some((r) => r.blocker_id === me), byThem: rows.some((r) => r.blocker_id === other) };
}

export const follows = async (tx: Tx, follower: string, followee: string) =>
  (await tx.query("select 1 from follows where follower_id = $1 and followee_id = $2", [follower, followee])).length > 0;

export async function allowsRequests(tx: Tx, userId: string) {
  const [s] = await tx.query("select allow_requests from message_settings where user_id = $1", [userId]);
  return s ? !!s.allow_requests : true;
}

async function conversationBetween(tx: Tx, x: string, y: string) {
  const [a, b] = pair(x, y);
  const [c] = await tx.query("select * from conversations where user_a = $1 and user_b = $2", [a, b]);
  return c ?? null;
}

/** A story's picture leaves the chat when the story does. */
function currentShare(s: SharedCard): SharedCard {
  return s.expires && Date.parse(s.expires) < Date.now() ? { ...s, image: undefined, subtitle: "No longer available" } : s;
}

export function toMessage(r: Row, me: string): Message {
  const deleted = !!r.deleted_at;
  const share = !deleted && r.share ? (typeof r.share === "string" ? JSON.parse(r.share) : r.share) : undefined;
  return { id: r.id, senderId: r.sender_id, mine: r.sender_id === me, body: deleted ? "" : r.body, share: share && currentShare(share), deleted, createdAt: iso(r.created_at)!, changedAt: iso(r.changed_at) };
}

// ---------- shared cards ----------

/** Snapshot of the thing being shared, checked against what the sender can actually see. */
export async function buildShare(tx: Tx, me: string, share: unknown, to?: string): Promise<SharedCard | null> {
  if (!share || typeof share !== "object") return null;
  const { kind, id } = share as { kind?: string; id?: string };
  if (typeof id !== "string" || !id) return null;
  if (kind === "activity") {
    const [a] = await tx.query("select * from activities where id = $1 and status = 'published'", [id]);
    if (!a) throw new AppError(404, "That idea isn't available.");
    return { kind, id, title: a.title, image: thumbOf(present(a, photosInMemory()).media), url: `/activity/${a.id}`, subtitle: a.location || undefined };
  }
  if (kind === "post") {
    const [p] = await tx.query(
      `select p.id, p.caption, ${pictureSql("p")} as picture, u.username from posts p join users u on u.id = p.user_id where p.id = $1 and ${notDemoSql("p.user_id")} and p.status = 'published' and (not p.archived or p.user_id = $2)`,
      [id, me],
    );
    if (!p) throw new AppError(404, "That post isn't available.");
    return { kind, id, title: p.caption?.slice(0, 120) || `Post by @${p.username}`, image: p.picture ?? undefined, url: `/p/${p.id}`, subtitle: `@${p.username}` };
  }
  if (kind === "plan") {
    // Only someone in the plan can share it, and the card carries the plan's invite link.
    const [g] = await tx.query(
      "select g.id, g.title, g.plan_date, g.time_text, g.invite_code from group_plans g join plan_members m on m.plan_id = g.id and m.user_id = $2 where g.id = $1",
      [id, me],
    );
    if (!g) throw new AppError(404, "Plan not found.");
    // Asking someone out opens the invite itself, where only they can answer.
    if (await askRow(tx, id)) {
      const [l] = await tx.query("select token from share_links where kind = 'plan' and target_id = $1 and user_id = $2 and active", [id, me]);
      if (!l) throw new AppError(404, "Plan not found.");
      return { kind, id, title: g.title, url: `/s/${l.token}`, subtitle: "Open it to answer" };
    }
    const date = g.plan_date ? new Date(g.plan_date).toISOString().slice(0, 10) : "";
    const when = [date && new Date(date + "T12:00:00Z").toLocaleDateString("en-CA", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }), g.time_text].filter(Boolean).join(", ");
    return { kind, id, title: g.title, url: `/plan/${g.id}?code=${g.invite_code}`, subtitle: when ? `Plan · ${when}` : "Plan · date to be decided" };
  }
  if (kind === "story") {
    const live = `from stories s join users u on u.id = s.user_id where s.id = $2 and s.expires_at > now() and ${canSeeStorySql("$1")}`;
    const [s] = await tx.query(`select s.id, s.user_id, s.media_kind, s.media_url, s.expires_at, u.username ${live}`, [me, id]);
    if (!s) throw new AppError(404, "This story isn't available any more.");
    // Sending never widens who sees a story: the other person has to be able to see it already.
    if (to && !(await tx.query(`select 1 ${live}`, [to, id])).length) throw new AppError(403, "They can't see this story, so it can't be sent to them.");
    const reply = to === s.user_id;
    return { kind, id, title: reply ? "Replied to a story" : `Story by @${s.username}`, image: to && s.media_kind === "image" ? s.media_url : undefined, url: `/stories/${s.username}?s=${s.id}`, subtitle: reply ? undefined : "Up for 24 hours", expires: new Date(s.expires_at).toISOString() };
  }
  if (kind === "swipe") {
    // The card carries the way in, so only someone in the stack can send it on.
    const [s] = await tx.query("select s.id, s.title, s.code, jsonb_array_length(s.cards) as n from swipe_stacks s join swipe_people p on p.stack_id = s.id and p.user_id = $2 where s.id = $1 and s.ends_at > now()", [id, me]);
    if (!s) throw new AppError(404, "That stack isn't open any more.");
    return { kind, id, title: s.title, url: `/swipe/${s.id}?code=${s.code}`, subtitle: `${s.n} things to do. Swipe, and see what you both picked.` };
  }
  if (kind === "year") {
    // The card carries the board's invite link, so only someone on the board can send it, and only while the link is on.
    const [b] = await tx.query(
      `select b.name, b.token, (select count(*)::int from year_people x where x.board_id = b.id and x.status = 'in') as n, u.invite_code
         from year_boards b join year_people p on p.board_id = b.id and p.user_id = $2 and p.status = 'in' join users u on u.id = $2 where b.id = $1 and b.link_on`, [id, me]);
    if (!b) throw new AppError(404, "That board's invite link is off.");
    return { kind, id, title: b.name, url: yearJoinPath(b.token, b.invite_code ?? undefined), subtitle: `${b.n === 1 ? "Just me so far" : `${b.n} people`}. Add your goals and we'll cheer each other on.` };
  }
  if (kind === "schedule") {
    const s = await pageSection(id, me, tx);
    if (!s) throw new AppError(404, "That schedule isn't available.");
    const image = s.items.find((i) => i.imageUrl)?.imageUrl ?? s.owner.avatarUrl;
    return { kind, id, title: `${s.owner.name}: ${s.section.title}`, image, url: sectionPath(s.owner, id), subtitle: `@${s.owner.username} · ${KIND_INFO[s.section.kind].dated ? "tap to see what's next" : KIND_INFO[s.section.kind].label}` };
  }
  if (kind === "event") {
    const i = await pageItem(id, me, tx);
    if (!i) throw new AppError(404, "That isn't available.");
    return {
      kind, id, title: `${i.owner.name}: ${i.item.title}`, image: i.item.imageUrl ?? i.owner.avatarUrl, url: itemPath(i.owner, id),
      subtitle: [i.item.status === "cancelled" && "Cancelled", whenLabel(i.item), i.item.venue, i.item.priceText].filter(Boolean).join(" · ") || `@${i.owner.username}`,
    };
  }
  if (kind === "cityEvent") {
    const [e] = await tx.query("select id, title, venue, time_text, image_url, image_credit, starts_on, ends_on from city_events where id = $1 and status = 'published'", [id]);
    if (!e) throw new AppError(404, "That event isn't available.");
    const now = listedAt(id, { title: e.title, venue: e.venue });
    const day = (v: unknown) => (v ? new Date(v as string).toISOString().slice(0, 10) : "");
    const days = [...new Set([day(e.starts_on), day(e.ends_on)].filter(Boolean))].map(dayLabel).join(" to ");
    // A photo that needs a credit stays on the event's own page, where there's room for one.
    return { kind, id, title: now.title, image: e.image_credit ? undefined : e.image_url || undefined, url: `/events/${e.id}`, subtitle: [days, e.time_text, now.venue].filter(Boolean).join(" · "), date: !e.ends_on || day(e.ends_on) === day(e.starts_on) ? day(e.starts_on) || undefined : undefined };
  }
  if (kind === "profile") {
    const [u] = await tx.query(`select u.* from users u where u.username = $1 and u.suspended_at is null and ${notBlockedSql("$2", "u.id")}`, [id, me]);
    if (!u) throw new AppError(404, "That profile isn't available.");
    const p = toProfile(u);
    return { kind, id, title: p.name || p.username, image: p.avatarUrl, url: `/u/${p.username}`, subtitle: `@${p.username}` };
  }
  if (kind === "guide") {
    const [g] = await tx.query("select g.id, g.title, u.username from creator_guides g join users u on u.id = g.user_id where g.id = $1 and g.status = 'published' and u.account_type = 'creator'", [id]);
    if (!g) throw new AppError(404, "That guide isn't available.");
    return { kind, id, title: g.title, url: `/g/${g.id}`, subtitle: `Guide by @${g.username}` };
  }
  if (kind === "board") {
    // One of your own boards, by the public link you turned on. Turning the link off closes this too.
    const [b] = await tx.query("select s.token, u.name, u.username, lb.name as board from share_links s join users u on u.id = s.user_id left join life_boards lb on lb.id = s.target_id where s.token = $1 and s.user_id = $2 and s.kind = 'board' and s.active", [id, me]);
    if (!b) throw new AppError(404, "Turn on your board's link first.");
    return { kind, id, title: b.board || `${b.name || b.username}'s Life Board`, url: `/s/${b.token}`, subtitle: b.board ? `${b.name || b.username}'s board` : "Life Board" };
  }
  throw new AppError(400, "That can't be shared in a message.");
}

/** A listed place or event for a poll, checked the same way as a shared card. */
export const findCard = (me: string): FindCard => (tx, ref) => buildShare(tx, me, ref);

// ---------- sending ----------

/** One limit across every chat, one-to-one and group. */
export async function notTooFast(tx: Tx, me: string) {
  const [{ n }] = await tx.query("select count(*)::int as n from messages where sender_id = $1 and created_at > now() - interval '1 minute'", [me]);
  if (n >= PER_MINUTE) throw new AppError(429, "You're sending messages very fast. Wait a minute and try again.");
}

/** Send a message (words, a shared card, photos, a poll and so on) to someone by username. */
export async function sendMessage(me: string, username: string, input: Outgoing): Promise<Message> {
  if (input.share) await sitePhotoMap(); // read before the transaction, for the card's photo
  const sent = await guard(async () => {
    const files = await readyFiles(me, input);
    const d = await db();
    return d.transaction(async (tx) => {
      const other = await userByName(tx, username);
      if (other.id === me) throw new AppError(400, "You can't message yourself.");
      const body = clean(input.text);
      const share = await buildShare(tx, me, input.share, other.id);
      if (!body && !share && !files.length && !input.poll && !input.sticker) throw new AppError(400, "Write a message first.");

      const b = await blockState(tx, me, other.id);
      if (b.byMe) throw new AppError(403, "You blocked this account. Unblock them to send a message.");
      if (b.byThem) throw new AppError(403, "You can't message this account.");

      await notTooFast(tx, me);

      const t = now();
      let c = await conversationBetween(tx, me, other.id);
      if (!c) {
        // They follow you: straight to their chats. Otherwise it's a request (if they allow those).
        const status = (await follows(tx, other.id, me)) ? "active" : "request";
        if (status === "request") {
          if (!(await allowsRequests(tx, other.id))) throw new AppError(403, `@${other.username} only gets messages from people they follow.`);
          const [{ n }] = await tx.query("select count(*)::int as n from conversations where started_by = $1 and status = 'request' and created_at > now() - interval '1 day'", [me]);
          if (n >= NEW_REQUESTS_PER_DAY) throw new AppError(429, "You've sent a lot of message requests today. Try again tomorrow.");
        }
        const [a, bb] = pair(me, other.id);
        const id = newId("cnv");
        await tx.query(
          "insert into conversations (id, user_a, user_b, status, started_by, last_message_at, created_at) values ($1,$2,$3,$4,$5,$6,$6) on conflict (user_a, user_b) do nothing",
          [id, a, bb, status, me, t],
        );
        c = await conversationBetween(tx, me, other.id);
      } else if (c.status === "request") {
        if (c.started_by === me) {
          // Still waiting on them. If they now follow you, it becomes a normal chat.
          if (await follows(tx, other.id, me)) {
            await tx.query("update conversations set status = 'active' where id = $1", [c.id]);
          } else {
            const [{ n }] = await tx.query("select count(*)::int as n from messages where conversation_id = $1 and sender_id = $2 and deleted_at is null", [c.id, me]);
            if (n >= REQUEST_LIMIT) throw new AppError(429, `You can send ${REQUEST_LIMIT} messages until @${other.username} accepts your request.`);
          }
        } else {
          // Replying to a request accepts it.
          await tx.query("update conversations set status = 'active' where id = $1", [c.id]);
        }
      }
      // Nobody gets a photo or a recording from someone they haven't said yes to.
      const [{ status }] = await tx.query("select status from conversations where id = $1", [c.id]);
      if (files.length && status !== "active") throw new AppError(403, `You can send photos, videos and voice messages once @${other.username} accepts your request.`);
      const more = await prepare(tx, me, { conversationId: c.id }, input, files, findCard(me));
      const id = newId("msg");
      await tx.query("insert into messages (id, conversation_id, sender_id, body, share, created_at) values ($1,$2,$3,$4,$5,$6)", [id, c.id, me, body, share ? JSON.stringify(share) : null, t]);
      await tx.query(`update conversations set last_message_at = $2, ${side(c, me)}_read_at = $2 where id = $1`, [c.id, t]);
      await finish(tx, me, id, more);
      const [row] = await tx.query("select * from messages where id = $1", [id]);
      return (await withExtras(tx, me, [row], [toMessage(row, me)], previewRow))[0];
    });
  });
  await afterResponse(() => alertPhone(sent.id));
  return sent;
}

/**
 * Tell the other person's phone about a new message: who it's from, never what it says. Skipped when
 * they have the chat open (it checks in every few seconds). When they already got an alert for this chat in
 * the last 10 minutes and haven't looked yet, that alert and the number on the icon go up without a sound.
 * A request from someone new alerts for its first message only, not at night, and only a few times a day.
 */
async function alertPhone(messageId: string) {
  const [m] = await (await db()).query(
    `select x.*, u.name, u.username,
            exists (select 1 from messages e where e.conversation_id = x.conversation_id and e.sender_id = x.sender_id and e.id <> x.id and e.created_at <= x.created_at
              and e.created_at > x.created_at - interval '10 minutes' and (x.read_at is null or e.created_at > x.read_at)) as told,
            (select count(*)::int from messages e where e.conversation_id = x.conversation_id and e.sender_id = x.sender_id and e.deleted_at is null
              and (x.read_at is null or e.created_at > x.read_at)) as unread
       from (
       select m.id, m.conversation_id, m.sender_id, m.created_at, c.status,
              case when c.user_a = m.sender_id then c.user_b else c.user_a end as to_id,
              case when c.user_a = m.sender_id then c.b_read_at else c.a_read_at end as read_at
         from messages m join conversations c on c.id = m.conversation_id where m.id = $1) x
       join users u on u.id = x.sender_id
      where (x.read_at is null or x.read_at < x.created_at - interval '15 seconds')
        and not (x.status = 'request' and exists (select 1 from messages e where e.conversation_id = x.conversation_id and e.sender_id = x.sender_id and e.id <> x.id and e.created_at <= x.created_at))`,
    [messageId],
  );
  if (!m) return;
  const who = m.name || m.username;
  const request = m.status === "request";
  if (request && !(await strangerMayBuzz(m.to_id, m.conversation_id))) return;
  await sendPush(m.to_id, "messages", { title: request ? `${who} wants to send you a message` : `${who} sent you ${m.unread > 1 ? `${m.unread} messages` : "a message"}`, url: `/messages/${m.username}`, tag: `chat:${m.conversation_id}`, quiet: request, silent: m.told });
}

/** Send the same idea, post or plan to a few people at once, with an optional note. */
export async function shareToPeople(me: string, usernames: unknown, share: unknown, note?: unknown) {
  const names = [...new Set((Array.isArray(usernames) ? usernames : []).filter((n): n is string => typeof n === "string"))].slice(0, 15);
  if (!names.length) throw new AppError(400, "Pick who to send it to.");
  const sent: string[] = [];
  const failed: { username: string; error: string }[] = [];
  for (const u of names) {
    try {
      await sendMessage(me, u, { share, text: note });
      sent.push(u);
    } catch (e) {
      if (e instanceof AppError && e.status !== 503) failed.push({ username: u, error: e.message });
      else throw e;
    }
  }
  return { sent, failed };
}

// ---------- reading ----------

const SENT: Record<ShareKind, string> = {
  activity: "an idea", post: "a post", plan: "a plan", story: "a story", schedule: "a page section", event: "something from a page", cityEvent: "an event", profile: "a profile", guide: "a guide", board: "a Life Board", swipe: "a stack to swipe", year: "a 2027 board",
};

/** The one-line version of a message, for the list of chats. */
export function previewOf(m: { deleted: boolean; body: string; share?: SharedCard | null; extra?: Extra | null }): string {
  if (m.deleted) return "Message removed";
  if (m.body) return m.body.split("\n")[0].slice(0, 90);
  const extra = describeExtra(m.extra);
  if (extra) return extra;
  return m.share ? `Sent ${SENT[m.share.kind] ?? "an idea"}: ${m.share.title}` : "";
}

const json = <T,>(v: unknown) => (v ? ((typeof v === "string" ? JSON.parse(v) : v) as T) : null);
export const previewRow = (r: Row) => previewOf({ deleted: !!r.deleted_at, body: r.body, share: json(r.share), extra: json(r.extra) });
export const toPinned = (me: string) => (r: Row): Pinned => ({ id: r.id, name: r.u_name || r.u_username, mine: r.sender_id === me, preview: previewRow(r) });

/** Your chats and your message requests, newest first. */
export async function inbox(me: string): Promise<{ available: boolean; chats: InboxRow[]; requests: InboxRow[] }> {
  try {
    const rows = await (await db()).query(
      `select c.*, u.id as o_id, u.username as o_username, u.name as o_name, u.bio as o_bio, u.avatar_url as o_avatar_url, u.account_type as o_account_type, u.is_demo as o_is_demo,
              m.body as m_body, m.share as m_share, to_jsonb(m)->'extra' as m_extra, m.sender_id as m_sender, m.deleted_at as m_deleted, m.created_at as m_at,
              case when c.user_a = $1 then c.a_read_at else c.b_read_at end as my_read,
              case when c.user_a = $1 then c.a_cleared_at else c.b_cleared_at end as my_cleared
         from conversations c
         join users u on u.id = case when c.user_a = $1 then c.user_b else c.user_a end
         left join lateral (select * from messages x where x.conversation_id = c.id order by x.created_at desc limit 1) m on true
        where (c.user_a = $1 or c.user_b = $1) and ${notDemoSql("u.id")}
          and not exists (select 1 from user_blocks b where b.blocker_id = $1 and b.blocked_id = u.id)
        order by c.last_message_at desc limit 200`,
      [me],
    );
    const chats: InboxRow[] = [];
    const requests: InboxRow[] = [];
    for (const r of rows) {
      if (!r.m_at) continue;
      // A chat you deleted comes back only when there's something new in it.
      if (r.my_cleared && new Date(r.m_at) <= new Date(r.my_cleared)) continue;
      const share = r.m_share ? (typeof r.m_share === "string" ? JSON.parse(r.m_share) : r.m_share) : null;
      const fromMe = r.m_sender === me;
      const preview = previewOf({ deleted: !!r.m_deleted, body: r.m_body, share, extra: json(r.m_extra) });
      const row: InboxRow = {
        id: r.id, status: r.status,
        other: toProfile({ id: r.o_id, username: r.o_username, name: r.o_name, bio: r.o_bio, avatar_url: r.o_avatar_url, account_type: r.o_account_type, is_demo: r.o_is_demo }),
        isRequest: r.status === "request" && r.started_by !== me,
        awaitingReply: r.status === "request" && r.started_by === me,
        preview, lastFromMe: fromMe, lastAt: iso(r.m_at)!,
        unread: !fromMe && (!r.my_read || new Date(r.m_at) > new Date(r.my_read)),
      };
      (row.isRequest ? requests : chats).push(row);
    }
    return { available: true, chats, requests };
  } catch (e) {
    if (missingTable(e)) return { available: false, chats: [], requests: [] };
    throw e;
  }
}

/** For the badge in the top bar: chats with something new, plus new requests. */
export async function unreadMessages(me: string): Promise<number> {
  const { chats, requests } = await inbox(me);
  return chats.filter((c) => c.unread).length + requests.filter((r) => r.unread).length;
}

/** One chat with someone. Opening it marks it read (but a request isn't marked "seen" for the sender). */
export async function getThread(me: string, username: string, opts: { after?: string; markRead?: boolean } = {}): Promise<Thread> {
  const d = await db();
  const other = await userByName(d, username);
  const profile = toProfile(other);
  if (other.id === me) throw new AppError(400, "You can't message yourself.");
  try {
    const b = await blockState(d, me, other.id);
    const c = await conversationBetween(d, me, other.id);
    const s = c ? side(c, me) : "a";
    const theirSide = s === "a" ? "b" : "a";
    const cleared = c?.[`${s}_cleared_at`];
    // Look back a little, as in a group: something can land just after a newer message was handed over.
    const after = opts.after && !isNaN(Date.parse(opts.after)) ? new Date(Date.parse(opts.after) - 10_000).toISOString() : null;
    const extras = await extrasOn();
    const msgs = c
      ? await d.query(
          `select * from (select * from messages where conversation_id = $1 and ($2::timestamptz is null or created_at > $2) and ($3::timestamptz is null or created_at > $3${extras ? " or changed_at > $3" : ""})
             order by created_at desc limit 300) x order by created_at`,
          [c.id, cleared ?? null, after],
        )
      : [];
    if (c && opts.markRead !== false) await d.query(`update conversations set ${s}_read_at = now() where id = $1`, [c.id]);

    const isRequest = !!c && c.status === "request" && c.started_by !== me;
    const awaitingReply = !!c && c.status === "request" && c.started_by === me;
    let requestsLeft: number | undefined;
    let cantReason: string | undefined;
    if (b.byMe) cantReason = "You blocked this account.";
    else if (b.byThem) cantReason = "You can't message this account.";
    else if (!c && !(await follows(d, other.id, me)) && !(await allowsRequests(d, other.id))) cantReason = `@${other.username} only gets messages from people they follow.`;
    else if (awaitingReply && !(await follows(d, other.id, me))) {
      const [{ n }] = await d.query("select count(*)::int as n from messages where conversation_id = $1 and sender_id = $2 and deleted_at is null", [c.id, me]);
      requestsLeft = Math.max(0, REQUEST_LIMIT - n);
      if (!requestsLeft) cantReason = `You can send more once @${other.username} accepts your request.`;
    }
    return {
      available: true, other: profile, conversationId: c?.id, status: c?.status, isRequest, awaitingReply, requestsLeft,
      canSend: !cantReason, blockedByMe: b.byMe, cantReason,
      // "Seen" only shows in accepted chats, so a request never tells the sender it was read.
      seenAt: c && c.status === "active" && !b.byThem ? iso(c[`${theirSide}_read_at`]) : undefined,
      messages: b.byThem ? [] : await withExtras(d, me, msgs, msgs.map((m) => toMessage(m, me)), previewRow),
      extras,
      pinned: c && !b.byThem ? (await pinnedIn(d, { conversationId: c.id }, cleared ?? null, me)).map(toPinned(me)) : [],
      plans: c && !b.byThem ? await plansIn(d, me, { conversationId: c.id }, cleared ?? null) : {},
    };
  } catch (e) {
    if (missingTable(e)) return { available: false, other: profile, isRequest: false, awaitingReply: false, canSend: false, blockedByMe: false, messages: [], extras: false, pinned: [], plans: {} };
    throw e;
  }
}

// ---------- managing chats ----------

async function myConversation(tx: Tx, me: string, username: string) {
  const other = await userByName(tx, username);
  const c = await conversationBetween(tx, me, other.id);
  if (!c) throw new AppError(404, "Chat not found.");
  return { c, other };
}

/** Accept a message request: it moves to your chats and they can keep messaging you. */
export async function acceptRequest(me: string, username: string) {
  await guard(async () => {
    const d = await db();
    const { c } = await myConversation(d, me, username);
    if (c.status === "request" && c.started_by !== me) await d.query("update conversations set status = 'active' where id = $1", [c.id]);
  });
}

/** Delete a chat. A request you delete is gone for both of you; a normal chat is cleared just for you. */
export async function deleteConversation(me: string, username: string) {
  await guard(async () => {
    const d = await db();
    const { c } = await myConversation(d, me, username);
    if (c.status === "request" && c.started_by !== me) {
      await d.query("delete from conversations where id = $1", [c.id]);
      await sweepChatFiles();
    }
    else await d.query(`update conversations set ${side(c, me)}_cleared_at = now() where id = $1`, [c.id]);
  });
}

/** Unsend one of your own messages. It shows as "Message removed" for everyone in the chat. */
export async function unsendMessage(me: string, messageId: string) {
  await guard(async () => {
    const d = await db();
    const [m] = await d.query("select * from messages where id = $1", [messageId]);
    if (!m || m.sender_id !== me || m.event) throw new AppError(404, "Message not found.");
    await d.transaction(async (tx) => {
      await tx.query("update messages set deleted_at = now(), body = '', share = null where id = $1", [messageId]);
      await clearExtras(tx, messageId);
    });
    await sweepChatFiles();
  });
}

/** Change the words of a message you sent a moment ago. */
export const editMessage = (me: string, messageId: string, text: unknown) => editWords(me, messageId, clean(text));

/** Block or unblock someone from a chat. Same block list as profiles (lib/blocks.ts): it also removes follows both ways. */
export async function setBlock(me: string, username: string, block: boolean) {
  await setAccountBlock(me, username, block);
}

/** What a reported message held, in words: its text, then anything else on it. A poll keeps its choices too. */
function evidence(m: Row): string {
  const extra = json<Extra>(m.extra);
  const share = json<SharedCard>(m.share);
  return [m.body, share && `Shared: ${share.title}`, describeExtra(extra), extra?.poll?.options.map((o) => o.text).join(", ")].filter(Boolean).join("\n");
}

/** Report a message someone sent you. Curators see only that message. */
export async function reportMessage(me: string, messageId: string, reason: unknown) {
  await guard(async () => {
    const d = await db();
    const [m] = await d.query("select m.*, c.user_a, c.user_b from messages m left join conversations c on c.id = m.conversation_id where m.id = $1", [messageId]);
    const inChat = m?.group_id
      ? (await d.query("select 1 from group_chat_members where chat_id = $1 and user_id = $2 and status = 'active' and visible_from <= $3", [m.group_id, me, m.created_at])).length > 0
      : m?.user_a === me || m?.user_b === me;
    if (!m || !inChat || m.event || m.sender_id === me) throw new AppError(404, "Message not found.");
    await d.query(
      "insert into message_reports (id, message_id, reporter_id, reason, created_at) values ($1,$2,$3,$4,$5) on conflict (message_id, reporter_id) do nothing",
      [newId("mrp"), messageId, me, clean(reason).slice(0, 500), now()],
    );
    // Keep what it said, so unsending it afterwards doesn't erase the evidence.
    await d.query("update message_reports set snapshot = coalesce(snapshot, $3) where message_id = $1 and reporter_id = $2", [
      messageId, me, evidence(m),
    ]).catch(() => {});
  });
}

export async function getMessageSettings(me: string): Promise<{ available: boolean; allowRequests: boolean }> {
  try {
    return { available: true, allowRequests: await allowsRequests(await db(), me) };
  } catch (e) {
    if (missingTable(e)) return { available: false, allowRequests: true };
    throw e;
  }
}

export async function saveMessageSettings(me: string, allowRequests: boolean) {
  await guard(async () => {
    await (await db()).query(
      "insert into message_settings (user_id, allow_requests, updated_at) values ($1,$2,$3) on conflict (user_id) do update set allow_requests = excluded.allow_requests, updated_at = excluded.updated_at",
      [me, !!allowRequests, now()],
    );
  });
}

// ---------- curators ----------

async function requireAdmin(tx: Tx, userId: string) {
  const [u] = await tx.query("select role from users where id = $1", [userId]);
  if (u?.role !== "admin") throw new AppError(403, "Admins only.");
}

export interface MessageReport { id: string; messageId: string; reason: string; body: string; share?: SharedCard; sender: string; reporter: string; inGroup: boolean; createdAt: string; files: { id: string; kind: string }[] }

export async function adminMessageReports(adminId: string): Promise<MessageReport[]> {
  const d = await db();
  await requireAdmin(d, adminId);
  try {
    const rows = await d.query(
      `select r.*, m.id as message_id, m.body, m.share, m.conversation_id is null as in_group, s.username as sender, p.username as reporter
         from message_reports r join messages m on m.id = r.message_id join users s on s.id = m.sender_id join users p on p.id = r.reporter_id
        where r.status = 'open' order by r.created_at limit 200`,
    );
    const files = rows.length && (await extrasOn()) ? await d.query("select id, kind, message_id from chat_files where message_id = any($1::text[]) and not gone order by position", [rows.map((r) => r.message_id)]) : [];
    return rows.map((r) => ({
      files: files.filter((f) => f.message_id === r.message_id).map((f) => ({ id: f.id, kind: f.kind })),
      id: r.id, messageId: r.message_id, reason: r.reason, body: r.snapshot || r.body || "", share: r.share ? (typeof r.share === "string" ? JSON.parse(r.share) : r.share) : undefined,
      sender: r.sender, reporter: r.reporter, inGroup: !!r.in_group, createdAt: iso(r.created_at)!,
    }));
  } catch (e) {
    if (missingTable(e)) return [];
    throw e;
  }
}

/** Remove the reported message (it shows as removed to everyone in the chat) or dismiss the report. */
export async function adminResolveMessageReport(adminId: string, reportId: string, remove: boolean) {
  await guard(async () => {
    const d = await db();
    await requireAdmin(d, adminId);
    const [r] = await d.query("select message_id from message_reports where id = $1", [reportId]);
    if (!r) throw new AppError(404, "Report not found.");
    if (remove) {
      await d.query("update messages set deleted_at = now(), body = '', share = null where id = $1", [r.message_id]);
      await d.query("update message_reports set status = 'removed' where message_id = $1 and status = 'open'", [r.message_id]);
      await clearExtras(d, r.message_id);
    } else {
      await d.query("update message_reports set status = 'dismissed' where id = $1", [reportId]);
    }
    await releaseFiles(d, r.message_id);
  });
}

/** For "Download my data": the messages you sent, who you blocked, your message setting. */
export async function exportMessages(me: string) {
  const d = await db();
  const q = async (sql: string) => {
    try {
      return await d.query(sql, [me]);
    } catch (e) {
      if (missingTable(e)) return [];
      throw e;
    }
  };
  return {
    ...(await exportExtras(me)),
    messagesSent: await q(
      `select u.username as to_username, m.body, m.share, m.deleted_at, m.created_at from messages m join conversations c on c.id = m.conversation_id
         join users u on u.id = case when c.user_a = $1 then c.user_b else c.user_a end where m.sender_id = $1 order by m.created_at`,
    ),
    blockedAccounts: await q("select u.username, b.created_at from user_blocks b join users u on u.id = b.blocked_id where b.blocker_id = $1"),
    messageSettings: (await q("select allow_requests from message_settings where user_id = $1"))[0] ?? null,
  };
}
