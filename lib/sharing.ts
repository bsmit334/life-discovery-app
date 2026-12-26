// Social sharing: who can see your Life Board, and the "Following" feed of what people you follow
// are up to. Life Boards are private unless you choose otherwise. A shared board shows titles and
// photos only: never notes, goals, your Journey or anything you wrote.
import { eventImage } from "./photoFilter";
import { db } from "./db";
import { listedAt, previewPhotosOn } from "./cityEvents";
import { AppError, missingTable, notSwitchedOn } from "./errors";
import { getBoardStyle, setShown, type Shown } from "./boardStyle";
import { cleanStyle } from "./boardTheme";
import { hiddenSections, inHidden } from "./boardView";
import { cityToday, mutualSql, notBlockedSql, nightLabel } from "./going";
import { listed } from "./listed";
import { toProfile } from "./repo";
import { POST_VIEW_SQL, toView } from "./social";
import type { SharedCover } from "./boards";
import type { Activity, BoardState, PostView, Profile } from "./types";

export const BOARD_VISIBILITIES = ["private", "friends", "public"] as const;
export type BoardVisibility = (typeof BOARD_VISIBILITIES)[number];
export const BOARD_VISIBILITY_LABELS: Record<BoardVisibility, { label: string; hint: string }> = {
  private: { label: "Only me", hint: "Your board stays private, and its share link is turned off." },
  friends: { label: "Friends", hint: "People you follow who follow you back can see it on your profile." },
  public: { label: "Everyone", hint: "Any member can see it on your profile." },
};
const clean = (v: unknown): BoardVisibility => (BOARD_VISIBILITIES.includes(v as BoardVisibility) ? (v as BoardVisibility) : "private");

const columnMissing = (e: unknown) => missingTable(e) || /column .* does not exist/i.test(String((e as Error)?.message));

export async function getBoardVisibility(userId: string): Promise<{ available: boolean; visibility: BoardVisibility }> {
  try {
    const [r] = await (await db()).query("select board_visibility from users where id = $1", [userId]);
    return { available: true, visibility: clean(r?.board_visibility) };
  } catch (e) {
    if (columnMissing(e)) return { available: false, visibility: "private" };
    throw e;
  }
}

/**
 * Whether a board has a public link that works right now. Your Life Board's works whatever the setting is;
 * another board's only while that board is open to everyone (see updateBoard).
 */
export async function boardLinkOn(userId: string, boardId = "board"): Promise<boolean> {
  try {
    return (await (await db()).query("select 1 from share_links where user_id = $1 and kind = 'board' and target_id = $2 and active", [userId, boardId])).length > 0;
  } catch (e) {
    if (columnMissing(e)) return false;
    throw e;
  }
}

/** `shown` is what the person picked in the same step. Left out, what others see doesn't change. */
export async function setBoardVisibility(userId: string, visibility: unknown, shown?: Shown): Promise<{ visibility: BoardVisibility }> {
  if (!BOARD_VISIBILITIES.includes(visibility as BoardVisibility)) throw new AppError(400, "Pick who can see your board.");
  try {
    // Going private forgets it, so opening the board again always starts with a fresh choice.
    const show = visibility === "private" ? { look: false, plans: false, pics: false } : shown;
    // What shows is settled before the board opens, so nobody gets a glimpse of more than was picked.
    if (show) await setShown(userId, show);
    await (await db()).query("update users set board_visibility = $2 where id = $1", [userId, visibility]);
    // "Only me" means only you: the public link stops working too. You can turn it back on.
    if (visibility === "private" && (await boardLinkOn(userId))) await (await db()).query("update share_links set active = false where user_id = $1 and kind = 'board' and target_id = 'board'", [userId]);
  } catch (e) {
    if (columnMissing(e)) throw notSwitchedOn();
    throw e;
  }
  return { visibility: visibility as BoardVisibility };
}

/** SQL: may viewer $1 see the board of the user in column `owner` (with board_visibility in `vis`)? */
const boardVisibleSql = (owner: string, vis: string) =>
  `(${owner} = $1 or ($1 <> 'guest' and ${notBlockedSql("$1", owner)} and (${vis} = 'public' or (${vis} = 'friends' and ${mutualSql("$1", owner)}))))`;

/** SQL: this save (alias `b`) hasn't been taken off its owner's Life Board. What you take off, others stop seeing too. */
export const stillOnSql = (b: string) =>
  `not exists (select 1 from board_styles bs, jsonb_array_elements_text(coalesce(bs.style->'off', '[]'::jsonb)) o
     where bs.user_id = ${b}.user_id and (o = ${b}.id or right(o, length(${b}.id) + 1) = '.' || ${b}.id))`;

export interface SharedTile { id: string; title: string; state: BoardState; activity?: Activity; cover?: SharedCover }

/** May this viewer see this person's Life Board at all? */
export async function mayView(viewerId: string, ownerId: string): Promise<boolean> {
  try {
    const [r] = await (await db()).query(`select ${boardVisibleSql("u.id", "u.board_visibility")} as ok from users u where u.id = $2`, [viewerId, ownerId]);
    return !!r?.ok;
  } catch (e) {
    if (columnMissing(e)) return false;
    throw e;
  }
}

/** Someone's Life Board as a simple grid, or null if it isn't shared with this viewer. */
export async function boardForViewer(ownerId: string, viewerId: string): Promise<SharedTile[] | null> {
  try {
    if (!(await mayView(viewerId, ownerId))) return null;
    const { style } = await getBoardStyle(ownerId), hidden = hiddenSections(style);
    const { COVER_SQL, coverFrom, coverJoin } = await import("./boards");
    const rows = await (await db()).query(
      `select a.*, b.id as b_id, b.title as b_title, b.theme as b_theme, b.state as b_state${COVER_SQL}
         from board_items b left join activities a on a.id = b.activity_id and a.status = 'published'${coverJoin("$2")}
        where b.user_id = $1 and ${stillOnSql("b")} order by b.updated_at desc limit 120`,
      [ownerId, viewerId],
    );
    const show = await listed();
    return rows.filter((r) => !inHidden(style, r.b_theme, hidden)).map((r) => ({ id: r.b_id, title: r.b_title, state: r.b_state, activity: r.id ? show(r) : undefined, cover: coverFrom(r) }));
  } catch (e) {
    if (columnMissing(e)) return null;
    throw e;
  }
}

/** For reactions: the owner of a board item, if their board is shared with this viewer. */
export async function boardItemOwnerFor(viewerId: string, itemId: string): Promise<{ ownerId: string; username: string; title: string } | null> {
  try {
    const [r] = await (await db()).query(
      `select b.user_id, b.title, u.username from board_items b join users u on u.id = b.user_id
        where b.id = $2 and ${boardVisibleSql("u.id", "u.board_visibility")} and ${stillOnSql("b")}`,
      [viewerId, itemId],
    );
    return r ? { ownerId: r.user_id, username: r.username, title: r.title } : null;
  } catch (e) {
    if (columnMissing(e)) return null;
    throw e;
  }
}

/**
 * What friends (you follow each other) have openly shared, for ordering your own ideas and events: nights they're
 * going out and saves on boards they share, by the same rules as the Friends tab. Never names anyone, and anything
 * private, hidden or from someone blocked isn't here, so an order or a "why" can't give it away.
 */
export async function friendPicks(viewerId: string): Promise<{ activities: Map<string, "going" | "saved">; events: Set<string> }> {
  const activities = new Map<string, "going" | "saved">(), events = new Set<string>();
  if (viewerId === "guest") return { activities, events };
  const open = (owner: string) => `${mutualSql("$1", owner)} and ${notBlockedSql("$1", owner)}`;
  try {
    const rows = await (await db()).query(
      `(select 'saved' as kind, b.activity_id as id from board_items b join follows f on f.follower_id = $1 and f.followee_id = b.user_id join users u on u.id = b.user_id
         where b.activity_id is not null and b.updated_at >= $3 and u.board_visibility in ('friends','public') and ${open("b.user_id")} and ${stillOnSql("b")} order by b.updated_at desc limit 200)
       union all
       (select 'going', np.activity_id from night_plans np join follows f on f.follower_id = $1 and f.followee_id = np.user_id
         where np.night >= $2 and np.visibility <> 'private' and ${open("np.user_id")} limit 200)
       union all
       (select 'event', r.event_id from city_event_rsvps r join follows f on f.follower_id = $1 and f.followee_id = r.user_id join city_events e on e.id = r.event_id
         where r.state = 'going' and r.visibility <> 'private' and coalesce(e.ends_on, e.starts_on) >= $2 and ${open("r.user_id")} limit 200)`,
      [viewerId, cityToday(), new Date(Date.now() - 60 * 86400000).toISOString()],
    );
    for (const r of rows) {
      if (r.kind === "event") events.add(r.id);
      else if (r.kind === "going" || !activities.has(r.id)) activities.set(r.id, r.kind);
    }
  } catch (e) {
    if (!columnMissing(e)) throw e;
  }
  return { activities, events };
}

// ---------- Following feed ----------

export type FeedItem =
  | { kind: "post"; at: string; user: Profile; post: PostView }
  | { kind: "going"; at: string; user: Profile; title: string; href: string; night: string; nightText: string; activity?: Activity; image?: string; planId?: string; event?: { cost: string; time: string; where: string } }
  | { kind: "board"; at: string; user: Profile; title: string; href: string; state: BoardState; activity: Activity; itemId: string };

const personFrom = (r: Record<string, any>) =>
  toProfile({ id: r.u_id, username: r.u_username, name: r.u_name, avatar_url: r.u_avatar_url, account_type: r.u_account_type, is_demo: r.u_is_demo, bio: "", website: null });
const USER_COLS = "u.id as u_id, u.username as u_username, u.name as u_name, u.avatar_url as u_avatar_url, u.account_type as u_account_type, u.is_demo as u_is_demo";
const iso = (v: unknown) => new Date(v as string).toISOString();
const dateStr = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : String(v).slice(0, 10));

/** An extra SQL condition whose own parameters start at $`from`. */
export type FeedWhere = (from: number) => { sql: string; params: unknown[] };
const ANY: FeedWhere = () => ({ sql: "true", params: [] });

/** What people you follow (or only friends: you follow each other) are up to: new posts, nights out they've shared with you, and board saves (if their board is shared with you). */
export async function followingFeed(
  viewerId: string, limit = 60, opts: { friendsOnly?: boolean; post?: FeedWhere; activity?: FeedWhere; event?: FeedWhere } = {},
): Promise<{ available: boolean; following: number; items: FeedItem[] }> {
  const d = await db();
  const who = (owner: string) => (opts.friendsOnly ? mutualSql("$1", owner) : "true");
  const [post, activity, event] = [opts.post ?? ANY, opts.activity ?? ANY, opts.event ?? ANY].map((w) => w(3));
  const [{ n: following }] = await d.query(`select count(*)::int as n from follows f where f.follower_id = $1 and ${who("f.followee_id")}`, [viewerId]);
  const since = new Date(Date.now() - 30 * 86400000).toISOString();
  const today = cityToday();
  const posts = (await d.query(
    `${POST_VIEW_SQL}
      join follows f on f.follower_id = $1 and f.followee_id = p.user_id
     where p.status = 'published' and not p.archived and p.created_at >= $2 and ${notBlockedSql("$1", "p.user_id")}
       and ${who("p.user_id")} and ${post.sql}
     order by p.created_at desc limit 40`,
    [viewerId, since, ...post.params],
  )).map(toView);
  const items: FeedItem[] = posts.map((p) => ({ kind: "post", at: p.createdAt, user: p.author, post: p }));
  try {
    const show = await listed();
    const plans = await d.query(
      `select a.*, np.id as np_id, np.night as np_night, np.created_at as np_at, ${USER_COLS}
         from night_plans np join follows f on f.follower_id = $1 and f.followee_id = np.user_id
         join users u on u.id = np.user_id join activities a on a.id = np.activity_id and a.status = 'published'
        where np.night >= $2 and np.visibility <> 'private' and ${notBlockedSql("$1", "np.user_id")}
          and (np.visibility = 'public' or ${mutualSql("$1", "np.user_id")})
          and ${who("np.user_id")} and ${activity.sql}
        order by np.created_at desc limit 40`,
      [viewerId, today, ...activity.params],
    );
    for (const r of plans) {
      const a = show(r);
      items.push({ kind: "going", at: iso(r.np_at), user: personFrom(r), title: a.title, href: `/activity/${a.id}`, night: dateStr(r.np_night), nightText: nightLabel(dateStr(r.np_night), today), activity: a, planId: r.np_id });
    }
    const previews = await previewPhotosOn();
    const evs = await d.query(
      `select e.id as e_id, e.title as e_title, e.starts_on, e.time_text, e.venue, e.price_text, e.image_url, e.image_credit, r.created_at as r_at, ${USER_COLS}
         from city_event_rsvps r join follows f on f.follower_id = $1 and f.followee_id = r.user_id
         join users u on u.id = r.user_id join city_events e on e.id = r.event_id and e.status = 'published'
        where r.state = 'going' and coalesce(e.ends_on, e.starts_on) >= $2 and r.visibility <> 'private' and ${notBlockedSql("$1", "r.user_id")}
          and (r.visibility = 'public' or ${mutualSql("$1", "r.user_id")})
          and ${who("r.user_id")} and ${event.sql}
        order by r.created_at desc limit 40`,
      [viewerId, today, ...event.params],
    );
    for (const r of evs) {
      const night = dateStr(r.starts_on) < today ? today : dateStr(r.starts_on);
      const now = listedAt(r.e_id, { title: r.e_title, venue: r.venue });
      items.push({ kind: "going", at: iso(r.r_at), user: personFrom(r), title: now.title, href: `/events/${r.e_id}`, night, nightText: nightLabel(night, today), image: r.image_credit && !previews ? undefined : eventImage(r.image_url), event: { cost: r.price_text, time: r.time_text, where: now.venue } });
    }
    const saves = await d.query(
      `select a.*, b.id as b_id, b.theme as b_theme, b.state as b_state, b.updated_at as b_at, ${USER_COLS}
         from board_items b join follows f on f.follower_id = $1 and f.followee_id = b.user_id
         join users u on u.id = b.user_id join activities a on a.id = b.activity_id and a.status = 'published'
        where b.updated_at >= $2 and ${boardVisibleSql("u.id", "u.board_visibility")} and ${stillOnSql("b")}
          and ${who("b.user_id")} and ${activity.sql}
        order by b.updated_at desc limit 40`,
      [viewerId, since, ...activity.params],
    );
    // Saves inside a section someone took off their board stay off the feed too.
    const looks = new Map((saves.length ? await d.query("select user_id, style from board_styles where user_id = any($1)", [[...new Set(saves.map((r) => r.u_id as string))]]) : [])
      .map((r) => { const style = cleanStyle(typeof r.style === "string" ? JSON.parse(r.style) : r.style); return [r.user_id as string, { style, hidden: hiddenSections(style) }]; }));
    for (const r of saves) {
      const look = looks.get(r.u_id);
      if (look && inHidden(look.style, r.b_theme, look.hidden)) continue;
      const a = show(r);
      items.push({ kind: "board", at: iso(r.b_at), user: personFrom(r), title: a.title, href: `/activity/${a.id}`, state: r.b_state, activity: a, itemId: r.b_id });
    }
  } catch (e) {
    if (!columnMissing(e)) throw e;
    return { available: false, following, items: items.slice(0, limit) };
  }
  // Saying you're going already puts it on your board as "planning": show that once, as the night out.
  const goingKeys = new Set(items.filter((i) => i.kind === "going").map((i) => `${i.user.id} ${i.href}`));
  const shown = items.filter((i) => !(i.kind === "board" && i.state === "planning" && goingKeys.has(`${i.user.id} ${i.href}`)));
  shown.sort((x, y) => y.at.localeCompare(x.at));
  return { available: true, following, items: shown.slice(0, limit) };
}
