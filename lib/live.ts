// What's new while the app is open: the two numbers in the top bar, and anything that arrived since
// the page last asked, so it can be shown as a banner. The open page asks every 20 seconds.
import { listGroups } from "./groupChats";
import { inbox } from "./messages";
import { listNotifications, unreadCount, type NotifyKind } from "./notifications";

/** Only things from a person who is waiting on you. Reactions, comments and reminders just raise the number on the bell. */
const BANNER_KINDS = new Set<NotifyKind>(["new_follower", "invite_joined", "plan_invite", "plan_rsvp", "plan_change", "board_invite"]);
/** Asks again for the last few seconds, so nothing saved while the last answer was being put together is missed. */
const OVERLAP_MS = 5_000;

export interface LiveItem { id: string; icon: "chat" | "adduser" | "people"; title: string; body: string; url: string; at: string }
export interface Live { now: string; messages: number; alerts: number; fresh: LiveItem[] }

export async function getLive(me: string, since?: string | null): Promise<Live> {
  const now = new Date().toISOString();
  const from = since && !isNaN(Date.parse(since)) ? Date.parse(since) - OVERLAP_MS : null;
  const isNew = (at: string) => from !== null && Date.parse(at) > from;
  const [{ chats, requests }, groups, alerts] = await Promise.all([inbox(me), listGroups(me), unreadCount(me)]);
  const unread = [...chats, ...requests].filter((c) => c.unread);
  const unreadGroups = groups.filter((g) => g.unread && !g.muted);
  const fresh: LiveItem[] = [];
  for (const c of unread) {
    if (!isNew(c.lastAt)) continue;
    const who = c.other.name || c.other.username;
    // A stranger's words wait until you open the request.
    fresh.push({
      id: `${c.id}:${c.lastAt}`, icon: "chat", url: `/messages/${c.other.username}`, at: c.lastAt,
      ...(c.isRequest ? { title: `${who} wants to send you a message`, body: "Open it to accept or delete." } : { title: `${who} sent you a message`, body: c.preview }),
    });
  }
  for (const g of unreadGroups) {
    if (isNew(g.lastAt)) fresh.push({ id: `${g.id}:${g.lastAt}`, icon: "chat", url: `/messages/g/${g.id}`, at: g.lastAt, title: g.isRequest ? `You're invited to ${g.name}` : `New message in ${g.name}`, body: g.isRequest ? "Open it to join or say no." : g.preview });
  }
  if (from !== null && alerts) {
    for (const n of (await listNotifications(me, 10)).items) {
      if (!n.read && n.url && BANNER_KINDS.has(n.kind) && isNew(n.createdAt)) fresh.push({ id: n.id, icon: n.kind === "new_follower" || n.kind === "invite_joined" ? "adduser" : "people", title: n.title, body: n.body === n.title ? "" : n.body, url: n.url, at: n.createdAt });
    }
  }
  fresh.sort((a, b) => a.at.localeCompare(b.at));
  return { now, messages: unread.length + unreadGroups.length, alerts, fresh };
}
