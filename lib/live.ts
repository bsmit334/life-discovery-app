// What's new while the app is open: the two numbers in the top bar, and anything that arrived since
// the page last asked, so it can be shown as a banner. The open page asks every 20 seconds.
import { listGroups } from "./groupChats";
import { inbox } from "./messages";
import { unreadTotal } from "./unread";
import { listNotifications, unreadCount, type NotifyKind } from "./notifications";

/** Every kind of notification gets a banner. These carry someone's own words, which wait until you open them. */
const TITLE_ONLY = new Set<NotifyKind>(["comment", "reaction", "story", "year_news"]);
const ICONS: Partial<Record<NotifyKind, LiveItem["icon"]>> = {
  new_follower: "adduser", invite_joined: "adduser", plan_invite: "people", plan_rsvp: "people", plan_change: "people", friend_going: "people", match: "people",
  board_invite: "board", board_item: "board", year_invite: "people", year_news: "spark", weekly_picks: "compass", claim: "store", schedule_change: "calendar",
};
/** Asks again for the last few seconds, so nothing saved while the last answer was being put together is missed. */
const OVERLAP_MS = 5_000;

export interface LiveItem { id: string; icon: "chat" | "adduser" | "people" | "board" | "compass" | "store" | "calendar" | "spark" | "bell"; kind: "message" | "alert"; title: string; body: string; url: string; at: string }
/** `messages` counts chats with something new. `unread` counts the messages in them, for the app's icon, and `waiting` names those chats. */
export interface Live { now: string; messages: number; alerts: number; unread: number; waiting: string[]; fresh: LiveItem[] }

export async function getLive(me: string, since?: string | null): Promise<Live> {
  const now = new Date().toISOString();
  const from = since && !isNaN(Date.parse(since)) ? Date.parse(since) - OVERLAP_MS : null;
  const isNew = (at: string) => from !== null && Date.parse(at) > from;
  const [{ chats, requests }, groups, alerts] = await Promise.all([inbox(me), listGroups(me), unreadCount(me)]);
  const unread = [...chats, ...requests].filter((c) => c.unread);
  const unreadGroups = groups.filter((g) => g.unread && !g.muted);
  const waiting = [...unread, ...unreadGroups].map((c) => c.id);
  const fresh: LiveItem[] = [];
  for (const c of unread) {
    if (!isNew(c.lastAt)) continue;
    const who = c.other.name || c.other.username;
    // A stranger's words wait until you open the request.
    fresh.push({
      id: `${c.id}:${c.lastAt}`, icon: "chat", kind: "message", url: `/messages/${c.other.username}`, at: c.lastAt,
      ...(c.isRequest ? { title: `${who} wants to send you a message`, body: "Open it to accept or delete." } : { title: `${who} sent you a message`, body: c.preview }),
    });
  }
  for (const g of unreadGroups) {
    if (isNew(g.lastAt)) fresh.push({ id: `${g.id}:${g.lastAt}`, icon: "chat", kind: "message", url: `/messages/g/${g.id}`, at: g.lastAt, title: g.isRequest ? `You're invited to ${g.name}` : `New message in ${g.name}`, body: g.isRequest ? "Open it to join or say no." : g.preview });
  }
  if (from !== null && alerts) {
    for (const n of (await listNotifications(me, 30)).items) {
      if (n.read || !isNew(n.createdAt)) continue;
      // Some repeat the title at the start of the body, for email.
      const body = TITLE_ONLY.has(n.kind) || n.body === n.title ? "" : n.body.startsWith(`${n.title}. `) ? n.body.slice(n.title.length + 2) : n.body;
      fresh.push({ id: n.id, icon: ICONS[n.kind] ?? "bell", kind: "alert", title: n.title, body, url: n.url ?? "/notifications", at: n.createdAt });
    }
  }
  fresh.sort((a, b) => a.at.localeCompare(b.at));
  return { now, messages: waiting.length, alerts, unread: waiting.length ? await unreadTotal(me) : 0, waiting, fresh };
}
